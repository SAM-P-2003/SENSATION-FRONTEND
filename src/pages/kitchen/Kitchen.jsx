import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Ticket } from '../../components/Ticket.jsx';
import { id, label } from '../../utils/format.js';
export function Kitchen(p) {
    return <div className="board">
        {['NEW', 'PREPARING', 'READY'].map(s => <section className={'lane ' + s.toLowerCase()} key={s}>
        <h2>{label(s)} <span>
        {(p.data.orders || []).filter(o => o.status === s).length}
        </span>
        </h2>
        {(p.data.orders || []).filter(o => o.status === s).map(o => <Ticket key={id(o)} o={o} {...p}/>)}
        </section>)}
    </div>;
}
