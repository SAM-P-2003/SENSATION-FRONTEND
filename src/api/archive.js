const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
// Upload the selected local file, not a client-provided checksum or checkbox.
export async function verifyArchive(id, file, token) {
    const response = await fetch(`${base}/admin/archives/${id}/verify`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' }, body: file
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || 'Backup verification failed');
    return result;
}
