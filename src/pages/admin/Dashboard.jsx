import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Summary } from '../../components/Summary.jsx';
export function Dashboard({ data }) {
    return <><Summary summary={data.summary}/><div className="grid metrics">
    <article className="card">
    <small>Occupied / blocked tables</small>
    <h2>{(data.floor || []).filter(t => t.state !== 'FREE').length}/24</h2>
    </article>
    <article className="card">
    <small>Pending approvals</small>
    <h2>
    {(data.requests || []).filter(r => r.status === 'PENDING').length}
    </h2>
    </article>
    <article className="card">
    <small>Active kitchen orders</small>
    <h2>
    {(data.orders || []).filter(o => ['NEW', 'PREPARING', 'READY'].includes(o.status)).length}
    </h2>
    </article>
    </div></>;
}
