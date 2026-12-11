import React, { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../../api.js';
import { label } from '../../utils/format.js';
export function Login({ onLogin }) {
    const [role,setRole]=useState('WAITER');
    const [setup,setSetup]=useState(false);
    const [error, setError] = useState(''), [busy, setBusy] = useState(false);
    return <div className="login">
    <form className="login-card" onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            const f = new FormData(e.currentTarget);
            if(role==='KITCHEN')document.documentElement.requestFullscreen?.().catch(()=>{});
            try {
                const payload=Object.fromEntries(f);
                payload.role=role;
                const deviceKey='sensation-device:'+String(payload.username||'').trim().toLowerCase();
                if(role!=='ADMIN'){payload.deviceToken=localStorage.getItem(deviceKey)||undefined;if(!setup)delete payload.enrollmentCode;}
                const session=await api('/login',null,'POST',payload);
                if(session.deviceToken){localStorage.setItem(deviceKey,session.deviceToken);delete session.deviceToken;}
                if(session.user.role!==role)throw Error('Select the correct role');
                onLogin(session);
            }
            catch (e) {
                if(e.status===428&&role!=='ADMIN')setSetup(true);
                setError(e.message);
                if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
            }
            finally {
                setBusy(false);
            }
        }}>
    <div className="logo big">S</div>
    <div className="eyebrow">WELCOME TO</div>
    <h1>Sensation</h1>
    <p>Family Restaurant · Staff workspace</p>
    <label>Role<select value={role} onChange={e=>{setRole(e.target.value);setSetup(false);setError('');}}>{['WAITER','KITCHEN','ADMIN'].map(r=><option key={r}>{r}</option>)}</select></label>
    <label>Username<input name="username" required autoComplete="username"/>
    </label>
    {role==='ADMIN'&&<label>Password
    <input type="password" name="password" autoComplete="current-password" required/>
    </label>}
    {role!=='ADMIN'&&<><button type="button" className="quiet" onClick={()=>setSetup(v=>!v)}>{setup?'Use authorized device':'Set up this device'}</button>{setup&&<label>One-time setup code<input name="enrollmentCode" autoComplete="off" autoCapitalize="none" spellCheck={false} required placeholder="Code from Admin"/></label>}</>}
        {error && <div className="error">
        {error}
        </div>}
    <button disabled={busy}>
    {busy ? 'Signing in…' : 'Sign in'}
    </button>
    </form>
    </div>;
}
