#!/usr/bin/env python3
"""Resize embedded Mint textures while preserving the GLB's geometry and materials."""
import hashlib, io, json, pathlib, struct, sys
from PIL import Image

root=pathlib.Path(sys.argv[1]); out=pathlib.Path(sys.argv[2]); out.mkdir(parents=True,exist_ok=True)
selection=json.loads(pathlib.Path('data/mint-reviewed-selection.json').read_text())
manifest=json.loads((root/'manifest.json').read_text())
items={a['slug']:a for a in manifest['assets']}
credits=[]

def optimize(src):
    raw=src.read_bytes(); magic,version,total=struct.unpack_from('<4sII',raw)
    if magic!=b'glTF' or version!=2 or total!=len(raw): raise ValueError('Invalid GLB')
    n,kind=struct.unpack_from('<II',raw,12)
    if kind!=0x4e4f534a: raise ValueError('Missing JSON chunk')
    doc=json.loads(raw[20:20+n]); pos=20+n
    size,kind=struct.unpack_from('<II',raw,pos)
    if kind!=0x004e4942: raise ValueError('Missing binary chunk')
    buf=raw[pos+8:pos+8+size]
    if len(doc.get('buffers',[]))!=1: raise ValueError('Unexpected buffers')
    imgs={v['bufferView']:v for v in doc.get('images',[]) if 'bufferView' in v}
    if any('uri' in x for x in doc.get('images',[])):raise ValueError('External image')
    result=bytearray()
    for i,view in enumerate(doc.get('bufferViews',[])):
        if view.get('buffer',0)!=0 or 'extensions' in view:raise ValueError('Unsupported buffer view')
        start=view.get('byteOffset',0); part=buf[start:start+view['byteLength']]
        if len(part)!=view['byteLength']:raise ValueError('Truncated buffer')
        if i in imgs:
            im=Image.open(io.BytesIO(part)); im.thumbnail((768,768),Image.Resampling.LANCZOS)
            if im.mode not in ('RGB','RGBA'):im=im.convert('RGBA' if 'transparency' in im.info else 'RGB')
            temp=io.BytesIO()
            if im.mode=='RGBA' and im.getextrema()[3][0]<255:
                im.save(temp,'PNG',optimize=True); imgs[i]['mimeType']='image/png'
            else:
                im.convert('RGB').save(temp,'JPEG',quality=82,optimize=True); imgs[i]['mimeType']='image/jpeg'
            part=temp.getvalue()
        result.extend(b'\0'*((-len(result))%4));view['byteOffset']=len(result);view['byteLength']=len(part);result.extend(part)
    result.extend(b'\0'*((-len(result))%4));doc['buffers'][0]['byteLength']=len(result)
    js=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode();js+=b' '*((-len(js))%4)
    return struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(result))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(result),0x004e4942)+result

for category,slugs in selection.items():
    for slug in slugs:
        item=items[slug]; source=root/item['path']; data=source.read_bytes()
        if hashlib.sha256(data).hexdigest()!=item['sha256']:raise ValueError('Source hash mismatch '+slug)
        result=optimize(source); (out/(slug+'.glb')).write_bytes(result)
        credits.append({'slug':slug,'category':category,'source':item['url'],'creator':item.get('creator') or 'Mint Modeler','authors':item.get('authors'),'original_sha256':item['sha256'],'optimized_sha256':hashlib.sha256(result).hexdigest(),'license':'CC0-1.0','license_url':item['license_url'],'modified':'Resized embedded textures; geometry unchanged'})
(out/'CREDITS.json').write_text(json.dumps(credits,indent=2)+'\n')
print('Prepared',len(credits),'models; bytes:',sum(p.stat().st_size for p in out.glob('*.glb')))
