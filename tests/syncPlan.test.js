import test from 'node:test';
import assert from 'node:assert/strict';
import {actionKeys,eventKeys,createRefreshQueue,keysFor,pageKeys,visibleKeys} from '../src/utils/syncPlan.js';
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

test('initial views use only required data and expense refresh stays isolated',()=>{
 assert.deepEqual(pageKeys('WAITER','Floor'),['me','floor']);
 assert.deepEqual(pageKeys('WAITER','Floor',true),['me','floor','menu','orders','requests']);
 assert.deepEqual(pageKeys('KITCHEN','Kitchen board'),['me','kitchen']);
 assert.deepEqual(pageKeys('CASHIER','Approvals'),['me','requests']);
 assert.deepEqual(pageKeys('ADMIN','Dashboard'),['me','summary','dashboard']);
 assert.deepEqual(pageKeys('ADMIN','Expenses'),['me','expenses']);
 assert.deepEqual(visibleKeys(pageKeys('ADMIN','Expenses'),eventKeys('ORDERS_CHANGED','ADMIN')),[]);
 assert.deepEqual(visibleKeys(pageKeys('ADMIN','Dashboard'),eventKeys('EXPENSES_CHANGED','ADMIN')),[]);
 assert.deepEqual(actionKeys('/expenses/x','ADMIN'),['expenses']);
 assert.deepEqual(eventKeys('unknown','ADMIN'),[]);
});
