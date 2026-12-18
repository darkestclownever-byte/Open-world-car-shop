#!/usr/bin/env python3
"""Plan and download CC0 Mint GLB leads from the user's link directory.

A unique slug or SHA-256 is NOT proof of a unique-looking building. Everything
is staged for human review, and nothing is installed into the game.
"""
import argparse
import datetime
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import struct
import sys
import tempfile
import time
from urllib.parse import urljoin, urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener

BASE = 'https://mint.gg'
CATALOG = BASE + '/free-3d-models/catalog.json'
SOURCES = Path(__file__).resolve().parent.parent / 'data/mint-building-sources.json'
MAX_JSON = 32 * 1024 * 1024
MAX_GLB = 30 * 1024 * 1024
HEADERS = {'User-Agent': 'OpenRoadsAssetResearch/1.0', 'Accept': '*/*'}
SLUG = re.compile(r'^[a-z0-9]+(?:-[a-z0-9]+)*$')


def safe_url(url):
    p = urlparse(url)
    if p.scheme != 'https' or p.hostname != 'mint.gg' or p.username or p.password or p.port not in (None, 443):
        raise ValueError('URL must be on https://mint.gg; redirects to other hosts are not followed')
    return url


class MintRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        p = urlparse(newurl)
        if p.scheme != 'https' or p.hostname not in ('mint.gg', 'cdn.mint.gg') or p.username or p.password or p.port not in (None, 443):
            raise ValueError('Blocked redirect host: ' + (p.hostname or '<none>'))
        return super().redirect_request(req, fp, code, msg, headers, newurl)


OPENER = build_opener(MintRedirect())


def read_url(url, max_bytes=MAX_JSON):
    safe_url(url)
    with OPENER.open(Request(url, headers=HEADERS), timeout=60) as resp:
        final = urlparse(resp.geturl())
        if final.scheme != 'https' or final.hostname not in ('mint.gg', 'cdn.mint.gg'):
            raise ValueError('Untrusted final host')
        data = resp.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise ValueError('Response exceeds safety limit')
    return data


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
    def handle_starttag(self, tag, attrs):
        if tag.lower() == 'a':
            href = dict(attrs).get('href')
            if href: self.links.append(href)


def collection_slugs(html):
    """Collect product-page links, not the page's arbitrary instructions or URLs."""
    parser = Links(); parser.feed(html)
    found = []
    for href in parser.links:
        parsed = urlparse(urljoin(BASE, href))
        if parsed.scheme != 'https' or parsed.hostname != 'mint.gg': continue
        match = re.fullmatch(r'/free-3d-models/(?:download/)?([a-z0-9]+(?:-[a-z0-9]+)*)(?:\.glb)?/?', parsed.path)
        if match and match.group(1) not in found: found.append(match.group(1))
    return found


def validate_catalog(catalog):
    license_ = catalog.get('license', {})
    if not isinstance(license_, dict) or 'cc0' not in str(license_.get('name', '')).lower() or license_.get('commercialUse') is not True:
        raise ValueError('Catalog does not explicitly confirm CC0 commercial use')
    models = catalog.get('models')
    if not isinstance(models, list): raise ValueError('Catalog model list is missing')
    return {m['slug']: m for m in models if isinstance(m, dict) and isinstance(m.get('slug'), str) and SLUG.fullmatch(m['slug'])}


def excluded(slug):
    # These are not suitable complete exteriors or violate the no-cartoon brief.
    return bool(re.search(r'(^|-)(interior|cutaway|cartoon|stylized|low-poly|toy|miniature|dollhouse)(-|$)', slug))


