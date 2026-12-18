import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('downloader', 'scripts/download_polyhaven.py')
d = importlib.util.module_from_spec(spec)
spec.loader.exec_module(d)


def entry(name, data):
    return {'url': 'https://dl.polyhaven.org/file/' + name, 'size': len(data), 'md5': hashlib.md5(data).hexdigest()}


class FakeResponse(io.BytesIO):
    def __init__(self, data, url):
        super().__init__(data)
        self.url = url
    def geturl(self):
        return self.url


class DownloaderTests(unittest.TestCase):
    def test_download_with_dependencies_and_manifest(self):
        body, texture = b'blend-data', b'texture-data'
        main, dep = entry('house.blend', body), entry('wall.jpg', texture)
        main['include'] = {'textures/wall.jpg': dep}
        def read_json(url):
            if '/info/' in url:
                return {'name': 'Example', 'type': 2, 'authors': {'Artist': 'All'}}
            return {'blend': {'1k': {'blend': main}}}
        def urlopen(req, timeout):
            return FakeResponse(body if req.full_url.endswith('.blend') else texture, req.full_url)
        with tempfile.TemporaryDirectory() as temp, patch.object(d, 'read_json', side_effect=read_json), patch.object(d, 'urlopen', side_effect=urlopen):
            manifest = d.download_asset('example', temp)
            folder = Path(temp) / 'example'
            self.assertEqual((folder / 'house.blend').read_bytes(), body)
            self.assertEqual((folder / 'textures/wall.jpg').read_bytes(), texture)
            self.assertEqual(json.loads((folder / 'MANIFEST.json').read_text())['license'], 'CC0-1.0')
            self.assertEqual(len(manifest['files']), 2)

    def test_rejects_paths_hosts_and_bad_hash_without_partial_output(self):
        for p in ('../escape', '/root', 'textures/../../bad', 'C:/bad', 'a\\b'):
            with self.assertRaises(ValueError): d.safe_relative(p)
        for url in ('https://evil.example/a', 'http://dl.polyhaven.org/a', 'https://dl.polyhaven.org.evil.example/a'):
            with self.assertRaises(ValueError): d.validate_url(url)
        e = entry('asset.blend', b'expected')
        with tempfile.TemporaryDirectory() as temp, patch.object(d, 'urlopen', return_value=FakeResponse(b'WRONG123', e['url'])):
            with self.assertRaises(ValueError): d.download_one(e, Path(temp) / 'a.blend')
            self.assertEqual(list(Path(temp).iterdir()), [])

    def test_rejects_unlicensed_wrong_type_and_bad_ids(self):
        with self.assertRaises(ValueError): d.checked_id('../bad')
        with tempfile.TemporaryDirectory() as temp, patch.object(d, 'read_json', return_value={'type': 1}):
            with self.assertRaises(ValueError): d.download_asset('example', temp)


if __name__ == '__main__': unittest.main()
