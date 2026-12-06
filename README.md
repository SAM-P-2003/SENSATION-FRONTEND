# Sensation Family Restaurant — frontend v1.0 (integration build)

React + Vite, Socket.IO, IndexedDB. Matches the supplied sensation-backend.zip API, not the broader unimplemented API proposal. No secrets or production URLs are embedded.

## Run locally (Windows PowerShell)
1. Start the backend on port 5000 with a MongoDB replica set / Atlas. Keep its CORS_ORIGINS=http://localhost:5173 for the Vite proxy; if the server rejects a LAN origin, add the exact LAN frontend origin as a comma-separated entry. The proxy rewrites the Origin for development Socket.IO requests (see vite.config.js).
2. `npm install`
3. `Copy-Item .env.example .env` (optional for defaults)
4. `npm run dev`
5. Open http://localhost:5173. On other devices on the same Wi-Fi, open http://YOUR_PC_LAN_IP:5173 (find IPv4 via `ipconfig`). Allow inbound TCP 5173 on Windows Firewall private networks. Client isolation/guest Wi-Fi can prevent access. No need to expose port 5000 to devices when using the proxy. Do not port-forward this development server to the internet.
6. Login with backend admin credentials, create staff accounts and configure categories/dishes/ingredients. Waiters use username only. For independent role sessions use separate browsers or tabs (session storage); duplicate tabs may initially copy sessions.

## Production
Deploy backend to Railway/Render as a persistent service, frontend to Netlify. Set VITE_API_URL=https://BACKEND_HOST/api and VITE_SOCKET_URL=https://BACKEND_HOST as build variables, and add the exact Netlify HTTPS origin to backend CORS_ORIGINS. Rebuild after changing Vite variables. Socket.IO connects directly to the backend, not through Netlify functions. Use HTTPS, and avoid sleeping instances for restaurant operations.

## Android (optional bundled Capacitor wrapper)
Install Android Studio and SDK, configure production HTTPS environment variables, then `npm install`, `npm run build`, `npx cap add android`, `npx cap sync android`, `npx cap open android`. This packages the React build; frontend updates require rebuilding the APK. Android native project, APK, remote-host wrapper and FCM are not included/tested. Add the Capacitor WebView origin (typically https://localhost) to backend CORS as needed. Do not expose credentials in Vite variables.

## Offline semantics
The waiter caches menu, floor and orders per account in IndexedDB. Drafts are per booking. Submission is persisted before sending, with stable random idempotency key. Pending submissions retry on reconnect, socket connection and periodic refresh while the app runs; reopen and sign in to resume. HTTP conflict is retained for explicit discard and re-entry, not silently resubmitted with changed items. The server validates current availability and booking state; the kitchen does not receive locally queued orders until acceptance. No offline table locking or payments. Closing/reloading offline is not guaranteed to work (no service worker). The local cache contains staff/order information; use trusted devices, clear site data before handing over a device. Username-only waiter authentication has impersonation risk. Audio requires tapping Enable sound due to browser restrictions.

## Current backend limitations
Whole-order kitchen statuses only; no item-level readiness, admin line-item modification, custom roles, detailed crew analytics, bill lookup/receipt API, cashier ingredient list, or discount status polling endpoint. Cashier can submit discount request and keep/copy its ID; Admin approves via Approvals; backend validates approval at payment. Reports use backend's paid-bill date filters and basic Excel/PDF exports; native Excel pie chart and full order register remain backend work. UI menu availability reflects kitchen closure, not calculated ingredient shortage; backend rejects insufficient stock. No actual menu was provided; configure via Admin. Browser print receipt is not server-generated PDF. Admin dashboard summary uses all-time paid sales; report date range is IST.

## Testing checklist
- Open separate admin, waiter, cashier and kitchen sessions; create staff and menu items.
- Attempt same table lock from two waiter devices; only one should succeed.
- Place order, verify kitchen and cashier update, start/ready in kitchen, verify only placing waiter notified, mark served, request bill, pay, manually release.
- Close dish while in cart; waiter must remove it. Cashier reopens.
- Disconnect waiter device, queue order on already assigned table, reconnect; ensure only one order appears. Close a dish while offline and verify rejected order remains visible.
- Export reports and reconcile paid totals. Check mobile, laptop, TV and audio.

Source is an initial integration build. Real database, browser/device, hosted deployment and native Android tests are required before production use.

## v1.1 modular refactor

The entrypoint `src/main.jsx` only mounts `App`. `src/App.jsx` coordinates sessions, live refresh and routing. Role-specific pages are in `src/pages/{admin,auth,cashier,kitchen,waiter}`, reusable UI in `src/components`, formatting/session helpers in `src/utils`, HTTP client in `src/api/http.js`, IndexedDB in `src/offline/store.js`. Existing responsive CSS and Vite LAN proxy remain. Crew now exposes Disable, Enable and Delete permanently with confirmation. Deletion requires disabling first; the bootstrap admin and own account are protected; the server may reject changes for staff with active bookings. Online revoked sessions sign out, and offline sessions are checked on reconnection. This is a refactor of the original JSX implementation; TypeScript migration and a full live integration build are not verified.

## v1.2 — Admin data archival

Open **Data archival** in the Admin navigation. Choose Last month, Last 3 months, Last 6 months (complete previous calendar months) or a custom inclusive IST range. Preview eligible records, download the JSON archive, save it, select the saved file and verify it. Only after verification can you type `DELETE HISTORY` and confirm permanent deletion. If data changes, the ticket expires, or the server rejects verification, prepare a fresh archive. Existing Excel/PDF reports remain available under Reports and should be exported before deletion if needed for analysis. The JSON backup is not an Excel/PDF report. Archived data is no longer available in live reports; automated import is not included. Keep the verified file in secure independent storage. Browsers cannot guarantee retention of a file after it is verified.

No new environment variables or dependencies. Use the paired v1.2 backend. Existing LAN development proxy and `0.0.0.0:5173` binding are unchanged. Android file selection/download and cloud-hosted upload limits require device/deployment testing. Use smaller ranges if the 16 MiB archive or hosting request size limits are exceeded.

## v1.3
Use with backend v1.3 only. `npm install && npm run dev` serves on 0.0.0.0:5173; Vite proxies API and sockets to localhost:5000. Kitchen role selection requests full screen during login gesture, with manual full-screen fallback. For reliable kiosk mode use Chrome `--kiosk http://<pc-ip>:5173`. Cashier Business day page opens, requests closure, finalizes. Admin Approvals handles closure. Kitchen manual dish closure now requests approval. Admin and Cashier have Notifications page. Capacitor removed; use separate Flutter project. Browser build not verified here. Existing archive, queue and reporting limitations remain.
