import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('new models are self-contained glTF binaries using supported extensions', async () => {
  const files = ['concept_car', 'building1', 'building2', 'tree1', 'tree2', 'streetlamp'];
  for (const name of files) {
    const file = await readFile(`public/models/realistic/${name}.glb`);
    assert.equal(file.toString('ascii', 0, 4), 'glTF', name);
    assert.equal(file.readUInt32LE(4), 2, name);
    assert.equal(file.readUInt32LE(8), file.length, name);
    const jsonLength = file.readUInt32LE(12);
    const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString());
    assert.ok(gltf.meshes.length > 0, name);
    assert.ok((gltf.images || []).every(image => image.bufferView !== undefined), `${name} needs an external texture`);
    assert.ok((gltf.extensionsRequired || []).every(ext => ext === 'EXT_texture_webp'), `${name} needs an unsupported decoder`);
  }
});
