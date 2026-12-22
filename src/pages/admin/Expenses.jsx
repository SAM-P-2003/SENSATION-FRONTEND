import React,{useState} from 'react';
import {Form} from '../../components/Form.jsx';
import {Field} from '../../components/Field.jsx';
import {money,id} from '../../utils/format.js';
export const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
export function Expenses({data,role,online,busy,action,tell}){
 const [from,setFrom]=useState(''),[to,setTo]=useState(''),[editing,setEditing]=useState(null);
 const rows=(data.expenses||[]).filter(r=>(!from||r.expenseDate>=from)&&(!to||r.expenseDate<=to));
 const admin=role==='ADMIN';
 return <><Form key={editing? id(editing):'new'} title={editing?'Edit expense':'Record expense'} busy={!online||busy} onSubmit={async(v,f)=>{
  if(await action('/expenses'+(editing?'/'+id(editing):''),{...v,amount:Math.round(Number(v.amount)*100)},editing?'PATCH':'POST')){setEditing(null);f.reset();tell('Expense saved');}
 }}>
 <label>Type<select name="kind" defaultValue={editing?.kind||'EXPENSE'}><option>EXPENSE</option><option>PURCHASE</option></select></label>
 <Field name="description" defaultValue={editing?.description}/><Field name="category" defaultValue={editing?.category||'General'}/>
 <Field name="expenseDate" title="Expense date" type="date" max={today()} defaultValue={editing?.expenseDate||today()}/>
 <Field name="amount" title="Amount (₹)" type="number" min="0" step="0.01" defaultValue={editing?editing.amount/100:undefined}/>
 <label>Payment<select name="paymentMethod" defaultValue={editing?.paymentMethod||'CASH'}>{['CASH','UPI','OTHER'].map(x=><option key={x}>{x}</option>)}</select></label>
 {editing&&<button type="button" className="quiet" onClick={()=>setEditing(null)}>Cancel edit</button>}</Form>
 <div className="expense-filters"><label>From<input type="date" value={from} max={to||today()} onChange={e=>setFrom(e.target.value)}/></label><label>To<input type="date" value={to} min={from} max={today()} onChange={e=>setTo(e.target.value)}/></label><button className="quiet" onClick={()=>{setFrom(today());setTo(today());}}>Today</button><button className="quiet" onClick={()=>{setFrom('');setTo('');}}>All dates</button></div>
 <h2>Expense history</h2>{!rows.length&&<p>No expenses found.</p>}<div className="grid">{rows.map(r=><article className="card" key={id(r)}><h3>{r.description}</h3><b>{money(r.amount)}</b><p>{r.expenseDate} · {r.kind} · {r.category||'General'}</p>{r.ingredientId&&<p>Stock added: {r.quantity} {r.unit}</p>}{admin&&<div className="actions"><button disabled={!online||busy} onClick={()=>{setEditing(r);window.scrollTo({top:0});}}>Edit</button><button className="danger" disabled={!online||busy} onClick={()=>confirm(r.ingredientId?'Delete purchase and reverse the stock addition?':'Delete this expense?')&&action('/expenses/'+id(r),undefined,'DELETE')}>Delete</button></div>}</article>)}</div></>;
}
