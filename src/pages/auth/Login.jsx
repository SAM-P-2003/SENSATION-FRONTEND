import React, { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../../api.js';
import { label } from '../../utils/format.js';
export function Login({ onLogin }) {
    const [role,setRole]=useState('WAITER');
    const [error, setError] = useState(''), [busy, setBusy] = useState(false);
    return <div className="login">
    <form className="login-card" onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            const f = new FormData(e.currentTarget);
            if(role==='KITCHEN')document.documentElement.requestFullscreen?.().catch(()=>{});
            try {
                const session=await api('/login',null,'POST',Object.fromEntries(f));
                if(session.user.role!==role)throw Error('Select the correct role');
                onLogin(session);
            }
            catch (e) {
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
    <label>Role<select value={role} onChange={e=>setRole(e.target.value)}>{['WAITER','KITCHEN','CASHIER','ADMIN'].map(r=><option key={r}>{r}</option>)}</select></label>
    <label>Username<input name="username" required autoComplete="username"/>
    </label>
    {['ADMIN','CASHIER'].includes(role)&&<label>Password
    <input type="password" name="password" autoComplete="current-password" required/>
    </label>}
        {error && <div className="error">
        {error}
        </div>}
    <button disabled={busy}>
    {busy ? 'Signing in…' : 'Sign in'}
    </button>
    </form>
    </div>;
}
