import React from 'react';
import { money, id, tableName } from '../../utils/format.js';
export function Approvals({data,online,busy,action}) {
    const rows=data.requests||[];
    const pending=r=>r.status==='PENDING'||(r.kind==='CANCEL'&&r.status==='APPROVED');
    function card(r){
        return <article className="card" key={id(r)}>
            <div className="row"><h3>{r.kind}</h3><span className="pill">{r.status}</span></div>
            <p>{r.reason}</p>{r.kind==='CANCEL_DISH'&&<p>{r.quantity} × {data.orders?.find(o=>id(o)===r.orderId)?.items?.find(i=>id(i)===r.lineId)?.name||r.lineId}</p>}<p>{r.bookingId?tableName(data.floor,r.bookingId):''} {r.kind==='DISCOUNT'?money(r.amount):''}</p>
            <small>Request ID: {id(r)}</small>
            {r.status==='PENDING'&&<div className="actions">
                <button disabled={!online||busy} onClick={()=>action(`/requests/${id(r)}/decision`,{approve:true})}>Approve</button>
                <button className="quiet" disabled={!online||busy} onClick={()=>action(`/requests/${id(r)}/decision`,{approve:false})}>Reject</button>
            </div>}
            {r.kind==='CANCEL'&&r.status==='APPROVED'&&<div><p>Legacy approval: execution not recorded.</p><button disabled={!online||busy||!r.orderId} onClick={()=>confirm('Complete previously approved cancellation?')&&action(`/requests/${id(r)}/decision`,{approve:true})}>Complete legacy approval</button></div>}
        </article>;
    }
    return <><h2>Pending approvals</h2><div className="grid">{rows.filter(pending).map(card)}</div>{!rows.some(pending)&&<p>No pending approvals.</p>}<h2>Approval history</h2><div className="grid">{rows.filter(r=>!pending(r)).map(card)}</div></>;
}
