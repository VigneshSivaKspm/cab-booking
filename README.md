# Cab & Group Travel Booking Platform

> **How the website works now: WhatsApp only, no backend.** The booking, attach-your-vehicle and
> contact forms open WhatsApp with the details filled in. Set `VITE_WHATSAPP_NUMBER` in
> `web/.env.production`, then deploy. Nothing is stored on a server, so there is no booking tracking
> and the admin dashboard is not in use. The sections below about Firebase, Functions and the admin
> dashboard apply only if a backend is added later.

Booking-request platform for cab and group transportation across **35 approved pickup cities** in Tamil Nadu and Puducherry. Customers submit a booking *request*; the business reviews it, sends a quotation and confirms. **There are no automatic fares and no online payment.**

> **Status: feature-complete, not yet production-approved.** Read [docs/PRODUCTION_CHECKLIST.md](docs/PRODUCTION_CHECKLIST.md) first — several items need the business owner (company details, legal text review, vehicle photos, notification-provider approvals).

| Area | Technology |
| --- | --- |
| Web | React 19, Vite 8, TypeScript (strict), Tailwind CSS 4, Motion, React Router 8, React Hook Form + Zod |
| Backend | Firebase: Auth, Cloud Firestore, Cloud Functions v2 (Node 22, `asia-south1`), App Check, Hosting, Storage |
| Tests | Vitest (unit + component), Firebase Emulator integration suite, Playwright (e2e / responsive / a11y / SEO) |

## Repository layout

```
shared/        Single source of truth: pickup cities, vehicles, status machine, Zod schemas, time helpers
functions/     Cloud Functions (validation, booking creation, tracking, admin actions, notifications)
web/           Customer website + admin panel (lazy-loaded at /admin)
tests/         Unit tests + emulator integration tests (rules, functions)
scripts/       sync-shared, generate-indexes, prerender, create-admin, seed-firestore
firestore.rules / storage.rules / firestore.indexes.json / firebase.json
docs/          Architecture, business configuration, production checklist
```

`shared/` is imported by the web app through a Vite alias and **copied** into `functions/src/shared/` by `scripts/sync-shared.mjs` (run automatically by `build`, `typecheck`, `test:unit`). Never edit the copy.

## Quick start (local, no Firebase account needed)

Requirements: Node ≥ 22 (24 works), Java 17+ (for the emulators), npm.

```bash
npm install
npm run emulators        # builds functions, starts Auth/Firestore/Functions/Storage emulators (UI: http://127.0.0.1:4000)
# in a second terminal
npm run seed:firestore -- --project demo-cab-booking          # needs FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
npm run dev              # http://localhost:5173 (uses emulators via web/.env.development)
```

Create a local admin (emulator):

```bash
# bash
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
  npm run admin:create -- --project demo-cab-booking --email you@example.test --role owner
```
```powershell
# PowerShell
$env:FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:9099"; $env:FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"
npm run admin:create -- --project demo-cab-booking --email you@example.test --role owner
```

Then open `/admin/login`. The script prints a temporary password for new users (or set `ADMIN_PASSWORD`, min. 12 characters).

> The emulator suite never contains demo bookings unless you create them. Mock data lives only in automated tests.

## Testing

| Command | What it covers |
| --- | --- |
| `npm run typecheck` | Strict TypeScript for web and functions |
| `npm run test:unit` | Shared rules: 35 cities, whitelist, vehicles, mobile normalisation, IST/UTC, status transitions, schemas |
| `npm run test -w web` | Component tests (searchable city combobox, vehicle selector, form validation) |
| `npm run test:rules` | **Emulator integration**: Firestore rules, every Cloud Function — injected cities, idempotency, duplicates, rate limits, reference uniqueness, tracking security, admin roles and transitions, notification failure |
| `npm run build` then `npm run test:e2e` | Playwright against the production build: responsive widths 320 → 2560 px, keyboard & focus, SEO metadata, prerendered HTML without JS, honest-contact rules, booking-form flow incl. backend/offline failure |
| `npm run test:fullstack` | Real UI against the emulated backend: customer booking → secure tracking → admin sign-in, quote, confirm, complete, manual booking, reject, CSV export, fleet and settings changes on the public site |

First-time Playwright setup: `npx playwright install chromium`.

The emulator boots one worker per Cloud Function on first use (~10 s each on a laptop), so `test:rules` takes several minutes; the suite warms every function in `beforeAll`.

## Configuration

### Web environment (`web/.env.<mode>` — see `web/.env.example`)

Firebase web-app keys, `VITE_FUNCTIONS_REGION`, `VITE_SITE_URL`, `VITE_APPCHECK_SITE_KEY`. Firebase web keys are not secrets; protect the project with App Check, Auth domain allow-lists and rules.

### Functions environment (`functions/.env.<project-id>`)

