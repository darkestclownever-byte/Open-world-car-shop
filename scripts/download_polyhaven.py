#!/usr/bin/env python3
"""Download selected CC0 Poly Haven model files and their declared dependencies.

Uses the public Poly Haven API; no account or API key. Downloads do not modify
or install assets in the game. See docs/MODEL_DOWNLOAD_HI.md for limitations.
"""
import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import sys
import tempfile
from urllib.parse import urlparse, unquote
from urllib.request import Request, build_opener, HTTPRedirectHandler

API = 'https://api.polyhaven.com'
MAX_BYTES = 300 * 1024 * 1024
MAX_FILES = 80
USER_AGENT = 'OpenRoadsAssetDownloader/1.0 (Powered by Poly Haven)'


def checked_id(value):
    if not re.fullmatch(r'[a-z0-9_]{1,100}', value):
        raise ValueError('Asset IDs must contain only lowercase letters, numbers and underscores')
    return value


class SafeRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # API redirects stay on the API host; file redirects stay on the CDN.
        previous, target = urlparse(req.full_url), urlparse(newurl)
        if target.scheme != 'https' or target.hostname != previous.hostname or target.username or target.password or target.port not in (None, 443):
            raise ValueError('Unexpected redirect host')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


OPENER = build_opener(SafeRedirect())

def urlopen(req, timeout):
    return OPENER.open(req, timeout=timeout)

def read_json(url):
    req = Request(url, headers={'User-Agent': USER_AGENT, 'Accept': 'application/json'})
    with urlopen(req, timeout=60) as response:
        data = response.read(10 * 1024 * 1024 + 1)
    if len(data) > 10 * 1024 * 1024:
        raise ValueError('API response too large')
    return json.loads(data)


def safe_relative(value):
    decoded = unquote(value)
    path = PurePosixPath(decoded)
    if path.is_absolute() or not path.parts or any(p in ('..', '.') for p in path.parts) or '\\' in decoded or ':' in decoded:
        raise ValueError('Unsafe dependency path')
    return Path(*path.parts)


def validate_url(url):
    parsed = urlparse(url)
    if parsed.scheme != 'https' or parsed.hostname != 'dl.polyhaven.org' or parsed.username or parsed.password or parsed.port not in (None, 443):
        raise ValueError('Unexpected download host')
    return url


def download_one(entry, destination):
    url = validate_url(entry['url'])
    expected_size = entry.get('size')
    expected_md5 = entry.get('md5')
    if not isinstance(expected_size, int) or not 0 <= expected_size <= MAX_BYTES or not isinstance(expected_md5, str) or not re.fullmatch(r'[a-fA-F0-9]{32}', expected_md5):
        raise ValueError('Missing or invalid file size/MD5 metadata')
    destination.parent.mkdir(parents=True, exist_ok=True)
    # Write to a temporary sibling: never expose partial files as completed assets.
    md5, sha, count = hashlib.md5(), hashlib.sha256(), 0
    name = None
    try:
        with tempfile.NamedTemporaryFile(dir=destination.parent, delete=False) as out:
            name = out.name
            with urlopen(Request(url, headers={'User-Agent': USER_AGENT}), timeout=120) as response:
                # Redirects must not silently bypass the allowlist.
                validate_url(response.geturl())
                while True:
                    chunk = response.read(1024 * 1024)
                    if not chunk:
                        break
                    count += len(chunk)
                    if count > expected_size or count > MAX_BYTES:
                        raise ValueError('Download exceeded expected size')
                    md5.update(chunk)
                    sha.update(chunk)
                    out.write(chunk)
        if count != expected_size or md5.hexdigest().lower() != expected_md5.lower():
            raise ValueError('Downloaded file failed size or MD5 verification')
        os.replace(name, destination)
        name = None
        return {'file': destination.name, 'size': count, 'md5': md5.hexdigest(), 'sha256': sha.hexdigest()}
    finally:
        if name and os.path.exists(name):
            os.unlink(name)


def download_asset(asset_id, root, resolution='1k', fmt='blend'):
    asset_id = checked_id(asset_id)
    info = read_json(f'{API}/info/{asset_id}')
    if info.get('type') != 2:
        raise ValueError(f'{asset_id}: not a model')
    data = read_json(f'{API}/files/{asset_id}')
    try:
        entry = data[fmt][resolution][fmt]
    except (KeyError, TypeError):
        raise ValueError(f'{asset_id}: {fmt} at {resolution} is not available') from None
    includes = entry.get('include', {})
    if not isinstance(includes, dict) or len(includes) > MAX_FILES:
        raise ValueError('Unexpected dependency list')
    main_path = safe_relative(PurePosixPath(urlparse(entry['url']).path).name)
    files = [(main_path, entry)] + [(safe_relative(path), obj) for path, obj in includes.items()]
    if len({str(path) for path, _ in files}) != len(files):
        raise ValueError('Conflicting dependency paths')
    total = sum(obj.get('size', MAX_BYTES + 1) for _, obj in files)
    if total > MAX_BYTES:
        raise ValueError(f'{asset_id}: files exceed the 300 MiB per-asset safety limit')
    target = Path(root) / asset_id
    # A failed retry must not leave behind an old success manifest.
    (target / 'MANIFEST.json').unlink(missing_ok=True)
    records = []
    for path, obj in files:
        print(f'  {asset_id}/{path}', flush=True)
        record = download_one(obj, target / path)
        record['file'] = path.as_posix()
        records.append(record)
    manifest = {
        'source': 'Poly Haven', 'asset_id': asset_id, 'name': info.get('name'),
        'authors': info.get('authors'), 'page': f'https://polyhaven.com/a/{asset_id}',
        'license': 'CC0-1.0', 'license_url': 'https://polyhaven.com/license',
        'api_credit': 'Powered by Poly Haven', 'retrieved_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'format': fmt, 'resolution': resolution, 'polycount': info.get('polycount'),
        'changes': 'None; downloaded original files', 'files': records,
        'notice': 'Check suitability, third-party rights and mobile performance before shipping. Not installed in the game.'
    }
    target.mkdir(parents=True, exist_ok=True)
    (target / 'MANIFEST.json').write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    return manifest


def main(argv=None):
    parser = argparse.ArgumentParser(description='Download selected Poly Haven CC0 model files (Powered by Poly Haven).')
    parser.add_argument('assets', nargs='+', help='Poly Haven asset IDs, e.g. modular_urban_apartments_facade')
    parser.add_argument('--out', default='downloads/polyhaven', help='Output directory (default: downloads/polyhaven)')
    parser.add_argument('--resolution', default='1k', choices=['1k', '2k', '4k', '8k'])
    parser.add_argument('--format', default='blend', choices=['blend', 'fbx', 'gltf'])
    args = parser.parse_args(argv)
    assets = list(dict.fromkeys(args.assets))
    if len(assets) > 20:
        parser.error('Maximum 20 assets per run')
    try:
        for asset_id in assets:
            print(f'Downloading {asset_id}...', flush=True)
            download_asset(asset_id, args.out, args.resolution, args.format)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f'Download failed: {exc}', file=sys.stderr)
        return 1
    print(f'Done: {len(assets)} asset(s) in {args.out}. Powered by Poly Haven.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
