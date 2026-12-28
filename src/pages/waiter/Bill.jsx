import React,{useCallback,useEffect,useRef,useState} from 'react';
import {download} from '../../api.js';
import {money,date,short} from '../../utils/format.js';
const reasons={CUSTOMER_REQUEST:'Customer request',LOYALTY:'Regular customer',SERVICE_ISSUE:'Service issue',SPECIAL_OCCASION:'Special occasion',PROMOTION:'Approved promotion',OTHER:'Other'};
function parseAmount(raw){if(!/^\d+(\.\d{1,2})?$/.test(raw.trim()))return null;const [whole,fraction='']=raw.trim().split('.');const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));return Number.isSafeInteger(n)&&n>0?n:null;}
export function BillView({booking,back,done,call,token,online,busy,action,tell,requestSignal}){
 const [bill,setBill]=useState(null),[method,setMethod]=useState('CASH'),[error,setError]=useState(''),[loading,setLoading]=useState(false),[paying,setPaying]=useState(false);
 const [amount,setAmount]=useState(''),[reason,setReason]=useState(''),[detail,setDetail]=useState('');
 const modal=useRef(null),generation=useRef(0),lock=useRef(false);
 const load=useCallback(async()=>{const n=++generation.current;setLoading(true);setError('');try{const q=await call(`/bookings/${booking}/bill`);if(n!==generation.current)return;setBill(q);}catch(e){if(n===generation.current){setBill(null);setError(e.message);}}finally{if(n===generation.current)setLoading(false);}},[booking,call]);
 useEffect(()=>{if(online)void load();return()=>{generation.current++;};},[load,online,requestSignal]);
 const paid=Boolean(bill?.paidAt),pending=bill?.discountStatus==='PENDING';
 async function pay(){if(lock.current||paying||!online||!bill||paid||pending||loading)return;if(!confirm(`Confirm you have received ${money(bill.net)} via ${method}? The table will be released.`))return;lock.current=true;setPaying(true);try{const v=await action(`/bookings/${booking}/pay`,{method,expectedNet:bill.net,quoteRevision:bill.quoteRevision});if(v){generation.current++;setLoading(false);setBill(v);tell('Payment recorded. Table released.');}else await load();}finally{lock.current=false;setPaying(false);}}
 async function save(){try{await download(`/bookings/${booking}/bill.pdf`,token,`Sensation-${short(booking)}${paid?'-paid':''}.pdf`);}catch(e){setError(e.message);}}
 const paise=parseAmount(amount),valid=paise!==null&&paise<=(bill?.gross||0)&&!!reason&&(reason!=='OTHER'||detail.trim().length>0);
 async function discount(e){e.preventDefault();if(!valid||lock.current||pending||paid||!online||loading)return;lock.current=true;setPaying(true);try{if(await action('/requests',{kind:'DISCOUNT',bookingId:booking,reasonCode:reason,reason:detail.trim(),amount:paise})){modal.current?.close();tell('Discount requested. Waiting for approval.');await load();}}finally{lock.current=false;setPaying(false);}}
 return <section className="card bill-view"><div className="row"><button className="quiet" onClick={paid?done:back}>← {paid?'Floor':'Back'}</button><h2>{paid?'Payment receipt':'Customer bill'}</h2><button className="quiet" disabled={!online||loading||paying} onClick={load}>Refresh</button></div>{error&&<p className="error">{error}</p>}{loading&&!bill&&<p>Loading bill…</p>}{bill&&<>
 <div className="receipt"><h2>Sensation Family Restaurant</h2><p>{(bill.codes||[]).join(' + ')} · {bill.businessDate||''} · #{short(booking)}</p><p className="pill">{paid?'PAID':'UNPAID'}</p>{bill.lines.map((i,n)=><div className="row bill-line" key={n}><span>{i.quantity} × {i.name}<small>{money(i.price)} each</small></span><b>{money(i.gross)}</b></div>)}<div className="row"><span>Gross</span><b>{money(bill.gross)}</b></div>{bill.discount>0&&<div className="row"><span>Approved discount</span><b>−{money(bill.discount)}</b></div>}<div className="row bill-total"><b>{paid?'Paid':'Total payable'}</b><h2>{money(bill.net)}</h2></div></div>
 <button className="quiet" disabled={!online||loading} onClick={save}>Download PDF</button>
 {paid?<><p>Received via {bill.method} · {date(bill.paidAt)}</p><button onClick={done}>Done · Return to floor</button></>:<>
 {pending?<p className="warning" role="status">Discount of {money(bill.requestedDiscount)} awaiting Admin / Cashier approval. Payment is disabled until a decision is made.</p>:bill.discountStatus==='REJECTED'?<p className="settled-note">Discount rejected. Current payable total is unchanged.</p>:bill.discountStatus==='APPROVED'?<p className="settled-note">Discount approved and applied.</p>:null}
 <button className="quiet" disabled={!online||busy||paying||loading||pending||bill.discount>0} onClick={()=>{setAmount('');setReason('');setDetail('');modal.current?.showModal();}}>Request discount</button>
 <dialog className="confirmation-dialog" ref={modal} aria-labelledby="discount-title" onCancel={e=>{if(paying)e.preventDefault();}}>
   <form onSubmit={discount}><h2 id="discount-title">Request discount</h2><p>Current total: <b>{money(bill.net)}</b></p>
   <label>Discount amount (₹)<input inputMode="decimal" placeholder="e.g. 100.00" value={amount} onChange={e=>{setAmount(e.target.value);setReason('');setDetail('');}} disabled={paying} required autoFocus/></label>
   {paise!==null&&paise<=bill.gross?<><p>Total if approved: <b>{money(bill.gross-paise)}</b></p><label>Reason<select value={reason} onChange={e=>setReason(e.target.value)} disabled={paying} required><option value="">Select reason</option>{Object.entries(reasons).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>{reason==='OTHER'&&<label>Other reason<input maxLength={500} value={detail} onChange={e=>setDetail(e.target.value)} required disabled={paying}/></label>}</>:amount&&<p className="error">Enter a valid amount up to {money(bill.gross)}.</p>}
   <div className="actions"><button type="button" className="quiet" disabled={paying} onClick={()=>modal.current?.close()}>Cancel</button><button disabled={!valid||paying||!online||busy||loading||pending}>{paying?'Submitting…':'Send request'}</button></div></form>
 </dialog><h3>Payment method</h3>
 <div className="actions"><label><input type="radio" name="payment-method" checked={method==='CASH'} disabled={paying||loading} onChange={()=>setMethod('CASH')}/> Cash (default)</label><label><input type="radio" name="payment-method" checked={method==='UPI'} disabled={paying||loading} onChange={()=>setMethod('UPI')}/> UPI</label></div>
 {method==='UPI'&&<p>Verify actual receipt before closing the bill.</p>}
 <button disabled={!online||busy||loading||paying||pending} onClick={pay}>{paying?'Working…':'Close · Mark paid'}</button>
 <button className="quiet" disabled={!online||busy||paying||loading||pending} onClick={async()=>{if(confirm('Reopen this unpaid booking to take more orders?')&&await action(`/bookings/${booking}/reopen`,{}))back();}}>Reopen order</button></>}
 </>}</section>;
}
