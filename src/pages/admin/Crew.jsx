import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Orders } from '../../components/Orders.jsx';
import { Form } from '../../components/Form.jsx';
import { Field } from '../../components/Field.jsx';
import { id, label } from '../../utils/format.js';
export function Crew({ data, user, online, busy, action }) {
    const [newRole,setNewRole]=useState('WAITER');
    return <><Form title="Create staff account" busy={!online || busy} onSubmit={async (v, f) => {
            if (await action('/users', v))
                f.reset();
        }}>
    <Field name="name"/>
    <Field name="username"/>
    <label>Role<select name="role" value={newRole} onChange={e=>setNewRole(e.target.value)}>
        {['WAITER', 'KITCHEN', 'ADMIN'].map(x => <option key={x}>
        {x}
        </option>)}
    </select>
    </label>
    {newRole==='ADMIN'&&<label>Password (12+ characters)<input name="password" type="password" minLength={12} required/></label>}
    </Form><div className="grid">
        {(data.users || []).map(u => {
            const orders = (data.orders || []).filter(o => o.placedBy === id(u));
            return <article className="card" key={id(u)}>
            <h3>
            {u.name}
            </h3>
            <p>{u.username} · {u.role} · {u.active ? 'Active' : 'Disabled'}
            </p>
                {u.username !== 'admin' && id(u) !== user.id && <div className="actions">
                <button disabled={!online || busy} className="quiet" onClick={() => confirm(u.active ? 'Disable this account?' : 'Re-enable this account?') && action('/users/' + id(u) + (u.active ? '/disable' : '/enable'), {})}>
                {u.active ? 'Disable' : 'Enable'}
                </button>
                <button className="danger" disabled={!online || busy || u.active} onClick={() => {
                        if (confirm('Permanently delete ' + u.username + '? This cannot be undone.'))
                            action('/users/' + id(u), undefined, 'DELETE');
                    }}>Delete permanently</button>
                </div>}
                {u.active && ['WAITER','KITCHEN'].includes(u.role)&&<div className="actions"><button disabled={!online||busy} onClick={async()=>{const v=await action(`/users/${id(u)}/enrollment`,{});if(v)window.prompt('Single-use setup code (expires in 10 minutes). Copy and share privately with this employee:',v.code);}}>Generate device code</button><button className="quiet" disabled={!online||busy} onClick={()=>confirm('Revoke all approved devices for '+u.username+'?')&&action(`/users/${id(u)}/revoke-devices`,{})}>Revoke devices</button></div>}
                {['WAITER','KITCHEN'].includes(u.role)&&<label>Language<select disabled={!online||busy} value={u.language||'en'} onChange={e=>action(`/users/${id(u)}/language`,{language:e.target.value})}><option value="en">English</option><option value="kn">Kannada</option></select></label>}{u.role === 'WAITER' && <p>Orders: {orders.length} · Served: {orders.filter(o => o.status === 'SERVED').length}
                </p>}
            </article>;
        })}
    </div></>;
}