`ENFORCE_APP_CHECK=true` once App Check is registered.

### Secrets (Firebase Secret Manager — never commit)

```bash
firebase functions:secrets:set SMTP_URL          # e.g. smtps://user:pass@smtp.provider.com:465
firebase functions:secrets:set MSG91_AUTH_KEY    # Indian SMS (DLT) — optional
firebase functions:secrets:set WHATSAPP_TOKEN    # Meta WhatsApp Cloud API permanent token — optional
```

Unset channels are recorded as `skipped`; bookings always succeed even if a provider fails.

### Business details

No company name, number, address or claims are hard-coded. Everything is entered by the owner in **Admin → Business Settings** (stored in `business_settings/public`) or as defaults in `web/src/config/business.ts`. See [docs/BUSINESS_CONFIG.md](docs/BUSINESS_CONFIG.md).

### Notification templates

SMS/WhatsApp template variable order is documented in [docs/BUSINESS_CONFIG.md](docs/BUSINESS_CONFIG.md#notification-templates-sms--whatsapp).

## Deployment

```bash
firebase login
# one-time: create projects, set aliases in .firebaserc (staging / production)
firebase use production

# 1. Firestore database must be created in asia-south1 (Mumbai) before first deploy.
# 2. Enable Authentication → Email/Password (and Identity Platform if you want admin TOTP MFA).
# 3. Register App Check (reCAPTCHA Enterprise/v3) for the web app, then set ENFORCE_APP_CHECK=true.

SITE_URL=https://www.your-domain.in VITE_SITE_URL=https://www.your-domain.in npm run build   # sync → functions → web (+ prerender, sitemap)
firebase deploy --only firestore:rules,firestore:indexes,storage
firebase deploy --only functions
firebase deploy --only hosting

# bootstrap data & first owner (uses Application Default Credentials / service account)
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run seed:firestore -- --project <id>
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json npm run admin:create -- --project <id> --email owner@your-domain.in --role owner
```

The Firestore **TTL policies** (field `expireAt` on `rate_limits`, `idempotency_keys`, `booking_fingerprints`, `booking_access_tokens`, `tracking_otps`) are declared under `fieldOverrides` in `firestore.indexes.json` and deploy with the indexes. Confirm they show as *Serving* in Console → Firestore → TTL.

Keep service-account keys out of the repository.

### Environments

`.firebaserc` defines `dev` (emulator demo project), `staging`, `production`. Use `firebase use <alias>`; give each environment its own `web/.env.<mode>` (`vite build --mode staging`) and `functions/.env.<projectId>`. Production receives **no** demo data.

## How the key business rules are enforced

* **35-city whitelist** — `shared/cities.ts` (frozen, versioned). The same Zod schema validates the website form, `createBooking`, `adminCreateBooking` and `adminUpdateBooking`. Unknown ids get exactly: *"Pickup service is currently available only in our listed service cities. Please select an available pickup location."* The settings schema is `.strict()`, so no endpoint can add a city. Changing the list requires editing `shared/cities.ts`, bumping `PICKUP_CITY_LIST_VERSION`, tests and a deploy — i.e. explicit owner authorisation.
* **Vehicles** — six ids in `shared/vehicles.ts`; capacity/amenities appear only when an admin enters verified values.
* **No fares** — quotations are entered manually by staff (`adminSetQuotation`); nothing is calculated.
* **Status machine** — `shared/status.ts`; the server rejects invalid transitions (e.g. rejected → completed) and requires reasons for reject/cancel.
* **Tracking** — reference + mobile OTP (salted HMAC, 10 min, 5 attempts, rate-limited, uniform responses to prevent enumeration) or a hashed, expiring access token delivered as `/track#ref=…&t=…`.
* **Privacy** — analytics/pixels load only after consent and receive no personal data; bookings are not publicly readable.

## Known limitations / owner decisions

* **Drop location is manual entry only.** The optional Google Places autocomplete is not implemented.
* **Notification "delivered" status** requires provider webhooks (MSG91 / WhatsApp); today statuses are `pending → sent | failed | skipped`. Delivery is never simulated.
* **OTP SMS** needs an approved DLT sender ID and template; until configured, tracking falls back to the secure link / support contact.
* **Vehicle photography** must be supplied (upload in Admin → Fleet). Until then illustrative SVGs are shown.
* **Legal pages** are neutral drafts with `[bracketed]` placeholders and a “pending owner review” banner; they stay `noindex` until the owner approves them in Settings.
* **City landing pages** are intentionally not generated (avoids thin doorway pages); one rich Service Locations hub is provided.
* **Admin MFA** (TOTP) requires enabling Firebase Identity Platform (billing).
* Services that need billing/approval: Cloud Functions (Blaze plan), Identity Platform, MSG91 + DLT, Meta WhatsApp Business, SMTP provider.
#   c a b - b o o k i n g  
 