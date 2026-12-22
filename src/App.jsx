import React, { useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { api, socketUrl, cacheGet, cachePut, queueGet, queuePut, queueDelete } from './api.js';
import {Earnings,PaymentSettings,MyBills} from './pages/admin/Payments.jsx';
import { Login } from './pages/auth/Login.jsx';
import { Floor } from './components/Floor.jsx';
import { WaiterFloor } from './pages/waiter/WaiterFloor.jsx';
import { Queue } from './pages/waiter/Queue.jsx';
import { Kitchen } from './pages/kitchen/Kitchen.jsx';
import { Orders } from './components/Orders.jsx';
import { Availability } from './pages/kitchen/Availability.jsx';
import { MenuAdmin } from './pages/admin/MenuAdmin.jsx';
import { Inventory } from './pages/admin/Inventory.jsx';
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
    const syncing = useRef(false), refreshing = useRef(false), rerun = useRef(false), audio = useRef(null), liveSession = useRef(session), refreshDone = useRef(null), actionLock = useRef(false);
    liveSession.current = session;
    const user = session?.user, token = session?.token, role = user?.role;
    const nav = {
        CASHIER: ['Approvals','Crew','Menu management','Dish availability','Order history','Expenses','Inventory','Notifications'],
        WAITER: ['Floor', 'My orders', 'My bills', 'Notifications', 'Offline queue'],
        KITCHEN: ['Kitchen board'],
        ADMIN: ['Dashboard', 'Earnings', 'Payment settings', 'Expenses', 'Dish availability', 'Menu management', 'Inventory', 'Crew', 'Approvals', 'Order history', 'Reports', 'Data archival', 'Floor','Notifications']
    }[role] || [];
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
    const refresh = useCallback(async (fresh = false) => {
        if (!user)
            return;
        if (refreshing.current) {
            if(fresh === true){await refreshDone.current;return refresh(true);}
            rerun.current = true;
            return;
        }
        refreshing.current = true;
        let finish; refreshDone.current = new Promise(resolve => { finish = resolve; });
        const paths = role==='KITCHEN'?{kitchen:'/kitchen/display',me:'/me'}:{
            floor: '/floor',
            me:'/me',
            menu: '/menu',
            orders: '/orders',
            notifications: '/notifications',
            ...(['ADMIN','CASHIER'].includes(role) ? {
                users: '/users',
                categories: '/categories',
                dishes: '/dishes',
                ingredients: '/ingredients',
                requests: '/requests',
                expenses:'/expenses', ...(role==='ADMIN'?{summary: '/admin/reports/summary', earnings: '/admin/earnings'}:{})
            } : {}),
            ...(role==='WAITER'?{myBills:'/payments/mine',requests:'/requests'}:{})
        };
        let good=true;
        try {
            for (const [k,p] of Object.entries(paths)){
                const key=`${user.id}:${k}`;
                try{
                    const v=await call(p);
                    if(liveSession.current?.user.id!==user.id||liveSession.current?.token!==token)return;
                    if(k==='me'&&v.language!==liveSession.current.user.language){setSession(s=>{if(!s)return s;const next={...s,user:{...s.user,language:v.language}};persist(next);localStorage.setItem('sensation-language',v.language);return next;});}
                    setData(d=>({...d,[k]:v}));
                    if(!['earnings','myBills','me','expenses','summary'].includes(k))await cachePut(key,v).catch(()=>{});
                }catch(e){
                    good=false;
                    if(e.status===401){void renewSession();break;}
                    if(e.network||e.status>=500){const v=await cacheGet(key).catch(()=>undefined);if(v!==undefined&&liveSession.current?.user.id===user.id&&k!=='me')setData(d=>({...d,[k]:v}));}
                    else {if(e.status===403)setData(d=>({...d,[k]:undefined}));setError(e.message);}
                }
            }
        }finally{
            if(liveSession.current?.user.id===user.id&&liveSession.current?.token===token)setOnline(good);
            refreshing.current=false;
            finish();
            if(rerun.current){rerun.current=false;void refresh();}
        }
    }, [user?.id, role, call]);
    const sync = useCallback(async () => {
        if (!user || role !== 'WAITER' || syncing.current)
            return;
        syncing.current = true;
        try {
            const rows = await queueGet(user.id);
            for (const row of rows) {
                if (liveSession.current?.user.id !== user.id)
                    break;
                if (row.state === 'conflict')
                    continue;
                try {
                    await call('/orders', 'POST', row.payload);
                    await queueDelete(row.key);
                    tell('Queued order accepted by kitchen');
                }
                catch (e) {
                    if (e.network || e.status >= 500 || e.status === 429 || e.status === 401)
                        break;
                    await queuePut({
                        ...row,
                        state: 'conflict',
                        error: e.message
                    });
                }
            }
            setQueue(await queueGet(user.id));
        }
        catch (e) {
            setError('Local queue: ' + e.message);
        }
        finally {
            syncing.current = false;
            void refresh();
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
        void refresh();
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
            void refresh();
        });
        const reconnect = () => {
            void refresh();
            void sync();
        };
        const timer = setInterval(reconnect, 15000);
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
            await refresh(true);
            return v;
        }
        catch (e) {
            setError(e.message);
            if(e.status===409)await refresh(true);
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
        clearSession();setPage('');setSelectedBooking(null);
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
        busy,
        action,
        call,
        refresh,
        tell,
        setError,
        queue,
        setQueue,
        sync,selectedBooking,setSelectedBooking,openBooking:b=>{setSelectedBooking(b);setPage('Floor');},lang:user.language||'en'
    };
    if(role==='KITCHEN')return <div className="kds-shell"><header className="kds-header"><strong>SENSATION</strong><span className={online?'connection good':'connection bad'}>{online?'● LIVE':'● OFFLINE / STALE'}</span><button className="quiet" title="Enable sound" onClick={()=>{audio.current??=new (window.AudioContext||window.webkitAudioContext)();audio.current.resume();}}>♪</button><button className="quiet" title="Full screen" onClick={()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()}>⛶</button><button className="quiet" title="Sign out" onClick={()=>signout()}>↪</button></header>{error&&<div className="error">{error}</div>}<Kitchen {...props}/></div>;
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
                    <span>{navLabel('Notifications')}</span>{unread>0&&<span className="notification-count" aria-label={unread+' unread'}>{unread>99?'99+':unread}</span>}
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
    <button className="quiet" onClick={refresh}>↻</button>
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
    {page === 'Dish availability' && <Availability {...props}/>}
    
    {page === 'Earnings' && role==='ADMIN' && <Earnings {...props}/>}
    {page === 'Payment settings' && role==='ADMIN' && <PaymentSettings {...props}/>}
    {page === 'My bills' && role==='WAITER' && <MyBills {...props}/>}
    {page === 'Expenses' && <Expenses {...props}/>}
    {page === 'Menu management' && <MenuAdmin {...props}/>}
    {page === 'Inventory' && <Inventory {...props}/>}
    {page === 'Crew' && <Crew {...props}/>}
    {page === 'Approvals' && <Approvals {...props}/>}
    {page === 'Order history' && <Orders {...props}/>}
    {page === 'Reports' && <Reports {...props} token={token}/>}
    {role === 'ADMIN' && page === 'Data archival' && <Archive {...props} token={token}/>}
    {page === 'Dashboard' && <Dashboard {...props}/>}
    {role === 'ADMIN' && page === 'Floor' && <Floor {...props}/>}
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
