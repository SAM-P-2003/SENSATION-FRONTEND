# Sensation v1.7.0 — Railway static site
Deploy backend first. Preserve public/ branding assets and production environment variables from the existing project.
Build command: npm ci && npm run build
Publish directory: dist
Build-time variables:
VITE_API_URL=https://sensation-production.up.railway.app/api
VITE_SOCKET_URL=https://sensation-production.up.railway.app
Backend CORS_ORIGINS must include https://sensation-frontend-production.up.railway.app (no port on public HTTPS).
Static sites need a rebuild to change Vite variables.

Cashier login: select CASHIER, username cash, initial password the server bootstrap variable. Username/role saved for next login; no plaintext password saved. Refresh session is remembered (30-day rolling expiry; explicit logout revokes it). Change the initial password promptly. Cashier can view, create and update according to permissions, never view earnings. Menu search shows matches by English/Kannada names, exact matches first; selecting a dish in waiter view adds one available portion. Approval notifications and state sync use existing sockets. Test both cashier and admin approving the same request from separate sessions, and validate route permissions, stock purchase, date filters and logout in staging.
