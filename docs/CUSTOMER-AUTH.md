# Customer accounts (development milestone)

This phase replaces the browser-demo identity on `/account` with server-created customer accounts and real PostgreSQL sessions. The original production site is untouched. Use only fictional/test credentials, never a real WooCommerce customer password or record. A real customer account is not a migrated WordPress identity. Existing browser-demo profiles and orders are not imported or attached to a real account.

## Run locally

Keep Docker Desktop running and the existing PostgreSQL volume. Stop the old backend with Ctrl+C, update `backend-foundation` with `git pull --ff-only`, then in `backend/` run `npm ci`, `npm run db:migrate`, `npm run db:status`, and `npm run dev`. Restart the root Vite dev server (`npm run dev`) because the configuration now proxies `/api/v1` to `http://127.0.0.1:3001`. On Windows use `npm.cmd`. Open http://127.0.0.1:5173/account; stick to the same hostname through the session. The API readiness check expects all three schema migrations. Do not reset or delete the database volume. The seed is optional, unrelated to accounts.

## Implemented API

All paths prefixed `/api/v1`. The frontend sends requests to the same-origin Vite proxy, with `X-OfficeStore-Request: 1` and an allowed browser `Origin` on mutations, including login/logout. Registration accepts `type` (`personal`/`corporate`), first/last name, email, phone, password, `termsAccepted: true`, and organization, taxId and legalAddress only for corporate accounts. Password minimum 15 characters, maximum 128; no stripping whitespace or storing raw password. The profile response includes email verification status, contact details, saved addresses and default address ID. No password hash, staff role, or session token is returned in JSON.

| Method | Path | Behavior |
| --- | --- | --- |
| POST | `/auth/register` | Create customer and profile, record local development terms acknowledgment, issue new session |
| POST | `/auth/login` | Validate password, issue new session |
| GET | `/auth/me` | Resolve active customer/session and return own profile |
| POST | `/auth/logout` | Revoke current session and expire cookie |
| PATCH | `/account/profile` | Update own contact/organization data; email and type are fixed |
| POST | `/account/addresses` | Add address (first is default) |
| PATCH, DELETE | `/account/addresses/:id` | Edit/delete own address only |
| POST | `/account/addresses/:id/default` | Choose own default address |

Passwords use Node scrypt with per-user salts and a work cap, following OWASP's scrypt settings (N=2^15, r=8, p=3). Random 256-bit session tokens are stored as SHA-256 digests in PostgreSQL; the cookie is HttpOnly, SameSite=Strict, host-only, expires after seven days. The cookie is not marked Secure for local HTTP; HTTPS is required for deployment and `API_COOKIE_SECURE=true` can force secure cookies. Production `NODE_ENV` requires HTTPS allowed origins. Authentication rate limits are in-memory, single-process development protection, not distributed production protection. Session authorization checks active customer status and expiry; mutations check exact Origin/custom header and address ownership. Partial unique index ensures at most one default address per user, and transaction row locking serializes default-address changes. Sensitive API responses set no-store. The account page handles connection errors and expired sessions without falling back to demo accounts.

Sources: [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [CSRF Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html), [Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).

## Unfinished / do not deploy publicly

Email verification/ownership and recovery, password change and breached-password blocklist, rate-limit persistence/shared storage and reverse-proxy trust rules, cleanup of expired sessions, session management across devices, account-deletion/data-retention handling, audit logging, policy versioning and actual policy review, staff authentication/MFA/RBAC, logging and security review, production same-origin reverse proxy/TLS and secure cookie prefix, and verified catalog data, catalog editing and real order/water services. No production customer migration or verification has been performed. Avoid registering existing customer emails until identity verification is implemented. The checkout is still a demo; it now reads saved contact/address details from the customer session without creating a fake local account or attaching demo orders. Wishlist and water planning remain local prototypes, and the dashboard does not show demo orders or subscriptions as real data.

## Acceptance checks

Real PostgreSQL tests cover registration/password digest, case-normalized duplicate email, wrong-password rejection, Origin/custom-header protection, authenticated profile change, address creation/default/delete, rejection of access to another customer's address, login/logout, expired sessions and migration readiness. Frontend tests cover relative API transport and error handling, and the legacy demo utility tests remain for pages that have not yet migrated. Test at http://127.0.0.1:5173/account with fictional contacts: register, refresh, edit profile, add/edit/default/delete addresses, log out, log back in, and confirm persisted data. Production security review is not complete.
