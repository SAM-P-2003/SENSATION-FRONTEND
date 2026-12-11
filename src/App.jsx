import React, { useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { api, socketUrl, cacheGet, cachePut, queueGet, queuePut, queueDelete } from './api.js';
import {BusinessDay} from './pages/admin/BusinessDay.jsx';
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
import { initial } from './utils/session.js';
export function App() {
    const [session, setSession] = useState(initial), [page, setPage] = useState(''), [data, setData] = useState({}), [online, setOnline] = useState(false), [notice, setNotice] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [queue, setQueue] = useState([]);
    const syncing = useRef(false), refreshing = useRef(false), rerun = useRef(false), audio = useRef(null), liveSession = useRef(session);
    liveSession.current = session;
    const user = session?.user, token = session?.token, role = user?.role;
    const nav = {
        WAITER: ['Floor', 'My orders', 'My bills', 'Notifications', 'Offline queue'],
        KITCHEN: ['Kitchen board', 'Dish availability', 'Business day', 'Notifications'],
        ADMIN: ['Dashboard', 'Earnings', 'Payment settings', 'Business day', 'Expenses', 'Dish availability', 'Menu management', 'Inventory', 'Crew', 'Approvals', 'Order history', 'Reports', 'Data archival', 'Floor','Notifications']
    }[role] || [];
    const call = useCallback((p, m = 'GET', b) => api(p, token, m, b), [token]);
    const tell = msg => {
        setNotice(msg);
        setTimeout(() => setNotice(n => n === msg ? '' : n), 6500);
    };
    const refresh = useCallback(async () => {
        if (!user)
            return;
        if (refreshing.current) {
            rerun.current = true;
            return;
        }
        refreshing.current = true;
        const paths = {
            floor: '/floor',
            businessDay: '/business-day',
            menu: '/menu',
            orders: '/orders',
            notifications: '/notifications',
            ...(role === 'ADMIN' ? {
                users: '/users',
                categories: '/categories',
                dishes: '/dishes',
                ingredients: '/ingredients',
                requests: '/requests',
                summary: '/admin/reports/summary', earnings: '/admin/earnings'
            } : {}),
            ...(role==='WAITER'?{myBills:'/payments/mine'}:{})
        };
        try {
            for (const [k, p] of Object.entries(paths)) {
                const key = `${user.id}:${k}`;
                try {
                    const v = await call(p);
                    if (liveSession.current?.user.id !== user.id)
                        return;
                    setData(d => ({ ...d, [k]: v }));
                    if(!['earnings','myBills'].includes(k))await cachePut(key, v).catch(() => { });
                    setOnline(true);
                }
                catch (e) {
                    if (e.network || e.status >= 500) {
                        const v = await cacheGet(key).catch(() => undefined);
                        if (v !== undefined && liveSession.current?.user.id === user.id)
                            setData(d => ({ ...d, [k]: v }));
                        setOnline(false);
                    }
                    else if (e.status === 401) {
                        setOnline(false);
                        setError('Session expired. Sign out and sign in again to resume queued orders.');
                    }
                    else
                        setError(e.message);
                }
            }
        }
        finally {
            refreshing.current = false;
            if (rerun.current) {
                rerun.current = false;
                void refresh();
            }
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
        setPage(nav[0]);
        setData({});
        setQueue([]);
        void refresh();
        const socket = io(socketUrl, { auth: { token }, reconnection: true });
        socket.on('connect', () => {
            setOnline(true);
            void refresh();
            void sync();
        });
        socket.on('disconnect', () => setOnline(false));
        socket.on('SESSION_REVOKED', () => {
            signout();
        });
        socket.on('connect_error', () => setOnline(false));
        socket.onAny((event,payload) => {
            if(event==='NOTIFICATION' && payload?.event!=='ORDER_READY'){tell(payload.event==='PAYMENT_RECEIVED'?`Payment received: ₹${(payload.data.net/100).toFixed(2)} · ${payload.data.method} · ${payload.data.waiter}`:label(payload.event));beep();}
            if (event === 'ORDER_READY' && role === 'WAITER') {
                tell('Your order is ready for collection!');
                beep();
                navigator.vibrate?.(200);
            }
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
        setBusy(true);
        setError('');
        try {
            const v = await call(p, m, b);
            await refresh();
            return v;
        }
        catch (e) {
            setError(e.message);
            return null;
        }
        finally {
            setBusy(false);
        }
    }
    function signout() {
        if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
        liveSession.current = null;
        sessionStorage.removeItem('sensation-session-v15');
        setSession(null);
        setData({});
        setError('');
        setOnline(false);
    }
    if (!session)
        return <Login onLogin={s => {
                sessionStorage.setItem('sensation-session-v15', JSON.stringify(s));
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
        sync
    };
    return <div className={'shell ' + (role === 'KITCHEN' ? 'kitchen' : '')}>
    <aside>
    <div className="brand">
    <span className="logo">S</span>
    <div>Sensation<small>FAMILY RESTAURANT</small>
    </div>
    </div>
    <nav>
        {nav.map(n => <button key={n} className={page === n ? 'selected' : ''} onClick={() => setPage(n)}>
        {n}
        {n === 'Notifications' && data.notifications?.some(x => !x.read) ? ' •' : ''}
        {n === 'Offline queue' && queue.length ? ` (${queue.length})` : ''}
        </button>)}
    </nav>
    <div className="profile">
    {user.name}
    <small>
    {role}
    </small>
    <button onClick={signout}>Sign out</button>
    </div>
    </aside>
    <main>
    <header>
    <div>
    <div className="eyebrow">RESTAURANT OPERATIONS</div>
    <h1>
    {page}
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
        {data.businessDay && <div className="card business-status">Kitchen: <b>{label(data.businessDay.state)}</b> · {data.businessDay.date}</div>}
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
    {page === 'Business day' && <BusinessDay {...props}/>}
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
