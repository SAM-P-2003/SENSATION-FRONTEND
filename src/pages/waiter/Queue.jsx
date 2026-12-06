import React, { useState, useEffect, useRef, useCallback } from 'react';
import { queueGet, queueDelete } from '../../api.js';
import { date, id, short } from '../../utils/format.js';
export function Queue({ queue, sync, online, setQueue, user }) {
    return <><button disabled={!online} onClick={sync}>Sync now</button>{queue.length === 0 && <p>No pending orders.</p>}{queue.map(q => <article className="card" key={q.key}>
        <b>{q.state === 'conflict' ? 'Action required' : 'Pending server confirmation'} · {short(q.payload.bookingId)}
        </b>
        <p>{q.payload.items.reduce((n, i) => n + i.quantity, 0)} dishes · {date(q.created)}
        </p>
            {q.error && <p className="error">
            {q.error}
            </p>}
            {q.state === 'conflict' && <button className="quiet" onClick={async () => {
                    if (confirm('Discard rejected order? Recreate it from the menu.')) {
                        await queueDelete(q.key);
                        setQueue(await queueGet(user.id));
                    }
                }}>Discard rejected order</button>}
        </article>)}</>;
}
