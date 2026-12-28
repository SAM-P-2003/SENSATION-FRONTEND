import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Summary } from '../../components/Summary.jsx';
export function Dashboard({ data }) {
    return <><Summary summary={data.summary}/><div className="grid metrics">
    <article className="card">
    <small>Occupied / blocked tables</small>
    <h2>{data.dashboard?.occupied??'—'}/24</h2>
    </article>
    <article className="card">
    <small>Pending approvals</small>
    <h2>
    {data.dashboard?.pending??'—'}
    </h2>
    </article>
    <article className="card">
    <small>Active kitchen orders</small>
    <h2>
    {data.dashboard?.activeOrders??'—'}
    </h2>
    </article>
    </div></>;
}
