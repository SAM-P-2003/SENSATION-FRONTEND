import React, { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../../api.js';
import { label } from '../../utils/format.js';
export function Login({ onLogin }) {
    let saved=null;try{saved=JSON.parse(localStorage.getItem('sensation-saved-v16')||'null');}catch{}
    const [role,setRole]=useState(saved?.role||'WAITER'),[username,setUsername]=useState(saved?.username||''),[lang,setLang]=useState(localStorage.getItem('sensation-language')||'en'),[changed,setChanged]=useState(false);
    const staff=['WAITER','KITCHEN'].includes(role);const t=(en,kn)=>staff&&lang==='kn'?kn:en;
    const [setup,setSetup]=useState(false);
    const [error, setError] = useState(''), [busy, setBusy] = useState(false);
    return <div className="login">
    <form className="login-card" onSubmit={async (e) => {
            e.preventDefault();
            if(busy)return;
            setBusy(true);
            setError('');
            const f = new FormData(e.currentTarget);
            if(role==='KITCHEN')document.documentElement.requestFullscreen?.().catch(()=>{});
            try {
                const payload=Object.fromEntries(f);
                payload.role=role;payload.language=staff?lang:'en';
                const deviceKey='sensation-device:'+String(payload.username||'').trim().toLowerCase();
                payload.deviceToken=localStorage.getItem(deviceKey)||undefined;if(!setup)delete payload.enrollmentCode;
                const session=await api('/login',null,'POST',payload);
                if(session.deviceToken){localStorage.setItem(deviceKey,session.deviceToken);delete session.deviceToken;}
                if(session.user.role!==role)throw Error('Select the correct role');
                if(staff){if(changed){await api('/me/language',session.token,'POST',{language:lang});session.user.language=lang;}localStorage.setItem('sensation-language',session.user.language||'en');}localStorage.setItem('sensation-saved-v16',JSON.stringify(session.user));
                onLogin(session);
            }
            catch (e) {
                if(e.status===428)setSetup(true);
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
    {staff&&<label>{t('Language','ಭಾಷೆ')}<select value={lang} onChange={e=>{setLang(e.target.value);setChanged(true)}}><option value="en">English</option><option value="kn">ಕನ್ನಡ</option></select></label>}
    <label>{t('Role','ಪಾತ್ರ')}<select value={role} onChange={e=>{setRole(e.target.value);setSetup(false);setError('');}}>{['WAITER','KITCHEN','CASHIER','ADMIN'].map(r=><option key={r}>{r}</option>)}</select></label>
    <label>{t('Username','ಬಳಕೆದಾರ ಹೆಸರು')}<input name="username" value={username} onChange={e=>setUsername(e.target.value)} required autoComplete="username"/>
    </label>
    {!staff&&<label>Password
    <input type="password" name="password" autoComplete="current-password" required/>
    </label>}
    {(staff||setup)&&<><button type="button" className="quiet" onClick={()=>setSetup(v=>!v)}>{setup?'Use authorized device':'Set up this device'}</button>{setup&&<label>One-time setup code<input name="enrollmentCode" autoComplete="off" autoCapitalize="none" spellCheck={false} required placeholder="Code from Admin"/></label>}</>}
        {error && <div className="error">
        {error}
        </div>}
    <button disabled={busy}>
    {busy ? t('Signing in…','ಲಾಗಿನ್ ಆಗುತ್ತಿದೆ…') : saved?.username===username&&saved?.role===role&&!setup?t('Continue as ','ಮುಂದುವರಿಸಿ: ')+saved.name:t('Sign in','ಲಾಗಿನ್')}
    </button>
    {saved&&<button type="button" className="quiet" onClick={()=>{setUsername('');setSetup(false);}}>{t('Use another account','ಬೇರೆ ಖಾತೆ')}</button>}
    </form>
    </div>;
}
