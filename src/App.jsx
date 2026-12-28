import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {keysFor,eventKeys,actionKeys,createRefreshQueue,pageKeys,visibleKeys} from './utils/syncPlan.js';
import { io } from 'socket.io-client';
import { api, socketUrl, cacheGet, cachePut, queueGet, queuePut, queueDelete } from './api.js';
import {Earnings,MyBills} from './pages/admin/Payments.jsx';
import { Login } from './pages/auth/Login.jsx';
import { Floor } from './components/Floor.jsx';
import { WaiterFloor } from './pages/waiter/WaiterFloor.jsx';
import { Queue } from './pages/waiter/Queue.jsx';
import { Kitchen } from './pages/kitchen/Kitchen.jsx';
import { Orders } from './components/Orders.jsx';
import { MenuAdmin } from './pages/admin/MenuAdmin.jsx';
import { Expenses } from './pages/admin/Expenses.jsx';
import { Crew } from './pages/admin/Crew.jsx';
import { Approvals } from './pages/admin/Approvals.jsx';
import { Dashboard } from './pages/admin/Dashboard.jsx';
import { Reports } from './pages/admin/Reports.jsx';
import { Archive } from './pages/admin/Archive.jsx';
import { date, id, short, label } from './utils/format.js';
import { initial,persist,clearSession } from './utils/session.js';
export function App() {
    const [session, setSession] = useState(initial), [page, setPage] = useState(''), [selectedBooking,setSelectedBooking]=useState(null), [data, setData] = useState({}), [online, setOnline] = useState(false), [notice, setNotice] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [queue, setQueue] = useState([]);
    const syncing = useRef(false), audio = useRef(null), liveSession = useRef(session), actionLock = useRef(false);
    liveSession.current = session;
    const user = session?.user, token = session?.token, role = user?.role;
    const nav = {
        CASHIER: ['Approvals','Crew','Menu management','Order history','Expenses','Notifications'],
        WAITER: ['Floor', 'My orders', 'My bills', 'Notifications', 'Offline queue'],
        KITCHEN: ['Kitchen board'],
        ADMIN: ['Dashboard', 'Earnings', 'Expenses', 'Menu management', 'Crew', 'Approvals', 'Order history', 'Reports', 'Data archival', 'Floor','Notifications']
    }[role] || [];
    const activeKeys=useRef([]);
    const active=pageKeys(role,page||nav[0],Boolean(selectedBooking));
    activeKeys.current=active;
    const activeSignature=active.join(',');
    const [loadedScope,setLoadedScope]=useState('');
    const scopeId=(user?.id||'')+':'+activeSignature;
    function navigate(next) {
        setPage(next);
        if(next==='Floor')setSelectedBooking(null);
        window.scrollTo(0,0);
    }
    const navLabel = n => user?.language==='kn'?({'Floor':'ಟೇಬಲ್‌ಗಳು','My orders':'ನನ್ನ ಆರ್ಡರ್‌ಗಳು','My bills':'ನನ್ನ ಬಿಲ್‌ಗಳು','Notifications':'ಸೂಚನೆಗಳು','Offline queue':'ಆಫ್‌ಲೈನ್ ಆರ್ಡರ್‌ಗಳು'}[n]||n):n;
    const unread = (data.notifications||[]).filter(n=>!n.read).length;
    const call = useCallback((p, m = 'GET', b) => api(p, token, m, b), [token]);
    const tell = msg => {
        setNotice(msg);
        setTimeout(() => setNotice(n => n === msg ? '' : n), 6500);
    };
    const coordinator=useMemo(()=>{
        const versions={};
        const current=()=>Boolean(user&&liveSession.current?.user.id===user.id&&liveSession.current?.token===token);
        return createRefreshQueue(async keys=>{
            if(!current())return false;
            keys=visibleKeys(activeKeys.current,keys);if(!keys.length)return true;
            try{
                const known=keys.filter(k=>versions[k]).map(k=>k+':'+versions[k]).join(',');
                const result=await call('/sync?keys='+encodeURIComponent(keys.join(','))+(known?'&known='+encodeURIComponent(known):''));
                if(!current())return false;
                if(!result?.data||!result?.versions)throw Error('Invalid sync response');
                const changed=result.data;
                Object.assign(versions,result.versions);
                if(changed.me&&(changed.me.language!==liveSession.current.user.language||changed.me.name!==liveSession.current.user.name)){
                    setSession(prior=>{if(!prior||prior.token!==token)return prior;const next={...prior,user:{...prior.user,name:changed.me.name,language:changed.me.language}};persist(next);localStorage.setItem('sensation-language',changed.me.language);return next;});
                }
                if(Object.keys(changed).length)setData(d=>({...d,...changed}));
                setOnline(true);
                // Cache only changed, non-financial snapshots. Cache failures do not fail live requests.
                for(const [k,v] of Object.entries(changed))if(!['earnings','myBills','me','expenses','summary','dashboard'].includes(k))void cachePut(user.id+':'+k,v).catch(()=>{});
                return true;
            }catch(e){
                if(!current())return false;
                setOnline(false);
                if(e.status===401){void renewSession();return false;}
                if(e.status===403){setData({});for(const k of Object.keys(versions))delete versions[k];setError('Access denied; refresh your session.');return false;}
                if(e.network||e.status>=500){
                    const cached=await Promise.all(keys.filter(k=>!['earnings','myBills','me','expenses','summary','dashboard'].includes(k)).map(async k=>[k,await cacheGet(user.id+':'+k).catch(()=>undefined)]));
                    if(current())setData(d=>({...d,...Object.fromEntries(cached.filter(([,v])=>v!==undefined))}));
                }else setError(e.message);
                // Force full values after reconnect (including any cached/stale values).
                for(const k of Object.keys(versions))delete versions[k];
                return false;
            }
        });
    },[user?.id,role,token,call]);
    useEffect(()=>()=>coordinator.close(),[coordinator]);
    const refresh=useCallback(keys=>user?coordinator.request(visibleKeys(activeKeys.current,Array.isArray(keys)?keys:undefined)):Promise.resolve(false),[coordinator,user?.id,role]);
    useEffect(()=>{
        if(!user)return;
        let current=true;
        void refresh().finally(()=>{if(current)setLoadedScope(scopeId);});
        return()=>{current=false;};
    },[scopeId,refresh]);
    const screenLoading=loadedScope!==scopeId;
    const sync = useCallback(async () => {
        if (!user || role !== 'WAITER' || syncing.current)
            return;
        syncing.current = true;
        let changed=false;
        try {
            const rows = await queueGet(user.id);
            for (const row of rows) {
                if (liveSession.current?.user.id !== user.id)
                    break;
                if (row.state === 'conflict')
                    continue;
                try {
                    await call('/orders', 'POST', row.payload);
                    await queueDelete(row.key);changed=true;
                    tell('Queued order accepted by kitchen');
                }
                catch (e) {
                    if (e.network || e.status >= 500 || e.status === 429 || e.status === 401)
                        break;
                    await queuePut({
                        ...row,
                        state: 'conflict',
                        error: e.message
                    });changed=true;
                }
            }
            const next=await queueGet(user.id);if(liveSession.current?.user.id===user.id)setQueue(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
        }
        catch (e) {
            setError('Local queue: ' + e.message);
        }
        finally {
            syncing.current = false;
            if(changed)await refresh(actionKeys('/orders',role));
        }
    }, [user?.id, role, call, refresh]);
    function beep() {
        try {
            const a = audio.current;
            if (!a || a.state !== 'running')
                return;
            const o = a.createOscillator(), g = a.createGain();
            o.connect(g);
            g.connect(a.destination);
            o.frequency.value = 740;
            g.gain.value = .12;
            o.start();
            o.stop(a.currentTime + .22);
        }
        catch { }
    }
    useEffect(() => {
        if (!user)
            return;
        setPage(p=>p||nav[0]);
        const socket = io(socketUrl, { auth: { token }, reconnection: true });
        socket.on('connect', () => {
            void refresh();
            void sync();
        });
        socket.on('disconnect', () => setOnline(false));
        socket.on('SESSION_REVOKED', () => { void renewSession(); });
        socket.on('connect_error', () => setOnline(false));
        socket.onAny((event,payload) => {
            if(event==='NOTIFICATION'){tell(payload.event==='PAYMENT_RECEIVED'?`Payment received: ₹${(payload.data.net/100).toFixed(2)} · ${payload.data.method} · ${payload.data.waiter}`:label(payload.event));beep();}
            if (event === 'ORDER_PLACED' && role === 'KITCHEN') {
                tell('New kitchen order');
                beep();
            }
            const keys=eventKeys(event,role);if(keys.length)void refresh(keys);
        });
        const reconnect = () => {
            void refresh();
            void sync();
        };
        let lastFull=Date.now();
        const timer=setInterval(()=>{if(!socket.connected||Date.now()-lastFull>=60000){lastFull=Date.now();void refresh();}void sync();},15000);
        window.addEventListener('online', reconnect);
        window.addEventListener('offline', () => setOnline(false));
        return () => {
            socket.disconnect();
            clearInterval(timer);
            window.removeEventListener('online', reconnect);
        };
    }, [user?.id, token]);
    async function action(p, b, m = 'POST') {
        if(actionLock.current)return null;
        actionLock.current=true;
        setBusy(true);
        setError('');
        try {
            const v = await call(p, m, b);
            await refresh(actionKeys(p,role));
            return v;
        }
        catch (e) {
            setError(e.message);
            if(e.status===409)await refresh(actionKeys(p,role));
            if(e.network||e.status>=500)setOnline(false);
            return null;
        }
        finally {
            actionLock.current=false;
            setBusy(false);
        }
    }
    const renewing=useRef(false);
    async function renewSession(){
      if(renewing.current||!liveSession.current)return;renewing.current=true;const prior=liveSession.current;
      try{if(!prior.refreshToken){signout(true);return;}let next;
        try{next=await api('/session/renew',null,'POST',{refreshToken:prior.refreshToken});}
        catch(e){if(e.status!==401)throw e;const current=initial();if(!current){signout(true);return;}if(current?.user?.id===prior.user.id&&current?.refreshToken&&current.refreshToken!==prior.refreshToken){next=current;}else{if(['ADMIN','CASHIER'].includes(prior.user.role)){signout(true);return;}next=await api('/login',null,'POST',{username:prior.user.username,role:prior.user.role,deviceToken:localStorage.getItem('sensation-device:'+prior.user.username)});}}
        if(liveSession.current===prior){persist(next);setSession(next);}
      }catch(e){if([401,428,403].includes(e.status))signout(true);else setOnline(false);}finally{renewing.current=false;}
    }
    useEffect(()=>{if(!user||!session?.refreshToken)return;const check=()=>{try{const exp=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).exp;if(exp*1000-Date.now()<120000)void renewSession();}catch{void renewSession();}};check();const t=setInterval(check,30000);return()=>clearInterval(t);},[token]);
    async function signout(forced=false) {
        if(forced!==true&&!confirm(queue.length?'Sign out? Pending orders will remain saved on this device.':'Sign out? Your account will remain saved.'))return;
        if(forced!==true)try{await call('/session/logout','POST',{});}catch(e){setError('Cannot confirm server sign out. Reconnect and retry.');return;}

        if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
        liveSession.current = null;
        clearSession();setPage('');setSelectedBooking(null);setLoadedScope('');
        setSession(null);
        setData({});
        setError('');
        setOnline(false);
    }
    useEffect(()=>{const onStorage=e=>{if(e.key==='sensation-session-v16'&&role!=='ADMIN'){const next=initial();if(!next&&liveSession.current)signout(true);else if(next?.user?.id===user?.id&&next.token!==token)setSession(next);}};window.addEventListener('storage',onStorage);return()=>window.removeEventListener('storage',onStorage);},[role,user?.id,token]);
    if (!session)
        return <Login onLogin={s => {
                persist(s);
                setSession(s);
            }}/>;
    const props = {
        data,
        token,
        user,
        role,
        online,
        busy:busy||screenLoading,
        action,
        call,
        refresh,
        tell,
        setError,
        queue,
        setQueue,
        sync,selectedBooking,setSelectedBooking,openBooking:b=>{setSelectedBooking(b);setPage('Floor');},lang:user.language||'en'
    };
    if(role==='KITCHEN')return <div className="kds-shell"><header className="kds-header"><strong>SENSATION</strong><span className={online?'connection good':'connection bad'}>{online?'● LIVE':'● OFFLINE / STALE'}</span><button className="quiet" title="Enable sound" onClick={()=>{audio.current??=new (window.AudioContext||window.webkitAudioContext)();audio.current.resume();}}>♪</button><button className="quiet" title="Full screen" onClick={()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()}>⛶</button><button className="quiet" title="Sign out" onClick={()=>signout()}>↪</button></header>{error&&<div className="error">{error}</div>}{screenLoading?<p role="status">Loading kitchen…</p>:<Kitchen {...props}/>}</div>;
    return <div className="shell">
    <aside className="workspace-sidebar" aria-label="Workspace navigation">
        <div className="brand">
            <span className="logo" aria-hidden="true">S</span>
            <div>Sensation<small>FAMILY RESTAURANT</small></div>
        </div>
        <nav className="workspace-nav" aria-label="Restaurant pages" tabIndex={0}>
            {nav.filter(n=>n!=='Notifications').map(n=><button type="button" key={n} className={page===n?'selected':''} aria-current={page===n?'page':undefined} onClick={()=>navigate(n)}>
                {navLabel(n)}{n==='Offline queue'&&queue.length?' ('+queue.length+')':''}
            </button>)}
        </nav>
        <div className="profile">
            <div className="account-identity">
                <strong title={user.name}>{user.name}</strong>
                <small>{role}</small>
            </div>
            <div className="account-controls">
                {nav.includes('Notifications')&&<button type="button" className={'account-notifications '+(page==='Notifications'?'selected':'')} aria-current={page==='Notifications'?'page':undefined} onClick={()=>navigate('Notifications')}>
                    <span>{navLabel('Notifications')}</span>{page==='Notifications'&&unread>0&&<span className="notification-count" aria-label={unread+' unread'}>{unread>99?'99+':unread}</span>}
                </button>}
                {['ADMIN','CASHIER'].includes(role)&&<PasswordChange action={action} busy={busy||!online} error={error}/>}
                <button type="button" className="account-signout" onClick={()=>signout()}>{user.language==='kn'?'ಲಾಗ್ ಔಟ್':'Sign out'}</button>
            </div>
        </div>
    </aside>
    <main>
    <header>
    <div>
    <div className="eyebrow">RESTAURANT OPERATIONS</div>
    <h1>
    {user.language==='kn'?({'Floor':'ಟೇಬಲ್‌ಗಳು','My orders':'ನನ್ನ ಆರ್ಡರ್‌ಗಳು','My bills':'ನನ್ನ ಬಿಲ್‌ಗಳು','Notifications':'ಸೂಚನೆಗಳು','Offline queue':'ಆಫ್‌ಲೈನ್ ಆರ್ಡರ್‌ಗಳು'}[page]||page):page}
    </h1>
    </div>
    <div className="tools">
    <span className={'connection ' + (online ? 'good' : 'bad')}>
    {online ? '● Connected' : '● Offline / stale'}
    </span>
    <button className="quiet" onClick={() => {
            try {
                audio.current ??= new (window.AudioContext || window.webkitAudioContext)();
                audio.current.resume();
                tell('Sound enabled');
            }
            catch {
                tell('Sound not supported');
            }
        }}>Enable sound</button>
    {role === 'KITCHEN' && <button className="quiet" onClick={() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()}>Full screen</button>}
    <button className="quiet" onClick={()=>refresh()}>↻</button>
    </div>
    </header>
        
        {notice && <div className="toast" role="status">
        {notice}
        <button onClick={() => setNotice('')}>×</button>
        </div>}
        {error && <div className="error" role="alert">
        {error}
        <button onClick={() => setError('')}>×</button>
        </div>}{!online && <div className="warning">Cached information may be outdated. Only waiter orders can be queued; other changes require a connection.</div>}
    {screenLoading?<p role="status">Loading {page||nav[0]}…</p>:<>
    {role === 'WAITER' && page === 'Floor' && <WaiterFloor {...props}/>}
    {role === 'WAITER' && page === 'My orders' && <Orders {...props}/>}
        {page === 'Notifications' && <section>
            {(data.notifications || []).map(n => <article key={id(n)} className="card row">
            <div>
            <b>
            {label(n.event)}
            </b>
            <p>{n.event==='PAYMENT_RECEIVED'?`₹${(n.data.net/100).toFixed(2)} · ${n.data.method} · ${n.data.waiter} · ${(n.data.codes||[]).join(', ')}`:n.data?.name||n.data?.orderId||n.data?.date||''} · {date(n.createdAt)} {n.event==='BUSINESS_DAY_CLOSED'?` · Net sales ₹${(n.data.net/100).toFixed(2)}`:''}
            </p>
            </div>
            {!n.read && <button disabled={!online || busy} onClick={() => action(`/notifications/${id(n)}/read`, {})}>Mark read</button>}
            </article>)}
        </section>}
    {page === 'Offline queue' && <Queue {...props}/>}
    {page === 'Kitchen board' && <Kitchen {...props}/>}
    
    {page === 'Earnings' && role==='ADMIN' && <Earnings {...props}/>}
    {page === 'My bills' && role==='WAITER' && <MyBills {...props}/>}
    {page === 'Expenses' && <Expenses {...props}/>}
    {page === 'Menu management' && <MenuAdmin {...props}/>}
    {page === 'Crew' && <Crew {...props}/>}
    {page === 'Approvals' && <Approvals {...props}/>}
    {page === 'Order history' && <Orders {...props}/>}
    {page === 'Reports' && <Reports {...props} token={token}/>}
    {role === 'ADMIN' && page === 'Data archival' && <Archive {...props} token={token}/>}
    {page === 'Dashboard' && <Dashboard {...props}/>}
    {role === 'ADMIN' && page === 'Floor' && <Floor {...props}/>}
    </>}
    </main>
    </div>;
}

