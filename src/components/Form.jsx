import React, { useState, useEffect, useRef, useCallback } from 'react';
export function Form({ title, children, onSubmit, busy }) {
    return <form className="card form" onSubmit={e => {
            e.preventDefault();
            const f = e.currentTarget;
            onSubmit(Object.fromEntries(new FormData(f)), f);
        }}>
    <h2>
    {title}
    </h2>
    {children}
    <button disabled={busy}>Save</button>
    </form>;
}
