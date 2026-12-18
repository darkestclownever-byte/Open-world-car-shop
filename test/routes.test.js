import {test} from 'node:test';import assert from 'node:assert/strict';
import {ROUTE,advanceRoute,loadProgress,saveProgress} from '../src/routes.js';
test('deliveries pay only when reaching the current checkpoint',()=>{
 let i=0,total=0;assert.equal(advanceRoute(i,1000,1000).reward,0);
 for(const target of ROUTE){const result=advanceRoute(i,target.x,target.z);assert.equal(result.index,i+1);total+=result.reward;i=result.index}
 assert.equal(total,5750);assert.deepEqual(advanceRoute(i,0,0),{index:i,reward:0});
});
test('progress roundtrips and corrupt saves reset safely',()=>{
 let value;const store={setItem:(k,v)=>value=v,getItem:()=>value};const state={customerServed:true,money:13000,routeIndex:1};
 assert.equal(saveProgress(store,state),true);assert.deepEqual(loadProgress(store),state);
 value='{broken';assert.deepEqual(loadProgress(store),{customerServed:false,money:12500,routeIndex:0});
 value=JSON.stringify({customerServed:false,money:12500,routeIndex:3});assert.equal(loadProgress(store).routeIndex,0);
 assert.equal(saveProgress({setItem(){throw Error('full')}},state),false);
});
test('navigation arrow is relative to car heading',async()=>{const {directionArrow}=await import('../src/routes.js');const start={x:0,z:0};assert.equal(directionArrow(start,0,{x:0,z:10}),'↑');assert.equal(directionArrow(start,0,{x:10,z:0}),'→');assert.equal(directionArrow(start,Math.PI/2,{x:10,z:0}),'↑')});
