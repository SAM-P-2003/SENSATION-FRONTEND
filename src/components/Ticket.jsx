import React, { useState, useEffect, useRef, useCallback } from 'react';
import { money, date, id, short, label, tableName } from '../utils/format.js';
export function Ticket({ o, data, role, online, busy, action }) {
    const next = {
        NEW: 'PREPARING',
        PREPARING: 'READY',
        READY: 'SERVED'
    }[o.status];
    return <article className="ticket card">
    <div className="row">
    <b>
    {tableName(data.floor, o.bookingId)}
    </b>
    <span className="pill">
    {label(o.status)}
    </span>
    </div>
    <small>#{short(id(o))} · {date(o.createdAt)}
    </small>
        {o.items.map((i, j) => <div key={j} className="ticket-line">
        <b>{i.quantity} × {i.name}
        </b>
            {role !== 'KITCHEN' && <span>
            {money(i.price * i.quantity)}
            </span>}
            {i.instructions && <small>Note: {i.instructions}
            </small>}
        </div>)}
        {role === 'KITCHEN' && ['NEW', 'PREPARING'].includes(o.status) && <button disabled={!online || busy} onClick={() => action(`/orders/${id(o)}/status`, { status: next })}>
        {next === 'READY' ? 'Mark ready' : 'Start preparing'}
        </button>}
    {role === 'WAITER' && o.status === 'READY' && <button disabled={!online || busy} onClick={() => action(`/orders/${id(o)}/status`, { status: 'SERVED' })}>Mark served</button>}
        {role === 'WAITER' && o.status !== 'CANCELLED' && <button className="quiet" disabled={!online || busy} onClick={() => {
                const reason = prompt('Cancellation reason');
                if (reason)
                    action('/requests', {
                        kind: 'CANCEL',
                        bookingId: o.bookingId,
                        orderId: id(o),
                        reason
                    });
            }}>Request cancellation</button>}
        {role === 'ADMIN' && o.status !== 'CANCELLED' && <button className="danger" disabled={!online || busy} onClick={() => {
                const reason = prompt('Cancellation reason');
                if (reason)
                    action(`/orders/${id(o)}/cancel`, { reason });
            }}>Cancel order</button>}
    </article>;
}
