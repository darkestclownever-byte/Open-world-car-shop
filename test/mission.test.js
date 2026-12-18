import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMissionState, serviceCustomer } from '../src/mission.js';

test('first customer service pays once', () => {
  const initial = createMissionState();
  assert.equal(initial.money, 12500);
  assert.equal(initial.customerServed, false);
  const completed = serviceCustomer(initial);
  assert.deepEqual(completed, { money: 12750, customerServed: true });
  assert.deepEqual(serviceCustomer(completed), completed);
  assert.equal(initial.customerServed, false);
});
