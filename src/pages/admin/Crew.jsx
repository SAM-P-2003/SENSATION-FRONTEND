import React, {useState} from 'react';
import {Form} from '../../components/Form.jsx';
import {Field} from '../../components/Field.jsx';
import {id} from '../../utils/format.js';

export function Crew({data,user,online,busy,action}) {
    const [newRole,setNewRole]=useState('WAITER');
    const admin=user.role==='ADMIN';
    const disabled=!online||busy;
    return <>
        <Form title="Create staff account" busy={disabled} onSubmit={async(v,f)=>{
            if(await action('/users',v)){f.reset();setNewRole('WAITER');}
        }}>
            <Field name="name" title="Name"/>
            <Field name="username" title="Username"/>
            <label>Role<select name="role" value={newRole} onChange={e=>setNewRole(e.target.value)}>
                {(admin?['WAITER','KITCHEN','CASHIER','ADMIN']:['WAITER','KITCHEN']).map(x=><option key={x}>{x}</option>)}
            </select></label>
            {['ADMIN','CASHIER'].includes(newRole)&&<label>Password (12+ characters)<input name="password" type="password" minLength={12} required/></label>}
        </Form>
        <div className="grid crew-grid">
            {(data.users||[]).map(u=>{
                const orders=(data.orders||[]).filter(o=>o.placedBy===id(u));
                const ordinary=!u.isSystemAccount;
                return <article className="card crew-card" key={id(u)}>
                    <div className="crew-heading"><h3>{u.name}</h3><span className={'pill crew-status '+(u.active?'good':'bad')}>{u.active?'Active':'Disabled'}</span></div>
                    <p className="crew-meta">{u.username} · {u.role}</p>
                    {ordinary&&<div className="actions crew-actions">
                        {u.username!=='admin'&&id(u)!==user.id&&<>
                            <button disabled={disabled} className="quiet" onClick={()=>confirm(u.active?'Disable this account?':'Re-enable this account?')&&action('/users/'+id(u)+(u.active?'/disable':'/enable'),{})}>{u.active?'Disable':'Enable'}</button>
                            {admin&&<button className="danger" disabled={disabled||u.active} onClick={()=>confirm('Permanently delete '+u.username+'? This cannot be undone.')&&action('/users/'+id(u),undefined,'DELETE')}>Delete permanently</button>}
                        </>}
                        <button className="quiet" disabled={disabled} onClick={()=>{const name=prompt('Employee name',u.name);if(name?.trim())action('/users/'+id(u),{name},'PATCH');}}>Edit name</button>
                        {u.active&&<>
                            <button disabled={disabled} onClick={async()=>{const v=await action('/users/'+id(u)+'/enrollment',{});if(v)window.prompt('Single-use setup code (expires in 10 minutes). Copy and share privately with this employee:',v.code);}}>Generate device code</button>
                            {admin&&<button className="quiet" disabled={disabled} onClick={()=>confirm('Revoke all approved devices for '+u.username+'?')&&action('/users/'+id(u)+'/revoke-devices',{})}>Revoke devices</button>}
                        </>}
                    </div>}
                    {admin&&['WAITER','KITCHEN'].includes(u.role)&&<label>Language<select disabled={disabled} value={u.language||'en'} onChange={e=>action('/users/'+id(u)+'/language',{language:e.target.value})}><option value="en">English</option><option value="kn">Kannada</option></select></label>}
                    {u.role==='WAITER'&&<p className="crew-stats">Orders: {orders.length} · Served: {orders.filter(o=>o.status==='SERVED').length}</p>}
                </article>;
            })}
        </div>
    </>;
}
