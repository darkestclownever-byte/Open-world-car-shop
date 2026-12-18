import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_HALF, PLACES, chunkFeatures, nearbyChunks, inWorld, chunkAt, distanceToRoad, roadCross, riverBridgeSegments, RIVER_X } from '../src/world-data.js';
import { moveWithCollisions } from '../src/physics.js';

test('world covers 15 by 15 km with nine places inside it',()=>{
  assert.equal(WORLD_HALF*2,15000);assert.equal(PLACES.length,9);assert.ok(PLACES.every(p=>inWorld(p.x,p.z)));
  assert.equal(inWorld(7501,0),false);assert.ok(nearbyChunks(7499,7499).every(([x,z])=>Math.abs(x)<=15&&Math.abs(z)<=15));
});
test('chunk features stay deterministic and roads stay clear',()=>{
  const f=chunkFeatures(2,-3);assert.deepEqual(f,chunkFeatures(2,-3));
  assert.ok(f.every(o=>distanceToRoad(o.x,o.z)>=20));
  assert.equal(chunkAt(251),1);
});
test('swept car collides with walls, trees and world edge instead of tunnelling',()=>{
  const wall=moveWithCollisions({x:0,z:0},{x:0,z:20},[{x:0,z:10,w:3,d:1}]);
  assert.equal(wall.hit,true);assert.ok(wall.z<9);
  assert.equal(moveWithCollisions({x:0,z:0},{x:10,z:0},[{type:'circle',x:5,z:0,radius:1}]).hit,true);
  assert.equal(moveWithCollisions({x:7497,z:0},{x:7501,z:0},[]).hit,true);
  assert.equal(moveWithCollisions({x:0,z:0},{x:0,z:5},[]).z,5);
});

test('each settlement has four district names and distinct settlement density', async()=>{
  const {LANDMARKS,currentArea,biomeAt,RIVER_X,RIVER_WIDTH}=await import('../src/world-data.js');
  assert.equal(LANDMARKS.length,36);
  assert.ok(PLACES.every(p=>LANDMARKS.filter(l=>l.name.startsWith(p.name+' · ')).length===4));
  assert.ok(chunkFeatures(10,-1).filter(f=>f.kind==='building').length>chunkFeatures(9,-10).filter(f=>f.kind==='building').length);
  assert.match(currentArea(5095,-405),/Eastbank/);
  assert.equal(biomeAt(RIVER_X,0),'riverside');
  assert.ok(chunkFeatures(5,1).every(f=>Math.abs(f.x-RIVER_X)>=RIVER_WIDTH/2+8));
});

test('terrain is continuous and keeps roads, river and settlements level',async()=>{
 const {terrainHeight,RIVER_X}=await import('../src/world-data.js');
 assert.equal(terrainHeight(0,0),0);assert.equal(terrainHeight(-5000,-5000),0);
 assert.equal(terrainHeight(roadCross(-4820,-10,'z'),-4820),0);assert.equal(terrainHeight(RIVER_X,-4725),0);
 assert.ok(terrainHeight(-4725,-4825)>0);
 assert.ok(Math.abs(terrainHeight(-4750-0.001,-4825)-terrainHeight(-4750+0.001,-4825))<.01);
});

 test('curved roads join at chunk boundaries and bridges stay passable',()=>{
  assert.ok(Math.abs(roadCross(125,3,'x')-1500)>10);
  for(let row=-15;row<=15;row++)for(const axis of ['x','z'])for(let edge=-7000;edge<=7000;edge+=500){
    assert.ok(Math.abs(roadCross(edge,row,axis)-row*500)<1e-7);
    assert.ok(Math.abs(roadCross(edge-.001,row,axis)-roadCross(edge+.001,row,axis))<.01);
  }
  for(let row=-14;row<=14;row++){const center=roadCross(RIVER_X,row,'x');const result=moveWithCollisions({x:RIVER_X-35,z:center},{x:RIVER_X+35,z:center},riverBridgeSegments(row));assert.equal(result.hit,false,`bridge ${row}`)}
 });
