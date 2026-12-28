# Sensation v1.8.0

Current release and rollout instructions: [RELEASE-v1.8.md](RELEASE-v1.8.md). The older documentation below is retained for history; superseded inventory, availability and QR instructions do not apply.

# v1.7.0 update

See RELEASE-v1.7.md for the current rollout and permissions. Historical instructions below describe older versions.

# Sensation React web v1.6.1 — staging candidate

Use matching v1.6 backend; do not deploy against v1.5 API. Back up and replace `src/`, update package.json, keep existing public assets, Caddy/Railway config and environment. `npm install`, `npm run build` and test before deploying. Local Vite uses blank VITE_API_URL / VITE_SOCKET_URL and BACKEND_PROXY_TARGET=http://127.0.0.1:5000. For Railway use VITE_API_URL=https://sensation-production.up.railway.app/api and VITE_SOCKET_URL=https://sensation-production.up.railway.app (or staging equivalents). Preserve target port 3000 if applicable.

Kitchen: landscape 50/50 starters-first board, aggregated uncollected quantities, instruction grouping, temporary positive quantity change, sound (browser requires user enable gesture), reconnect snapshot and stale warning. No order action buttons. Waiter: open active order from My Orders, append lines, serve 1/all, request cancellation via reason dropdown, strict payment. Admin: language settings per staff and kitchen section mappings in menu. Login language and saved account, session renewal and confirmed logout. Web credential storage is browser-local; test tab refresh, multi-tab, revoke and logout. Some legacy UI and server errors remain English; Kannada review required. No production Vite build was possible here; syntax/local import checks only. Staging backend and end-to-end tests required.

## v1.6.1
Approved cancellations account for cancelled portions without collecting them. Billing still requires every non-cancelled portion to be collected and approvals resolved. If every dish is cancelled, add new items or release the empty table; do not record a fictitious payment. No database reset or menu reseed is required. Preserve existing credentials and session storage.
