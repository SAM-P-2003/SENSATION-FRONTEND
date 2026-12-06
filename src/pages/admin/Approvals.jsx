import React, { useState, useEffect, useRef, useCallback } from 'react';
import { money, id, tableName } from '../../utils/format.js';
export function Approvals({ data, online, busy, action }) {
    return <div className="grid">
        {(data.requests || []).map(r => <article className="card" key={id(r)}>
        <div className="row">
        <h3>
        {r.kind}
        </h3>
        <span className="pill">
        {r.status}
        </span>
        </div>
        <p>
        {r.reason}
        </p>
        <p>{tableName(data.floor, r.bookingId)} {r.kind === 'DISCOUNT' ? money(r.amount) : ''}
        </p>
        <small>Request ID: {id(r)}
        </small>
            {r.status === 'PENDING' && <div className="actions">
            <button disabled={!online || busy} onClick={() => action(`/requests/${id(r)}/decision`, { approve: true })}>Approve</button>
            <button className="quiet" disabled={!online || busy} onClick={() => action(`/requests/${id(r)}/decision`, { approve: false })}>Reject</button>
            </div>}
        {r.kind === 'CANCEL' && r.status === 'APPROVED' && r.orderId && <button disabled={!online || busy} onClick={() => action(`/orders/${r.orderId}/cancel`, { reason: r.reason })}>Apply cancellation</button>}
        </article>)}
    </div>;
}
