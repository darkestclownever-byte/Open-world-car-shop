import importlib.util
import json
import struct
import unittest
from pathlib import Path
from unittest.mock import patch
from tempfile import TemporaryDirectory

spec = importlib.util.spec_from_file_location('mint', Path(__file__).resolve().parent.parent / 'scripts/download_mint_buildings.py')
mint = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mint)


def model(slug, style='realistic'):
    return {'slug': slug, 'name': slug, 'url': mint.BASE+'/free-3d-models/'+slug,
            'downloadUrl': mint.BASE+'/free-3d-models/download/'+slug, 'style': style}


def glb():
    payload = json.dumps({'asset': {'version':'2.0'}, 'meshes': [{}]}).encode()
    payload += b' ' * (-len(payload) % 4)
    return struct.pack('<4sIIII', b'glTF', 2, 20+len(payload), len(payload), 0x4e4f534a)+payload


class MintTests(unittest.TestCase):
    def test_plan_dedup_license_style_and_targets(self):
        groups = {g: {'target': 2, 'individual': ['one', 'cutaway-room'], 'collection': mint.BASE} for g in ('houses','shops','apartments','warehouses')}
        catalog = {'license': {'name':'CC0 1.0', 'commercialUse': True}, 'models': [model('one'),model('cutaway-room'),model('two', 'cartoon')]}
        pages = {g: '<a href="/free-3d-models/two">two</a>' for g in groups}
        plan = mint.create_plan({'categories': groups}, catalog, pages)
        self.assertEqual(plan['groups']['apartments']['selected'], 1)
        self.assertEqual(plan['groups']['houses']['shortfall'], 2)
        catalog['license']['commercialUse'] = False
        with self.assertRaises(ValueError): mint.create_plan({'categories': groups}, catalog, pages)

    def test_url_and_glb_validation(self):
        for url in ('http://mint.gg/x', 'https://mint.gg.evil.test/x', 'https://evil.test/x'):
            with self.assertRaises(ValueError): mint.safe_url(url)
        self.assertTrue(mint.validate_glb(glb())['meshes'])
        with self.assertRaises(ValueError): mint.validate_glb(b'<html>')

    def test_download_deduplicates_content_and_saves_manifest(self):
        plan = {'groups': {'houses': {'candidates': [model('one'),model('two')]}}}
        def response(url, limit):
            return glb() if '/download/' in url else b'CC0 commercial use https://creativecommons.org/publicdomain/zero/1.0/'
        with TemporaryDirectory() as d, patch.object(mint, 'read_url', side_effect=response), patch.object(mint.time, 'sleep'):
            result = mint.download_candidates(plan, d, 0, 2)
            self.assertEqual(len(result['assets']), 1)
            self.assertEqual(result['failures'][0]['duplicate_of'], 'one')
            self.assertTrue((Path(d)/'houses/one.glb').exists())
            self.assertTrue((Path(d)/'manifest.json').exists())

if __name__ == '__main__': unittest.main()
