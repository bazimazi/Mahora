import test from 'node:test';
import assert from 'node:assert/strict';
import { pickBoundary, endForLength } from '../web/period-picker.js';

const today = '2026-03-25';
const choose = (...args) => pickBoundary(...args, today);

test('duration includes the first day and follows calendar dates across leap day and Nowruz',()=>{
  assert.equal(endForLength('2024-02-28',3,today),'2024-03-01');
  assert.equal(endForLength('2025-03-19',4,today),'2025-03-22');
  assert.equal(endForLength('2025-12-30',4,today),'2026-01-02');
  assert.equal(endForLength('1900-01-01',1,today),'1900-01-01');
  assert.equal(endForLength('2025-03-25',366,today),today);
});

test('duration never creates future or malformed ranges',()=>{
  for (const n of [0,2.4,-1,367,NaN,'5']) assert.equal(endForLength('2024-01-01',n,today),undefined);
  assert.equal(endForLength(today,2,today),undefined);
  assert.equal(endForLength('2025-02-29',1,today),undefined);
});

test('the first tap works alone and a second date works in either order', () => {
  const first = choose(today,today,'start','2026-02-28');
  assert.deepEqual(first,['2026-02-28','2026-02-28']);
  assert.deepEqual(choose(...first,'end','2026-03-02'),['2026-02-28','2026-03-02']);
  assert.deepEqual(choose(...first,'end','2026-02-27'),['2026-02-27','2026-02-28']);
  assert.deepEqual(choose('', '', 'end', today), [today,today]);
});

test('changing the start keeps the other boundary until the new first day passes it', () => {
  const range = ['2026-03-17','2026-03-21'];
  assert.deepEqual(choose(...range,'start','2026-03-20'),['2026-03-20','2026-03-21']);
  assert.deepEqual(choose(...range,'start','2026-03-08'),['2026-03-08','2026-03-21']);
  assert.deepEqual(choose(...range,'start',today),[today,today]);
  assert.deepEqual(choose(...range,'end',range[0]),[range[0],range[0]]);
});

test('invalid, future and oversized ranges are rejected before saving', () => {
  for (const invalid of ['1899-12-31','2026-02-29','2026-03-26','']) {
    assert.throws(() => choose(today,today,'start',invalid),/366/);
  }
  assert.deepEqual(choose('2025-03-25','','end',today),['2025-03-25',today]);
  assert.throws(() => choose('2025-03-24','','end',today),/366/);
  assert.throws(() => choose(today,today,'end','2025-03-24'),/366/);
});
