import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Ticket } from './Ticket.jsx';
import { id } from '../utils/format.js';
export function Orders(p) {
    const [filter, setFilter] = useState('ALL');
    return <><select value={filter} onChange={e => setFilter(e.target.value)}>
        {['ALL', 'NEW', 'PREPARING', 'READY', 'SERVED', 'CANCELLED'].map(s => <option key={s}>
        {s}
        </option>)}
    </select><div className="grid">
    {(p.data.orders || []).filter(o => filter === 'ALL' || o.status === filter).map(o => <Ticket key={id(o)} o={o} {...p}/>)}
    </div></>;
}
