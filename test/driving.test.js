import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stepDriving } from '../src/driving.js';
const start = { speed: 0, heading: 0, x: 0, z: -18 };
test('holding gas accelerates and moves from shop toward road', () => {
  let car = start;
  for (let i = 0; i < 60; i++) car = stepDriving(car, {gas: true}, 1/60);
  assert.ok(car.speed > 0);
  assert.ok(car.z > start.z + 5);
});
test('steering right moves toward positive X; brake reverses from standstill', () => {
  const right = stepDriving({ ...start, speed: 10 }, {right: true, gas: true}, .04);
  assert.ok(right.x > 0);
  const reverse = stepDriving(start, {brake: true}, .04);
  assert.ok(reverse.z < start.z);
});
