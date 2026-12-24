import test from 'node:test';
import assert from 'node:assert/strict';
import {actionKeys,eventKeys,createRefreshQueue,keysFor} from '../src/utils/syncPlan.js';
test('scoped updates respect role permissions',()=>{
 assert.deepEqual(eventKeys('ORDERS_CHANGED','KITCHEN'),['kitchen']);
 assert.deepEqual(eventKeys('EARNINGS_CHANGED','CASHIER'),[]);
 assert.deepEqual(eventKeys('APPROVALS_CHANGED','WAITER'),['requests']);
 assert.deepEqual(actionKeys('/notifications/x/read','ADMIN'),['notifications']);
 assert.equal(keysFor('ADMIN').length,13);
 assert.equal(keysFor('CASHIER').includes('earnings'),false);
});
test('burst events coalesce into a single read',async()=>{
 const calls=[],q=createRefreshQueue(async keys=>{calls.push(keys);return true;},1);
 await Promise.all([q.request(['floor']),q.request(['orders','floor']),q.request(['requests'])]);
 assert.deepEqual(calls,[['floor','orders','requests']]);q.close();
});
test('mutation after in-flight read receives a trailing refresh',async()=>{
 let resolveFirst,started;const begin=new Promise(r=>started=r),calls=[];
 const q=createRefreshQueue(async keys=>{calls.push(keys);if(calls.length===1){started();await new Promise(r=>resolveFirst=r);}return true;},1);
 const first=q.request(['floor']);await begin;const second=q.request(['floor','orders']);resolveFirst();
 await Promise.all([first,second]);assert.deepEqual(calls,[['floor'],['floor','orders']]);q.close();
});
test('closed coordinator releases queued callers',async()=>{
 const q=createRefreshQueue(async()=>true,100);const pending=q.request(['floor']);q.close();assert.equal(await pending,false);
});
