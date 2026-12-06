import React, { useState, useEffect, useRef, useCallback } from 'react';
import { download } from '../../api.js';
import { Summary } from '../../components/Summary.jsx';
import { date, label } from '../../utils/format.js';
export function Reports({ call, token, online, setError }) {
    const today = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(new Date());
    const [from, setFrom] = useState(today), [to, setTo] = useState(today), [summary, setSummary] = useState(null), [busy, setBusy] = useState(false);
    function query() {
        if (!from || !to || from > to)
            throw Error('Choose a valid date range');
        return new URLSearchParams({ from: new Date(from + 'T00:00:00+05:30').toISOString(), to: new Date(to + 'T23:59:59.999+05:30').toISOString() }).toString();
    }
    async function run(format) {
        setBusy(true);
        try {
            if (format === 'summary')
                setSummary(await call('/admin/reports/summary?' + query()));
            else
                await download(`/admin/reports/${format}?` + query(), token, `Sensation_Report_${from}_${to}.${format === 'excel' ? 'xlsx' : 'pdf'}`);
        }
        catch (e) {
            setError(e.message);
        }
        finally {
            setBusy(false);
        }
    }
    return <><div className="card actions">
    <label>From (IST)<input type="date" value={from} onChange={e => setFrom(e.target.value)}/>
    </label>
    <label>To (IST)<input type="date" value={to} onChange={e => setTo(e.target.value)}/>
    </label>
    <button disabled={!online || busy} onClick={() => run('summary')}>View summary</button>
    <button disabled={!online || busy} onClick={() => run('excel')}>Download Excel</button>
    <button disabled={!online || busy} onClick={() => run('pdf')}>Download PDF</button>
    </div>{summary && <Summary summary={summary}/>}<p className="muted">Exports use the current backend report implementation (paid bills only).</p></>;
}
