import React, { useState, useEffect, useRef, useCallback } from 'react';
import { id, label } from '../utils/format.js';
export function Floor({ data, user, role, online, busy, action, onSelect }) {
    const floor = data.floor || [];
    const [guests, setGuests] = useState(1);
    async function book(codes) {
        const b = await action('/bookings', { codes, guests: Number(guests) });
        if (b)
            onSelect?.(id(b));
    }
    return <><div className="legend">
    <span>● Free</span>
    <span>● Occupied / blocked</span>
    <span>● Bill requested</span>
    <span>● Paid, awaiting release</span>
        {role === 'WAITER' && <label>Guests <input type="number" min="0" value={guests} onChange={e => setGuests(e.target.value)}/>
        </label>}
    </div>{[['Cabins', floor.filter(t => /^C/.test(t.code))], ['Lounge', floor.filter(t => /^L/.test(t.code))], ['Garden', floor.filter(t => /^G/.test(t.code))]].map(([name, tables]) => <section key={name}>
        <h2>
        {name}
        </h2>
            {name === 'Cabins' ? <div className="grid cabins">
                {[1, 2, 3, 4, 5].map(n => {
                    const ts = tables.filter(t => t.code.startsWith(`C${n}-`));
                    return <article className="card" key={n}>
                    <div className="row">
                    <b>Cabin {n}
                    </b>
                    {role === 'WAITER' && <button className="quiet" disabled={!online || busy || ['CLOSING','CLOSED'].includes(data.businessDay?.state) || ts.length !== 2 || ts.some(t => t.state !== 'FREE')} onClick={() => book(ts.map(t => t.code))}>Book both</button>}
                    </div>
                    <div className="table-grid">
                    {ts.map(tile)}
                    </div>
                    </article>;
                })}
            </div> : <div className="table-grid">
            {tables.map(tile)}
            </div>}
        </section>)}</>;
    function tile(t) {
        const mine = t.waiterId === user.id;
        return <div key={t.code} className={'table ' + t.state.toLowerCase()}>
        <button disabled={role === 'ADMIN' || busy || t.state === 'FREE' && (!online||['CLOSING','CLOSED'].includes(data.businessDay?.state)) || t.state !== 'FREE' && !mine} onClick={() => t.state === 'FREE' ? book([t.code]) : onSelect?.(t.bookingId)}>
        <strong>
        {t.code}
        </strong>
        <small>
        {label(t.state)}
        {mine ? ' · Yours' : ''}
        </small>
        </button>
        {role === 'ADMIN' && t.bookingId && <button className="quiet" disabled={!online || busy} onClick={() => confirm('Release table?') && action(`/bookings/${t.bookingId}/release`, {})}>Release</button>}
        </div>;
    }
}
