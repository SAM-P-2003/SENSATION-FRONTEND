import React, {
    useState,
    useEffect,
    useRef,
    useCallback
} from 'react';

import { io } from 'socket.io-client';

import {
    api,
    socketUrl,
    cacheGet,
    cachePut,
    queueGet,
    queuePut,
    queueDelete
} from './api.js';

import {
    Earnings,
    PaymentSettings,
    MyBills
} from './pages/admin/Payments.jsx';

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

import {
    date,
    id,
    short,
    label
} from './utils/format.js';

import {
    initial,
    persist,
    clearSession
} from './utils/session.js';


export function App() {

    const [session, setSession] = useState(initial);
    const [page, setPage] = useState('');
    const [selectedBooking, setSelectedBooking] = useState(null);
    const [data, setData] = useState({});
    const [online, setOnline] = useState(false);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [queue, setQueue] = useState([]);

    const syncing = useRef(false);
    const refreshing = useRef(false);
    const rerun = useRef(false);
    const audio = useRef(null);
    const liveSession = useRef(session);
    const refreshDone = useRef(null);
    const actionLock = useRef(false);

    liveSession.current = session;

    const user = session?.user;
    const token = session?.token;
    const role = user?.role;


    // ROLE-BASED NAVIGATION

    const nav = {
        WAITER: [
            'Floor',
            'My orders',
            'My bills',
            'Notifications',
            'Offline queue'
        ],

        KITCHEN: [
            'Kitchen board'
        ],

        ADMIN: [
            'Dashboard',
            'Earnings',
            'Payment settings',
            'Expenses',
            'Dish availability',
            'Menu management',
            'Inventory',
            'Crew',
            'Approvals',
            'Order history',
            'Reports',
            'Data archival',
            'Floor',
            'Notifications'
        ]

    }[role] || [];


    const call = useCallback(
        (p, m = 'GET', b) =>
            api(p, token, m, b),
        [token]
    );


    // TEMPORARY NOTIFICATION

    const tell = msg => {
        setNotice(msg);

        setTimeout(
            () => setNotice(
                n => n === msg ? '' : n
            ),
            6500
        );
    };


    // SERVER STATE SYNCHRONIZATION

    const refresh = useCallback(async (fresh = false) => {

        if (!user) {
            return;
        }

        // Wait for an existing refresh before
        // forcing another authoritative refresh.

        if (refreshing.current) {

            if (fresh === true) {
                await refreshDone.current;
                return refresh(true);
            }

            rerun.current = true;
            return;
        }

        refreshing.current = true;

        let finish;

        refreshDone.current = new Promise(
            resolve => {
                finish = resolve;
            }
        );


        // Kitchen receives read-only production data.

        const paths = role === 'KITCHEN'

            ? {
                kitchen: '/kitchen/display',
                me: '/me'
            }

            : {
                floor: '/floor',
                me: '/me',
                menu: '/menu',
                orders: '/orders',
                notifications: '/notifications',

                ...(role === 'ADMIN' ? {
                    users: '/users',
                    categories: '/categories',
                    dishes: '/dishes',
                    ingredients: '/ingredients',
                    requests: '/requests',
                    summary: '/admin/reports/summary',
                    earnings: '/admin/earnings'
                } : {}),

                ...(role === 'WAITER' ? {
                    myBills: '/payments/mine',
                    requests: '/requests'
                } : {})
            };

        let good = true;

        try {

            for (
                const [k, p] of Object.entries(paths)
            ) {

                const key = `${user.id}:${k}`;

                try {

                    const v = await call(p);

                    // Ignore responses belonging to
                    // expired or replaced sessions.

                    if (
                        liveSession.current?.user.id
                            !== user.id ||

                        liveSession.current?.token
                            !== token
                    ) {
                        return;
                    }


                    // Synchronize employee language.

                    if (
                        k === 'me' &&

                        v.language !==
                            liveSession.current.user.language
                    ) {

                        setSession(s => {

                            if (!s) {
                                return s;
                            }

                            const next = {
                                ...s,

                                user: {
                                    ...s.user,
                                    language: v.language
                                }
                            };

                            persist(next);

                            localStorage.setItem(
                                'sensation-language',
                                v.language
                            );

                            return next;
                        });
                    }


                    setData(d => ({
                        ...d,
                        [k]: v
                    }));


                    // Avoid caching sensitive
                    // financial and session data.

                    if (
                        ![
                            'earnings',
                            'myBills',
                            'me'
                        ].includes(k)
                    ) {

                        await cachePut(key, v)
                            .catch(() => {});
                    }

                } catch (e) {

                    good = false;

                    if (e.status === 401) {
                        void renewSession();
                        break;
                    }

                    if (
                        e.network ||
                        e.status >= 500
                    ) {

                        const v = await cacheGet(key)
                            .catch(() => undefined);

                        if (
                            v !== undefined &&

                            liveSession.current?.user.id
                                === user.id &&

                            k !== 'me'
                        ) {

                            setData(d => ({
                                ...d,
                                [k]: v
                            }));
                        }

                    } else {
                        setError(e.message);
                    }
                }
            }

        } finally {

            if (
                liveSession.current?.user.id
                    === user.id &&

                liveSession.current?.token
                    === token
            ) {
                setOnline(good);
            }

            refreshing.current = false;

            finish();

            if (rerun.current) {
                rerun.current = false;
                void refresh();
            }
        }

    }, [user?.id, role, call]);


    // OFFLINE ORDER QUEUE SYNCHRONIZATION

    const sync = useCallback(async () => {

        if (
            !user ||
            role !== 'WAITER' ||
            syncing.current
        ) {
            return;
        }

        syncing.current = true;

        try {

            const rows = await queueGet(user.id);

            for (const row of rows) {

                if (
                    liveSession.current?.user.id
                        !== user.id
                ) {
                    break;
                }

                if (row.state === 'conflict') {
                    continue;
                }

                try {

                    await call(
                        '/orders',
                        'POST',
                        row.payload
                    );

                    await queueDelete(row.key);

                    tell(
                        'Queued order accepted by kitchen'
                    );

                } catch (e) {

                    if (
                        e.network ||
                        e.status >= 500 ||
                        e.status === 429 ||
                        e.status === 401
                    ) {
                        break;
                    }

                    await queuePut({
                        ...row,
                        state: 'conflict',
                        error: e.message
                    });
                }
            }

            setQueue(
                await queueGet(user.id)
            );

        } catch (e) {

            setError(
                'Local queue: ' + e.message
            );

        } finally {

            syncing.current = false;

            void refresh();
        }

    }, [user?.id, role, call, refresh]);


    // NOTIFICATION SOUND

    function beep() {

        try {

            const a = audio.current;

            if (
                !a ||
                a.state !== 'running'
            ) {
                return;
            }

            const o = a.createOscillator();
            const g = a.createGain();

            o.connect(g);
            g.connect(a.destination);

            o.frequency.value = 740;
            g.gain.value = 0.12;

            o.start();

            o.stop(
                a.currentTime + 0.22
            );

        } catch {}
    }


    // SOCKET.IO CONNECTION AND LIVE UPDATES

    useEffect(() => {

        if (!user) {
            return;
        }

        setPage(p => p || nav[0]);

        void refresh();

        const socket = io(
            socketUrl,
            {
                auth: { token },
                reconnection: true
            }
        );

        socket.on('connect', () => {
            void refresh();
            void sync();
        });

        socket.on('disconnect', () => {
            setOnline(false);
        });

        socket.on('SESSION_REVOKED', () => {
            void renewSession();
        });

        socket.on('connect_error', () => {
            setOnline(false);
        });


        socket.onAny((event, payload) => {

            if (event === 'NOTIFICATION') {

                tell(

                    payload.event === 'PAYMENT_RECEIVED'

                        ? `Payment received: ₹${(
                            payload.data.net / 100
                        ).toFixed(2)} · ${
                            payload.data.method
                        } · ${
                            payload.data.waiter
                        }`

                        : label(payload.event)
                );

                beep();
            }

            if (
                event === 'ORDER_PLACED' &&
                role === 'KITCHEN'
            ) {
                tell('New kitchen order');
                beep();
            }

            void refresh();
        });


        const reconnect = () => {
            void refresh();
            void sync();
        };

        const timer = setInterval(
            reconnect,
            15000
        );

        window.addEventListener(
            'online',
            reconnect
        );

        window.addEventListener(
            'offline',
            () => setOnline(false)
        );

        return () => {

            socket.disconnect();

            clearInterval(timer);

            window.removeEventListener(
                'online',
                reconnect
            );
        };

    }, [user?.id, token]);


    // CENTRALIZED MUTATION HANDLER
    //
    // Prevent repeated button presses and wait
    // for fresh server data before releasing
    // the application action lock.

    async function action(p, b, m = 'POST') {

        if (actionLock.current) {
            return null;
        }

        actionLock.current = true;

        setBusy(true);

        setError('');

        try {

            const v = await call(p, m, b);

            // Essential fix:
            // Never unlock the action while
            // displaying an earlier order state.

            await refresh(true);

            return v;

        } catch (e) {

            setError(e.message);

            // Conflict means the current screen
            // may contain outdated information.

            if (e.status === 409) {
                await refresh(true);
            }

            if (
                e.network ||
                e.status >= 500
            ) {
                setOnline(false);
            }

            return null;

        } finally {

            actionLock.current = false;

            setBusy(false);
        }
    }


    // PERSISTENT SESSION RENEWAL

    const renewing = useRef(false);

    async function renewSession() {

        if (
            renewing.current ||
            !liveSession.current
        ) {
            return;
        }

        renewing.current = true;

        const prior = liveSession.current;

        try {

            if (!prior.refreshToken) {
                signout(true);
                return;
            }

            let next;

            try {

                next = await api(
                    '/session/renew',
                    null,
                    'POST',
                    {
                        refreshToken:
                            prior.refreshToken
                    }
                );

            } catch (e) {

                if (e.status !== 401) {
                    throw e;
                }

                const current = initial();

                if (!current) {
                    signout(true);
                    return;
                }

                if (
                    current?.user?.id
                        === prior.user.id &&

                    current?.refreshToken &&

                    current.refreshToken
                        !== prior.refreshToken
                ) {

                    next = current;

                } else {

                    next = await api(
                        '/login',
                        null,
                        'POST',
                        {
                            username:
                                prior.user.username,

                            role:
                                prior.user.role,

                            deviceToken:
                                localStorage.getItem(
                                    'sensation-device:' +
                                    prior.user.username
                                )
                        }
                    );
                }
            }

            if (liveSession.current === prior) {
                persist(next);
                setSession(next);
            }

        } catch (e) {

            if (
                [401, 428, 403].includes(e.status)
            ) {

                signout(true);

            } else {

                setOnline(false);
            }

        } finally {

            renewing.current = false;
        }
    }


    // PROACTIVE TOKEN RENEWAL

    useEffect(() => {

        if (
            !user ||
            role === 'ADMIN'
        ) {
            return;
        }

        const check = () => {

            try {

                const exp = JSON.parse(

                    atob(
                        token.split('.')[1]
                            .replace(/-/g, '+')
                            .replace(/_/g, '/')
                    )

                ).exp;

                if (
                    exp * 1000 - Date.now()
                        < 120000
                ) {
                    void renewSession();
                }

            } catch {
                void renewSession();
            }
        };

        check();

        const t = setInterval(
            check,
            30000
        );

        return () => clearInterval(t);

    }, [token]);


    // LOGOUT WITH CONFIRMATION

    async function signout(forced = false) {

        if (
            forced !== true &&

            !confirm(

                queue.length

                    ? 'Sign out? Pending orders will remain saved on this device.'

                    : 'Sign out? Your account will remain saved.'
            )
        ) {
            return;
        }

        if (forced !== true) {

            try {

                await call(
                    '/session/logout',
                    'POST',
                    {}
                );

            } catch (e) {

                setError(
                    'Cannot confirm server sign out. Reconnect and retry.'
                );

                return;
            }
        }

        if (document.fullscreenElement) {

            document.exitFullscreen?.()
                .catch(() => {});
        }

        liveSession.current = null;

        clearSession();

        setPage('');

        setSelectedBooking(null);

        setSession(null);

        setData({});

        setError('');

        setOnline(false);
    }


    // MULTI-TAB SESSION SYNCHRONIZATION

    useEffect(() => {

        const onStorage = e => {

            if (
                e.key === 'sensation-session-v16' &&
                role !== 'ADMIN'
            ) {

                const next = initial();

                if (
                    !next &&
                    liveSession.current
                ) {

                    signout(true);

                } else if (

                    next?.user?.id === user?.id &&

                    next.token !== token

                ) {

                    setSession(next);
                }
            }
        };

        window.addEventListener(
            'storage',
            onStorage
        );

        return () => {

            window.removeEventListener(
                'storage',
                onStorage
            );
        };

    }, [role, user?.id, token]);


    // LOGIN SCREEN

    if (!session) {

        return (

            <Login
                onLogin={s => {

                    persist(s);

                    setSession(s);
                }}
            />
        );
    }


    // SHARED COMPONENT PROPERTIES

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
        sync,
        selectedBooking,
        setSelectedBooking,

        openBooking: b => {

            setSelectedBooking(b);

            setPage('Floor');
        },

        lang: user.language || 'en'
    };
        // DEDICATED KITCHEN DISPLAY

    if (role === 'KITCHEN') {
        return (
            <div className="kds-shell">

                <header className="kds-header">

                    <strong>SENSATION</strong>

                    <span
                        className={
                            online
                                ? 'connection good'
                                : 'connection bad'
                        }
                    >
                        {
                            online
                                ? '● LIVE'
                                : '● OFFLINE / STALE'
                        }
                    </span>

                    <button
                        className="quiet"
                        title="Enable sound"
                        onClick={() => {

                            audio.current ??=
                                new (
                                    window.AudioContext ||
                                    window.webkitAudioContext
                                )();

                            audio.current.resume();
                        }}
                    >
                        ♪
                    </button>

                    <button
                        className="quiet"
                        title="Full screen"
                        onClick={() =>

                            document.fullscreenElement

                                ? document.exitFullscreen()

                                : document.documentElement
                                    .requestFullscreen?.()
                        }
                    >
                        ⛶
                    </button>

                    <button
                        className="quiet"
                        title="Sign out"
                        onClick={() => signout()}
                    >
                        ↪
                    </button>

                </header>

                {
                    error &&
                    <div className="error">
                        {error}
                    </div>
                }

                <Kitchen {...props} />

            </div>
        );
    }


    // ADMIN AND WAITER APPLICATION SHELL

    return (

        <div
            className={
                'shell ' +
                (
                    role === 'KITCHEN'
                        ? 'kitchen'
                        : ''
                )
            }
        >

            {/* SIDEBAR */}

            <aside>

                <div className="brand">

                    <span className="logo">
                        S
                    </span>

                    <div>

                        Sensation

                        <small>
                            FAMILY RESTAURANT
                        </small>

                    </div>

                </div>


                {/* ROLE-BASED NAVIGATION */}

                <nav>

                    {
                        nav.map(n => (

                            <button
                                key={n}

                                className={
                                    page === n
                                        ? 'selected'
                                        : ''
                                }

                                onClick={() => {

                                    setPage(n);

                                    if (n === 'Floor') {
                                        setSelectedBooking(null);
                                    }
                                }}
                            >

                                {
                                    user.language === 'kn'

                                        ? ({
                                            'Floor':
                                                'ಟೇಬಲ್‌ಗಳು',

                                            'My orders':
                                                'ನನ್ನ ಆರ್ಡರ್‌ಗಳು',

                                            'My bills':
                                                'ನನ್ನ ಬಿಲ್‌ಗಳು',

                                            'Notifications':
                                                'ಸೂಚನೆಗಳು',

                                            'Offline queue':
                                                'ಆಫ್‌ಲೈನ್ ಆರ್ಡರ್‌ಗಳು'

                                        }[n] || n)

                                        : n
                                }

                                {
                                    n === 'Notifications' &&

                                    data.notifications?.some(
                                        x => !x.read
                                    )

                                        ? ' •'

                                        : ''
                                }

                                {
                                    n === 'Offline queue' &&

                                    queue.length

                                        ? ` (${queue.length})`

                                        : ''
                                }

                            </button>
                        ))
                    }

                </nav>


                {/* EMPLOYEE PROFILE */}

                <div className="profile">

                    {user.name}

                    <small>
                        {role}
                    </small>

                    <button
                        onClick={() => signout()}
                    >

                        {
                            user.language === 'kn'

                                ? 'ಲಾಗ್ ಔಟ್'

                                : 'Sign out'
                        }

                    </button>

                </div>

            </aside>


            {/* MAIN WORKSPACE */}

            <main>

                <header>

                    <div>

                        <div className="eyebrow">

                            RESTAURANT OPERATIONS

                        </div>

                        <h1>

                            {
                                user.language === 'kn'

                                    ? ({
                                        'Floor':
                                            'ಟೇಬಲ್‌ಗಳು',

                                        'My orders':
                                            'ನನ್ನ ಆರ್ಡರ್‌ಗಳು',

                                        'My bills':
                                            'ನನ್ನ ಬಿಲ್‌ಗಳು',

                                        'Notifications':
                                            'ಸೂಚನೆಗಳು',

                                        'Offline queue':
                                            'ಆಫ್‌ಲೈನ್ ಆರ್ಡರ್‌ಗಳು'

                                    }[page] || page)

                                    : page
                            }

                        </h1>

                    </div>


                    {/* HEADER TOOLS */}

                    <div className="tools">

                        <span
                            className={
                                'connection ' +
                                (
                                    online
                                        ? 'good'
                                        : 'bad'
                                )
                            }
                        >

                            {
                                online

                                    ? '● Connected'

                                    : '● Offline / stale'
                            }

                        </span>


                        {/* ENABLE NOTIFICATION SOUND */}

                        <button
                            className="quiet"
                            onClick={() => {

                                try {

                                    audio.current ??=
                                        new (
                                            window.AudioContext ||
                                            window.webkitAudioContext
                                        )();

                                    audio.current.resume();

                                    tell('Sound enabled');

                                } catch {

                                    tell('Sound not supported');
                                }
                            }}
                        >

                            Enable sound

                        </button>


                        {/* FULL SCREEN */}

                        {
                            role === 'KITCHEN' &&

                            <button
                                className="quiet"
                                onClick={() =>

                                    document.fullscreenElement

                                        ? document.exitFullscreen()

                                        : document.documentElement
                                            .requestFullscreen?.()
                                }
                            >

                                Full screen

                            </button>
                        }


                        {/* MANUAL REFRESH */}

                        <button
                            className="quiet"
                            onClick={refresh}
                        >

                            ↻

                        </button>

                    </div>

                </header>


                {/* SUCCESS NOTIFICATION */}

                {
                    notice &&

                    <div
                        className="toast"
                        role="status"
                    >

                        {notice}

                        <button
                            onClick={() => setNotice('')}
                        >

                            ×

                        </button>

                    </div>
                }


                {/* ERROR NOTIFICATION */}

                {
                    error &&

                    <div
                        className="error"
                        role="alert"
                    >

                        {error}

                        <button
                            onClick={() => setError('')}
                        >

                            ×

                        </button>

                    </div>
                }


                {/* OFFLINE WARNING */}

                {
                    !online &&

                    <div className="warning">

                        Cached information may be outdated.
                        Only waiter orders can be queued;
                        other changes require a connection.

                    </div>
                }


                {/* WAITER FLOOR */}

                {
                    role === 'WAITER' &&
                    page === 'Floor' &&

                    <WaiterFloor {...props} />
                }


                {/* WAITER ORDER HISTORY */}

                {
                    role === 'WAITER' &&
                    page === 'My orders' &&

                    <Orders {...props} />
                }


                {/* NOTIFICATIONS */}

                {
                    page === 'Notifications' &&

                    <section>

                        {
                            (data.notifications || [])
                                .map(n => (

                                    <article
                                        key={id(n)}
                                        className="card row"
                                    >

                                        <div>

                                            <b>
                                                {label(n.event)}
                                            </b>

                                            <p>

                                                {
                                                    n.event ===
                                                        'PAYMENT_RECEIVED'

                                                        ? `₹${(
                                                            n.data.net / 100
                                                        ).toFixed(2)} · ${
                                                            n.data.method
                                                        } · ${
                                                            n.data.waiter
                                                        } · ${
                                                            (
                                                                n.data.codes ||
                                                                []
                                                            ).join(', ')
                                                        }`

                                                        : n.data?.name ||
                                                            n.data?.orderId ||
                                                            n.data?.date ||
                                                            ''
                                                }

                                                {' · '}

                                                {date(n.createdAt)}

                                                {
                                                    n.event ===
                                                        'BUSINESS_DAY_CLOSED'

                                                        ? ` · Net sales ₹${(
                                                            n.data.net / 100
                                                        ).toFixed(2)}`

                                                        : ''
                                                }

                                            </p>

                                        </div>

                                        {
                                            !n.read &&

                                            <button
                                                disabled={
                                                    !online || busy
                                                }

                                                onClick={() =>

                                                    action(
                                                        `/notifications/${id(n)}/read`,
                                                        {}
                                                    )
                                                }
                                            >

                                                Mark read

                                            </button>
                                        }

                                    </article>
                                ))
                        }

                    </section>
                }


                {/* OFFLINE ORDER QUEUE */}

                {
                    page === 'Offline queue' &&

                    <Queue {...props} />
                }


                {/* KITCHEN BOARD */}

                {
                    page === 'Kitchen board' &&

                    <Kitchen {...props} />
                }


                {/* DISH AVAILABILITY */}

                {
                    page === 'Dish availability' &&

                    <Availability {...props} />
                }


                {/* ADMIN EARNINGS */}

                {
                    page === 'Earnings' &&
                    role === 'ADMIN' &&

                    <Earnings {...props} />
                }


                {/* ADMIN PAYMENT CONFIGURATION */}

                {
                    page === 'Payment settings' &&
                    role === 'ADMIN' &&

                    <PaymentSettings {...props} />
                }


                {/* WAITER PAYMENT HISTORY */}

                {
                    page === 'My bills' &&
                    role === 'WAITER' &&

                    <MyBills {...props} />
                }


                {/* EXPENSE MANAGEMENT */}

                {
                    page === 'Expenses' &&

                    <Expenses {...props} />
                }


                {/* MENU MANAGEMENT */}

                {
                    page === 'Menu management' &&

                    <MenuAdmin {...props} />
                }


                {/* INVENTORY MANAGEMENT */}

                {
                    page === 'Inventory' &&

                    <Inventory {...props} />
                }


                {/* CREW MANAGEMENT */}

                {
                    page === 'Crew' &&

                    <Crew {...props} />
                }


                {/* APPROVAL MANAGEMENT */}

                {
                    page === 'Approvals' &&

                    <Approvals {...props} />
                }


                {/* ADMIN ORDER HISTORY */}

                {
                    page === 'Order history' &&

                    <Orders {...props} />
                }


                {/* REPORTS */}

                {
                    page === 'Reports' &&

                    <Reports
                        {...props}
                        token={token}
                    />
                }


                {/* DATA ARCHIVAL */}

                {
                    role === 'ADMIN' &&
                    page === 'Data archival' &&

                    <Archive
                        {...props}
                        token={token}
                    />
                }


                {/* ADMIN DASHBOARD */}

                {
                    page === 'Dashboard' &&

                    <Dashboard {...props} />
                }


                {/* ADMIN FLOOR VIEW */}

                {
                    role === 'ADMIN' &&
                    page === 'Floor' &&

                    <Floor {...props} />
                }

            </main>

        </div>
    );
                }
