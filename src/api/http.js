const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
export const socketUrl = import.meta.env.VITE_SOCKET_URL || undefined;
export async function api(path, token, method = 'GET', body) {
    let response;
    try {
        response = await fetch(base + path, {
            method,
            headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(15000)
        });
    }
    catch (e) {
        throw Object.assign(new Error('Connection unavailable'), { network: true });
    }
    if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw Object.assign(new Error(data.error || `HTTP ${response.status}`), { status: response.status });
    }
    return response.json();
}
export async function download(path, token, filename) {
    const r = await fetch(base + path, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok)
        throw Error(`Export failed (${r.status})`);
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}
