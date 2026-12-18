import {test} from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {LANDMARKS,PLACES,CHUNK_SIZE,chunkFeatures,nearLandmark} from '../src/world-data.js';import {createLandmark} from '../src/landmarks.js';
test('all 36 districts have a physical landmark with solid features',()=>{
 assert.equal(new Set(LANDMARKS.map(p=>p.kind)).size,10);
 for(const site of LANDMARKS){const group=new THREE.Group(),solids=createLandmark(group,site,site.x-95,site.z-95);assert.ok(group.children.length>0,site.name);assert.ok(solids.length>0,site.name);assert.ok(solids.every(o=>Number.isFinite(o.x)&&Number.isFinite(o.z)));}
});
test('generated houses and foliage do not intrude into landmark plots',()=>{
 for(const p of PLACES){const features=chunkFeatures(p.x/CHUNK_SIZE,p.z/CHUNK_SIZE);assert.ok(features.every(f=>!nearLandmark(f.x,f.z,27)),p.name)}
});
test('settlement test-travel spawn stays clear of generated solids',async()=>{
 const {moveWithCollisions}=await import('../src/physics.js');
 for(const p of PLACES){const features=chunkFeatures(p.x/CHUNK_SIZE,p.z/CHUNK_SIZE);const colliders=features.map(f=>f.kind==='building'?{x:f.x,z:f.z,w:f.size,d:f.size}:{type:'circle',x:f.x,z:f.z,radius:f.kind==='rock'?f.size*.45:.6});for(const site of LANDMARKS.filter(l=>l.place===p.name))colliders.push(...createLandmark(new THREE.Group(),site,0,0));const move=moveWithCollisions({x:p.x+35,z:p.z},{x:p.x+36,z:p.z},colliders);assert.equal(move.hit,false,p.name)}
});
test('test-travel points the car along the road',async()=>{
 const {travelSpawn,roadCross}=await import('../src/world-data.js');
 for(const p of PLACES){const s=travelSpawn(p);assert.equal(s.heading,Math.PI/2);assert.equal(s.z,p.z);assert.ok(Math.abs(s.z-roadCross(s.x,p.z/CHUNK_SIZE,'x'))<.001);assert.ok(Math.hypot(s.x-p.x,s.z-p.z)>18)}
});
