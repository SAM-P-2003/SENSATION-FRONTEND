import React,{useState} from 'react';
import {Form} from '../../components/Form.jsx';
import {Field} from '../../components/Field.jsx';
import {id} from '../../utils/format.js';
import {today} from './Expenses.jsx';
export function Inventory({data,role,online,busy,action}){
 const [purchase,setPurchase]=useState(null),[editing,setEditing]=useState(null),[search,setSearch]=useState('');
 const admin=role==='ADMIN',disabled=!online||busy;
 return <><Form key={editing?id(editing):'new'} title={editing?'Edit ingredient':'Add ingredient'} busy={disabled} onSubmit={async(v,f)=>{if(await action('/ingredients'+(editing?'/'+id(editing):''),v,editing?'PATCH':'POST')){f.reset();setEditing(null);}}}>
 <Field name="name" defaultValue={editing?.name}/><Field name="category" defaultValue={editing?.category||'General'}/><Field name="unit" title="Unit (g, ml, pcs)" defaultValue={editing?.unit||'g'}/>
 {admin&&<Field name="minimum" title="Minimum stock" type="number" min="0" defaultValue={editing?.minimum||0}/>}
 {editing&&<button type="button" onClick={()=>setEditing(null)}>Cancel edit</button>}</Form>
 {purchase&&<Form key={id(purchase)} title={'Restock '+purchase.name} busy={disabled} onSubmit={async v=>{if(await action('/ingredients/'+id(purchase)+'/restock',{quantity:Number(v.quantity),amount:Math.round(Number(v.amount)*100),expenseDate:v.expenseDate,paymentMethod:v.paymentMethod}))setPurchase(null);}}>
 <Field name="quantity" title={'Quantity ('+purchase.unit+')'} type="number" min="0.001" step="any"/><Field name="amount" title="Purchase cost (₹)" type="number" min="0" step="0.01"/><Field name="expenseDate" title="Purchase date" type="date" defaultValue={today()} max={today()}/><label>Payment<select name="paymentMethod"><option>CASH</option><option>UPI</option></select></label><button type="button" onClick={()=>setPurchase(null)}>Cancel</button></Form>}
 <input className="search" placeholder="Find ingredient" value={search} onChange={e=>setSearch(e.target.value)}/>
 <div className="grid">{(data.ingredients||[]).filter(i=>i.name.toLowerCase().includes(search.toLowerCase())).map(i=><article className="card" key={id(i)}><h3>{i.name}</h3><p>{i.category||'General'}</p><b>Available {i.stock-i.reserved} {i.unit}</b><p>Stock {i.stock} · Reserved {i.reserved} · Minimum {i.minimum||0} {i.unit}</p><div className="actions"><button disabled={disabled} onClick={()=>{setPurchase(i);window.scrollTo({top:0});}}>Restock</button>{admin&&<><button disabled={disabled} onClick={()=>{setEditing(i);window.scrollTo({top:0});}}>Edit</button><button disabled={disabled} onClick={()=>{const v=prompt('Correct total stock',String(i.stock));if(v===null||!v.trim())return;const reason=prompt('Reason for correction');if(reason?.trim())action('/ingredients/'+id(i)+'/correct',{stock:Number(v),reason});}}>Correct stock</button><button className="danger" disabled={disabled} onClick={()=>confirm('Delete unused ingredient?')&&action('/ingredients/'+id(i),undefined,'DELETE')}>Delete</button></>}</div></article>)}</div></>;
}
