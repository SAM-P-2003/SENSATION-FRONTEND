import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Ticket } from './Ticket.jsx';
import { id } from '../utils/format.js';
export function Orders(p) {
    const [filter, setFilter] = useState('ALL'),[limit,setLimit]=useState(30);
    const orders=(p.data.orders||[]).filter(o=>filter==='ALL'||o.status===filter);
    return <><select value={filter} onChange={e => {setFilter(e.target.value);setLimit(30);}}>
        {['ALL','NEW','SERVED','PAID','CANCELLED'].map(s => <option key={s}>
        {s}
        </option>)}
    </select><div className="grid">
    {orders.slice(0,limit).map(o => <Ticket key={id(o)} o={o} {...p}/>)}
    </div>{orders.length>limit&&<button className="quiet" onClick={()=>setLimit(n=>n+30)}>Show more</button>}</>;
}