function PasswordChange({action,busy,error}){
    const dialog=useRef(null),form=useRef(null),[failed,setFailed]=useState(false);
    const close=()=>dialog.current?.close();
    return <>
        <button type="button" className="account-password" onClick={()=>{setFailed(false);dialog.current.showModal();}}>
            <span className="desktop-password-label">Change password</span><span className="mobile-password-label">Password</span>
        </button>
        <dialog ref={dialog} className="password-dialog" aria-labelledby="password-title" onClose={()=>{form.current?.reset();setFailed(false);}} >
            <form ref={form} className="form" onSubmit={async e=>{
                e.preventDefault();if(busy)return;
                setFailed(false);
                const f=new FormData(e.currentTarget);
                const result=await action('/me/password',{currentPassword:f.get('current'),password:f.get('next')});
                if(result)close();else setFailed(true);
            }}>
                <h2 id="password-title">Change password</h2>
                <label>Current password<input name="current" type="password" required autoComplete="current-password" autoFocus/></label>
                <label>New password<input name="next" type="password" minLength={12} required autoComplete="new-password"/></label>
                <small>Use at least 12 characters.</small>
                {failed&&<p className="error" role="alert">{error||'Password could not be changed. Please try again.'}</p>}
                <div className="actions"><button type="button" className="quiet" onClick={close}>Cancel</button><button disabled={busy}>Save password</button></div>
            </form>
        </dialog>
    </>;
}
