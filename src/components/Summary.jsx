import React, { useState, useEffect, useRef, useCallback } from 'react';
import { money, label } from '../utils/format.js';
export function Summary({ summary }) {
    const entries = Object.entries(summary?.categories || {}).filter(([, v]) => v > 0), total = entries.reduce((n, [, v]) => n + v, 0), colors = ['#800020', '#d35400', '#f59e0b', '#31785d', '#5369a0', '#a17c9d'];
    let angle = 0;
    const slices = entries.map(([, v], i) => {
        const start = angle;
        angle += v / total * 360;
        return `${colors[i % colors.length]} ${start}deg ${angle}deg`;
    });
    return <><div className="grid metrics">
    <article className="card">
    <small>Net collected sales</small>
    <h2>
    {money((summary?.total || 0) * 100)}
    </h2>
    </article>
    <article className="card">
    <small>Paid bills</small>
    <h2>
    {summary?.bills || 0}
    </h2>
    </article>
    </div><article className="card">
    <h2>Sales contribution by menu category</h2>
    <div className="chart">
    <div className="pie" style={{ background: slices.length ? `conic-gradient(${slices.join(',')})` : '#e9ded5' }} role="img" aria-label="Category revenue pie chart"/>
    <div>
        {entries.length ? entries.map(([k, v], i) => <div className="row line" key={k}>
        <span><i style={{ background: colors[i % colors.length] }}/> {k}
        </span>
        <b>{money(v * 100)} · {(v / total * 100).toFixed(1)}%</b>
        </div>) : <p>No paid sales in this period.</p>}
    </div>
    </div>
    </article></>;
}