def create_plan(sources, catalog, collection_html):
    models = validate_catalog(catalog); used = set(); groups = {}
    # The small apartments list is prioritised to avoid cross-category reuse.
    for group in ('apartments', 'warehouses', 'shops', 'houses'):
        spec = sources['categories'][group]
        leads = list(dict.fromkeys(spec['individual'] + collection_slugs(collection_html[group])))
        candidates, rejected = [], []
        for slug in leads:
            item = models.get(slug)
            if not item:
                rejected.append({'slug': slug, 'reason': 'not in catalog'}); continue
            if slug in used or excluded(slug) or item.get('style', '').lower() != 'realistic':
                rejected.append({'slug': slug, 'reason': 'duplicate, unsuitable name, or non-realistic style'}); continue
            url = item.get('url', ''); download = item.get('downloadUrl', '')
            try: safe_url(url); safe_url(download)
            except (ValueError, TypeError):
                rejected.append({'slug': slug, 'reason': 'untrusted URL'}); continue
            if urlparse(url).path.rstrip('/') != '/free-3d-models/' + slug or urlparse(download).path not in ('/free-3d-models/download/' + slug, '/free-3d-models/download/' + slug + '.glb'):
                rejected.append({'slug': slug, 'reason': 'unexpected catalog path'}); continue
            if item.get('license') and str(item['license']).lower() not in ('cc0', 'cc0-1.0', 'cc0 1.0 universal'):
                rejected.append({'slug': slug, 'reason': 'non-CC0 or unrecognized individual license'}); continue
            used.add(slug)
            candidates.append({k: item.get(k) for k in ('slug', 'name', 'url', 'downloadUrl', 'style', 'creator', 'authors', 'sourceUrl', 'license', 'glbBytes', 'triangles', 'description')})
            if len(candidates) >= spec['target']: break
        groups[group] = {'target': spec['target'], 'selected': len(candidates), 'shortfall': max(0, spec['target'] - len(candidates)), 'candidates': candidates, 'rejected': rejected}
    return {'source': 'Mint public CC0 catalog and PDF collection links', 'created_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'warning': 'Candidates only: no claim of visual uniqueness, local cultural accuracy, or suitability. Hash checks detect exact bytes only. Manual review required.', 'targets_note': sources.get('notes'), 'groups': groups}


def validate_glb(data):
    if len(data) < 20 or data[:4] != b'glTF': raise ValueError('Not a binary glTF file')
    version, length, json_length, json_tag = struct.unpack_from('<IIII', data, 4)
    if version != 2 or length != len(data) or json_tag != 0x4e4f534a or 20 + json_length > len(data):
        raise ValueError('Invalid GLB header')
    gltf = json.loads(data[20:20+json_length].decode('utf-8'))
    if not gltf.get('meshes'): raise ValueError('GLB contains no mesh')
    if any('uri' in obj for key in ('images','buffers') for obj in gltf.get(key, [])):
        raise ValueError('GLB has external resources; manual review required')
    return gltf


def save_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile('w', encoding='utf-8', dir=path.parent, delete=False) as f:
        name = f.name
        json.dump(value, f, ensure_ascii=False, indent=2); f.write('\n')
    os.replace(name, path)


def download_candidates(plan, root, start, limit):
    # Strict maximum per invocation prevents accidentally downloading gigabytes.
    candidates = [(group, item) for group, data in plan['groups'].items() for item in data['candidates']]
    root = Path(root); root.mkdir(parents=True, exist_ok=True)
    manifest_path = root / 'manifest.json'
    prior = json.loads(manifest_path.read_text(encoding='utf-8')) if manifest_path.exists() else {'assets': [], 'failures': []}
    known = {a['sha256']: a['slug'] for a in prior['assets']}
    existing = {a['slug'] for a in prior['assets']}
    for group, item in candidates[start:start + limit]:
        slug = item['slug']; dest = root / group / (slug + '.glb')
        if slug in existing:
            record = next(a for a in prior['assets'] if a['slug'] == slug)
            if dest.is_file() and hashlib.sha256(dest.read_bytes()).hexdigest() == record['sha256']:
                print('Skipping previously downloaded', slug, flush=True); continue
            prior['assets'].remove(record); known.pop(record['sha256'], None); existing.remove(slug)
        try:
            # Fail closed if a listing no longer clearly displays CC0.
            page = read_url(item['url'], 4 * 1024 * 1024).decode('utf-8', errors='replace')
            if 'creativecommons.org/publicdomain/zero/1.0' not in page.lower() or 'cc0' not in page.lower() or not re.search(r'commercial (?:use|work)', page.lower()):
                raise ValueError('Model page does not clearly state CC0')
            raw = read_url(item['downloadUrl'], MAX_GLB)
            validate_glb(raw); digest = hashlib.sha256(raw).hexdigest()
            if digest in known:
                prior['failures'].append({'slug': slug, 'reason': 'identical SHA-256', 'duplicate_of': known[digest]}); continue
            dest.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as f:
                tmp = f.name; f.write(raw)
            try: os.replace(tmp, dest)
            finally:
                if os.path.exists(tmp): os.unlink(tmp)
            known[digest] = slug; existing.add(slug)
            prior['assets'].append({**item, 'category': group, 'path': dest.relative_to(root).as_posix(), 'sha256': digest, 'size': len(raw), 'license': 'CC0-1.0', 'license_url': 'https://creativecommons.org/publicdomain/zero/1.0/', 'verified_on_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'review': 'pending: appearance, rights, cultural fit and mobile performance'})
            print('Downloaded', slug, len(raw), 'bytes', flush=True)
        except (OSError, ValueError, KeyError, TypeError, json.JSONDecodeError) as exc:
            prior['failures'].append({'slug': slug, 'reason': str(exc)})
            print('Skipped', slug, ':', exc, file=sys.stderr, flush=True)
        finally:
            save_json(manifest_path, prior)
            time.sleep(.35)
    return prior


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', default='downloads/mint-buildings')
    parser.add_argument('--download', action='store_true', help='Download a bounded batch; default only makes candidate plan')
    parser.add_argument('--start', type=int, default=0, help='Offset into candidate plan')
    parser.add_argument('--limit', type=int, default=20, help='Maximum downloads in this run (1–20)')
    parser.add_argument('--plan-file', help='Use existing plan.json instead of fetching catalog and collections')
    args = parser.parse_args(argv)
    if args.start < 0 or not 1 <= args.limit <= 20: parser.error('start must be >= 0 and limit must be 1–20')
    try:
        if args.plan_file:
            plan = json.loads(Path(args.plan_file).read_text(encoding='utf-8'))
            # Existing plans are untrusted: validate URLs, slugs and category paths again.
            if set(plan.get('groups', {})) != {'houses','shops','apartments','warehouses'}: raise ValueError('Invalid plan groups')
            for name, group in plan['groups'].items():
                for item in group['candidates']:
                    slug = item.get('slug', '')
                    if not SLUG.fullmatch(slug): raise ValueError('Invalid model slug in plan')
                    safe_url(item['url']); safe_url(item['downloadUrl'])
                    if urlparse(item['url']).path.rstrip('/') != '/free-3d-models/'+slug or urlparse(item['downloadUrl']).path not in ('/free-3d-models/download/'+slug, '/free-3d-models/download/'+slug+'.glb'): raise ValueError('Invalid model path in plan')
        else:
            sources = json.loads(SOURCES.read_text(encoding='utf-8'))
            catalog = json.loads(read_url(CATALOG))
            pages = {name: read_url(data['collection'], 8*1024*1024).decode('utf-8', errors='replace') for name, data in sources['categories'].items()}
            plan = create_plan(sources, catalog, pages)
        root = Path(args.out); save_json(root / 'plan.json', plan)
        for name, data in plan['groups'].items(): print(f"{name}: {data['selected']}/{data['target']} candidate links; shortfall {data['shortfall']}")
        if args.download:
            result = download_candidates(plan, root, args.start, args.limit)
            print(f"Staged: {len(result['assets'])} files; {len(result['failures'])} skipped/errors. Review manifest.json.")
            if result['failures']: return 1
        return 0
    except (OSError, ValueError, KeyError, TypeError, json.JSONDecodeError) as exc:
        print('Could not create/download plan:', exc, file=sys.stderr); return 1


if __name__ == '__main__': sys.exit(main())
