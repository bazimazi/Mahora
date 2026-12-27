import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listenDateSwipes } from '../web/date-swipe.js';

test('date swipes yield to taps, vertical scroll, zoom, cancellation and locked or detached editors',()=>{
  const surface = new EventTarget();
  let blocked = false;
  const grid = {dir:'ltr',isConnected:true};
  surface.closest = selector=>selector === '.dates' ? grid : null;
  const moves = [];
  listenDateSwipes(surface,'.dates',()=>blocked,(target,dir)=>{
    assert.equal(target,grid);
    moves.push(dir);
  });
  const point = (clientX,clientY)=>({clientX,clientY});
  const send = (type,touches,changedTouches=[])=>surface.dispatchEvent(
    Object.assign(new Event(type,{cancelable:true}),{touches,changedTouches}));
  const start = ()=>send('touchstart',[point(100,120)]);
  const end = (x=180,y=120)=>send('touchend',[],[point(x,y)]);
  start(); assert.ok(end(120));
  start(); assert.ok(end(170,200));
  start(); send('touchstart',[point(100,120),point(180,120)]); assert.ok(end());
  start(); send('touchcancel',[]); assert.ok(end());
  start(); blocked = true; assert.ok(end());
  start(); blocked = false; assert.ok(end());
  start(); grid.isConnected = false; assert.ok(end());
  assert.deepEqual(moves,[]);
  grid.isConnected = true;
  start(); assert.equal(end(),false);
  grid.dir = 'rtl';
  start(); assert.equal(end(),false);
  assert.deepEqual(moves,[-1,1]);
});
