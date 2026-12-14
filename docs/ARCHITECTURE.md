# Architecture

## Principles

1. **Server is the authority.** The browser validates for UX only. Every rule (city whitelist, vehicle list, mobile format, future pickup time, status transitions, roles) is re-validated in Cloud Functions using the *same* Zod schemas (`shared/`).
2. **No public database access to bookings.** Customers never read or write `bookings`. They call callable functions; staff read through rules after a server-checked role.
3. **Nothing invented.** Business data, prices, capacities and claims come only from the owner via Admin settings.
4. **Degrade gracefully.** Notification providers, analytics and OTP SMS are optional; their failure never blocks a booking.

## System diagram

```
Browser (React SPA, prerendered public pages)
  │  public reads via Firestore REST: vehicles, business_settings/public       (no SDK download)
  │  lazy-loaded Firebase SDK only for: submit / track / admin
  ▼
Cloud Functions v2 (asia-south1)  ──►  Cloud Firestore  ◄── Firestore rules (staff reads only)
  createBooking, getBookingByToken,           bookings, vehicles, administrators,
  requestTrackingOtp, verifyTrackingOtp,      business_settings, audit_logs, notifications,
  submitEnquiry, admin* (10 callables)        contact_enquiries, booking_access_tokens, …internal
  Firestore triggers: onBookingCreated,
  onBookingUpdated; scheduler: sendPickupReminders
  │
  ├── Email (SMTP/nodemailer)   ├── SMS (MSG91, DLT)   └── WhatsApp (Meta Cloud API)
```

## Shared module (`shared/`)

| File | Purpose |
| --- | --- |
| `cities.ts` | The 35 approved cities (stable ids, frozen), list version, mandated rejection message |
| `vehicles.ts` | Six approved categories and brief-supplied copy |
| `status.ts` | Status list, transition table, role → permission table |
| `time.ts` | Asia/Kolkata ⇄ UTC conversion and formatters |
| `validation.ts` | Field schemas, limits, mobile normalisation, booking request/admin schemas |
| `settings.ts` | Strict schema for editable business settings (cannot contain cities) |

## Booking creation (`createBooking`)

1. Zod-parse (strict; unknown keys rejected). City id must be in the whitelist; vehicle id must be one of six; mobile normalised to `+91XXXXXXXXXX`; pickup parsed as IST and must be in the future.
2. Honeypot + minimum fill-time heuristics (App Check is the primary bot control).
3. **Idempotency**: `idempotency_keys/{sha256(key)}` — replays return the original booking.
4. **Rate limits** (lock-free counters per window): per IP-hash and per mobile.
5. **Duplicate guard**: fingerprint (mobile + time + city + vehicle + drop) within 24 h unless the earlier booking is closed.
6. One transaction writes `bookings`, `booking_refs/{CAB-YYYYMMDD-XXXXXX}` (guarantees uniqueness), the idempotency key and the fingerprint.
7. A trigger (`onBookingCreated`) creates notification records and sends via configured channels; failures are recorded, not thrown.
8. A hashed access token lets the customer's device open the tracking page without OTP.

## Status machine

```
pending ─► under_review ─► quotation_provided ─► confirmed ─► completed
   │            │                   │                │
   └────────────┴───────────────────┴──► rejected / cancelled (reason required)
```
`completed`, `cancelled`, `rejected` are terminal. `confirmed` is reachable only from `quotation_provided`.

## Authorisation

* Roles: `owner` (everything, including all business and notification settings), `admin` (manage bookings and fleet, read audit log), `viewer` (read bookings only). See `ROLE_PERMISSIONS` in `shared/status.ts`.
* A request is allowed only if **(a)** the ID token carries the role claim, **(b)** `administrators/{uid}` exists, is not `disabled`, and has the same role. Disabling an account takes effect immediately even for unexpired tokens.
* The admin SPA checks roles for UI only; every callable and every Firestore rule re-checks.

## Data model (collections)

`bookings`, `vehicles`, `administrators`, `business_settings` (`public`, `private`), `audit_logs`, `notifications`, `contact_enquiries`, `booking_access_tokens` (hashed), plus internal: `booking_refs`, `booking_fingerprints`, `idempotency_keys`, `rate_limits`, `tracking_otps` — all denied to clients by rules.

Booking document fields: id, reference, fullName, nameLower, mobile, pickupCityId/Name, dropLocation, pickupAt (UTC Timestamp), timezone, vehicleId/Name, status, quotationAmount, currency (INR), internalNotes, source, createdAt/updatedAt (server timestamps), statusHistory, termsAcknowledged(+At, version), idempotencyRef.

## Frontend

* Route-split SPA: only Home is in the entry chunk; the admin app is a separate lazy chunk. Vendor chunks (react, motion, forms) cache independently. The Firebase SDK (~580 kB) is loaded only on demand.
* Public data (settings, vehicles) is read through the Firestore REST API, so first paint never waits on the SDK.
* Accessible custom controls: ARIA combobox (pickup city), calendar date picker, time picker, native `<dialog>` modals.
* Theme tokens are CSS variables fed from `config/theme.ts` and overridable at runtime from settings.
* SEO: `useSeo` sets title/meta/canonical/JSON-LD per route; `scripts/prerender.mjs` renders public routes to static HTML after build with `react-dom/server` (`web/src/entry-server.tsx`, no browser needed), plus `robots.txt` and `sitemap.xml`. Hosting rewrites unknown routes to `app-shell.html` (the untouched SPA shell). `/admin`, `/track`, `/booking-success` are `noindex` via headers and meta.

## Security controls

Firestore/Storage rules deny by default; strict callable validation; App Check (enforced via `ENFORCE_APP_CHECK`); rate limiting; CSP, HSTS and other headers in `firebase.json`; CSV export neutralises spreadsheet formula injection; React escapes output (no `dangerouslySetInnerHTML` of user data); secrets in Secret Manager; OTPs and access tokens stored only as salted HMAC / SHA-256; audit log for every privileged change; admin idle timeout (30 min) and optional TOTP MFA.

## Notifications

Notification documents use deterministic ids (so trigger retries cannot send twice). Status: `pending → sent | failed | skipped`; `delivered` is reserved for provider webhooks (not implemented). SMS/WhatsApp use pre-approved templates with the variable order documented in `functions/src/notifications/dispatch.ts`.
