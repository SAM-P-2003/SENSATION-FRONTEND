import React,{useMemo,useState} from 'react';
import {money,id,tableName} from '../../utils/format.js';
export function Approvals({data,online,busy,action}){
 const rows=data.requests||[],[limit,setLimit]=useState(30);
 const orderMap=useMemo(()=>new Map((data.orders||[]).map(o=>[id(o),o])),[data.orders]);
 const pending=r=>r.status==='PENDING'||(r.kind==='CANCEL'&&r.status==='APPROVED');
 function card(r){return <article className="card" key={id(r)}>
 <div className="row"><h3>{r.kind.replaceAll('_',' ')}</h3><span className="pill">{r.status}</span></div>
 {r.bookingId&&<p>{tableName(data.floor,r.bookingId)}</p>}
 {r.kind==='DISCOUNT'&&<div className="stack"><p>Bill total: <b>{r.grossAtRequest==null?'Not recorded (legacy)':money(r.grossAtRequest)}</b></p>
 {r.payableAtRequest!=null&&<p>Current payable: <b>{money(r.payableAtRequest)}</b></p>}
 <p>Discount requested: <b>{money(r.amount)}</b></p>{r.grossAtRequest!=null&&<p>Payable if approved: <b>{money(r.grossAtRequest-r.amount)}</b></p>}</div>}
 <p>Reason: {r.reason}</p>{r.kind==='CANCEL_DISH'&&<p>{r.quantity} × {orderMap.get(r.orderId)?.items?.find(i=>id(i)===r.lineId)?.name||r.lineId}</p>}
 <small>Request ID: {id(r)}</small>
 {r.status==='PENDING'&&<div className="actions"><button disabled={!online||busy} onClick={()=>action('/requests/'+id(r)+'/decision',{approve:true})}>Approve</button><button className="quiet" disabled={!online||busy} onClick={()=>action('/requests/'+id(r)+'/decision',{approve:false})}>Reject</button></div>}
 {r.kind==='CANCEL'&&r.status==='APPROVED'&&<div><p>Legacy approval: execution not recorded.</p><button disabled={!online||busy||!r.orderId} onClick={()=>confirm('Complete previously approved cancellation?')&&action('/requests/'+id(r)+'/decision',{approve:true})}>Complete legacy approval</button></div>}
 </article>;}
 const active=rows.filter(pending),history=rows.filter(r=>!pending(r));
 return <><h2>Pending approvals</h2><div className="grid">{active.map(card)}</div>{!active.length&&<p>No pending approvals.</p>}<h2>Approval history</h2><div className="grid">{history.slice(0,limit).map(card)}</div>{history.length>limit&&<button className="quiet" onClick={()=>setLimit(n=>n+30)}>Show more</button>}</>;
}
