import React, { useState, useEffect, useRef, useCallback } from 'react';
import { id } from '../../utils/format.js';
export function Availability({ data, role, online, busy, action }) {
    const [search, setSearch] = useState('');
    return <><input className="search" placeholder="Find dish" value={search} onChange={e => setSearch(e.target.value)}/>{(data.menu || []).map(c => <section key={id(c)}>
        <h2>
        {c.name}
        </h2>
        <div className="grid">
            {c.dishes.filter(d => d.name.toLowerCase().includes(search.toLowerCase())).map(d => <div className={'card row ' + (!d.available ? 'unavailable' : '')} key={d.id}>
            <div>
            <b>
            {d.name}
            </b>
            <small>
            {d.available ? 'Available' : 'Unavailable'}
            </small>
            </div>
                {(role === 'KITCHEN' && d.available || role !== 'KITCHEN' && !d.available) && <button disabled={!online || busy} onClick={() => action(`/dishes/${d.id}/${d.available ? 'close' : 'reopen'}`, {})}>
                {d.available ? 'Request closure' : 'Reopen'}
                </button>}
            </div>)}
        </div>
        </section>)}</>;
}
