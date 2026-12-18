import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

test('downloaded city models parse and have non-empty bounds', async () => {
  const files = (await readdir('public/models/city')).filter(name => name.endsWith('.glb'));
  assert.equal(files.length, 16);
  for (const name of files) {
    const bytes = await readFile(`public/models/city/${name}`);
    const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    const size = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());
    assert.ok(size.x > 0 && size.y > 0 && size.z > 0, `${name} has empty bounds`);
  }
});
