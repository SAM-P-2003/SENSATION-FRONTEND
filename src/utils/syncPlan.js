const common=['floor','menu','orders','notifications','me','requests'];
const management=['users','categories','dishes','ingredients','expenses'];
export const keysFor=role=>({WAITER:[...common,'myBills'],KITCHEN:['kitchen','me'],CASHIER:[...common,...management],ADMIN:[...common,...management,'summary','earnings']}[role]||[]);
const events={
 FLOOR_CHANGED:['floor'],ORDERS_CHANGED:['orders','kitchen'],ORDER_PLACED:['kitchen'],TABLE_BILL_UPDATED:['orders','floor'],
 MENU_CHANGED:['menu','categories','dishes','ingredients'],DISH_REOPENED:['menu','dishes'],
 APPROVAL_REQUESTED:['requests'],APPROVALS_CHANGED:['requests'],NOTIFICATION:['notifications'],NOTIFICATIONS_CHANGED:['notifications'],
 USERS_CHANGED:['users','me'],LANGUAGE_CHANGED:['me','users'],EXPENSES_CHANGED:['expenses'],
 EARNINGS_CHANGED:['earnings','summary'],PAYMENTS_CHANGED:['myBills','requests'],PAYMENT_SETTINGS_CHANGED:[],
 BUSINESS_DAY_CHANGED:['menu','dishes','earnings'],HISTORY_ARCHIVED:['orders','requests','notifications','expenses','summary','earnings','myBills'],
 SESSION_REVOKED:[]
};
export function eventKeys(event,role){const allowed=keysFor(role);return (Object.hasOwn(events,event)?events[event]:allowed).filter(k=>allowed.includes(k));}
export function actionKeys(path,role){
 const allowed=keysFor(role);
 let keys;
 if(path==='/orders'||path.startsWith('/orders/'))keys=['floor','orders','menu','ingredients','requests','notifications','kitchen'];
 else if(path.startsWith('/bookings/'))keys=path.endsWith('/pay')?['floor','orders','requests','myBills','earnings','summary','notifications']:['floor','orders','requests'];
 else if(path==='/bookings')keys=['floor'];
 else if(path.startsWith('/requests'))keys=['requests','floor','orders','menu','ingredients','dishes','notifications'];
 else if(path.startsWith('/dishes')||path.startsWith('/categories'))keys=['menu','dishes','categories','requests','notifications'];
 else if(path.startsWith('/ingredients'))keys=['ingredients','menu','expenses','notifications'];
 else if(path.startsWith('/expenses'))keys=['expenses','ingredients','menu','notifications'];
 else if(path.startsWith('/users')||path.startsWith('/me'))keys=['users','me'];
 else if(path.startsWith('/notifications'))keys=['notifications'];
 else if(path==='/payment-settings')keys=[];
 else keys=allowed;
 return keys.filter(k=>allowed.includes(k));
}
// Single-flight, coalesced refresh: callers queued during a request get a new
// snapshot AFTER that request. A mutation never waits on a pre-mutation read.
export function createRefreshQueue(read,delay=80){
 let pending=[],timer=null,running=false,closed=false;
 async function drain(){
   timer=null;if(running||closed||!pending.length)return;
   running=true;const batch=pending;pending=[];
   const keys=[...new Set(batch.flatMap(j=>j.keys))];
   let ok=false;try{ok=await read(keys);}catch{}finally{
     for(const job of batch)job.resolve(ok&&!closed);
     running=false;if(pending.length&&!closed)timer=setTimeout(drain,delay);
   }
 }
 return {request(keys){if(closed||!keys.length)return Promise.resolve(true);return new Promise(resolve=>{pending.push({keys,resolve});if(!running&&timer===null)timer=setTimeout(drain,delay);});},
 close(){closed=true;if(timer!==null)clearTimeout(timer);for(const job of pending)job.resolve(false);pending=[];},
 };
}
