# Production Readiness Checklist

Do **not** launch until every box in sections A–C is ticked. Section D lists what has been verified automatically.

## If the website is hosted on Vercel

Vercel serves the website only. Cloud Functions, Firestore, Auth and Storage still deploy to Firebase (`firebase deploy --only functions,firestore,storage`).

- [ ] Project **Root Directory** is `web`; routing and security headers come from `web/vercel.json` (keep its headers in step with `firebase.json`)
- [ ] Firebase values filled in `web/.env.production` (a separate project from any existing app), then pushed. Without them the site loads but cannot take bookings
- [ ] Site address correct: Vercel's production domain is used automatically; set `VITE_SITE_URL` only to override it
- [ ] The Vercel domain added to Firebase Authentication → Authorized domains, and to the reCAPTCHA / App Check key

## A. Owner-supplied content (blocking)

- [ ] Company name, logo, tagline entered in Admin → Business Settings → Company
- [ ] Verified business phone, WhatsApp number, email, office address, business hours
- [ ] Real vehicle photographs uploaded per category (Admin → Fleet); seats/amenities only if verified
- [ ] Privacy Policy, Terms, Cancellation Policy and Booking & Quotation Policy reviewed by the owner (and ideally a lawyer), edited, and each marked **Approved**. The shipped text is a neutral draft with `[bracketed]` placeholders — no cancellation fees, refund rules or advance-payment terms were invented
- [ ] Any marketing claims (years of experience, ratings, certifications) added **only** if verifiable, and ticked approved
- [ ] Written confirmation that the 35-city list (`PICKUP_CITY_LIST_VERSION`) is final

## B. Infrastructure & accounts (blocking)

- [ ] Separate Firebase projects for staging and production; `.firebaserc` aliases updated
- [ ] Blaze (pay-as-you-go) plan enabled (required for Cloud Functions)
- [ ] Firestore created in **asia-south1**; rules, indexes (incl. TTL policies) deployed and TTL shows *Serving*
- [ ] Authentication: Email/Password enabled; authorised domains limited to the production domain; password-reset email template reviewed
- [ ] First owner created with `npm run admin:create`; service-account key deleted/secured afterwards
- [ ] App Check registered (reCAPTCHA Enterprise/v3) → `VITE_APPCHECK_SITE_KEY` set, then `ENFORCE_APP_CHECK=true` deployed and a real booking tested end-to-end
- [ ] Owner account has MFA (requires Identity Platform) — recommended
- [ ] `SITE_URL`/`VITE_SITE_URL` set at build time (canonical URLs, sitemap, Open Graph); sitemap submitted in Google Search Console
- [ ] Custom domain + HTTPS active on Firebase Hosting
- [ ] Firebase web API key restricted (HTTP referrer + API restriction)
- [ ] Billing budget alerts set; Cloud Functions min/max instances reviewed

## C. Notifications (needed for the features you want)

- [ ] SMTP provider and `SMTP_URL` secret → admin email alerts & customer acknowledgements
- [ ] SMS: DLT entity + approved sender ID + approved templates → `MSG91_AUTH_KEY`, template ids in Settings
- [ ] WhatsApp: Meta Business verification, phone-number id, approved templates → `WHATSAPP_TOKEN`
- [ ] Send a real test booking through each enabled channel; confirm failure of a provider still lets bookings succeed
- [ ] Understand that `delivered` receipts are not implemented (status stops at `sent`)
- [ ] Until SMS is live, tracking uses the secure link on the device that booked or the support channels

## D. Automated verification (re-run before every release)

| Check | Command | Last result |
| --- | --- | --- |
| Strict typecheck | `npm run typecheck` | passes |
| Shared rules unit tests | `npm run test:unit` | 107 passing |
| Component tests | `npm run test -w web` | 11 passing |
| Full-stack browser flow (UI + emulated backend) | `npm run test:fullstack` | 1 flow passing |
| Emulator integration (rules + functions) | `npm run test:rules` | 73 passing |
| Production build + prerender | `npm run build` | passes |
| Playwright e2e | `npm run test:e2e` | 117 passing |

Results above are from local runs on 2026-12-12 to 14. Record the date and result of each run in your release notes.

**Lighthouse, local hosting emulator, mobile throttling (2026-12-12):** accessibility, best practices and SEO scored 100 and CLS was 0 on `/`, `/book` and `/fleet`. **Performance is below target**: home 65–76 (LCP 3.4–3.7 s, TBT 420–710 ms), `/book` and `/fleet` 82–83 (LCP 3.1–3.2 s), the latter two measured before the home-page rendering tweak. The test machine was slow and busy, so re-measure on the deployed site; the main costs are React re-rendering over the prerendered HTML and the React/forms bundle. Lighthouse (mobile) targets — Performance/Accessibility/Best Practices/SEO ≥ 95, LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 — are **targets, not guarantees**: measure the deployed site with PageSpeed Insights / Lighthouse CI and fix regressions.

## E. Manual pre-launch walk-through

1. Submit a booking on a phone (320–430 px) with the review step; confirm the success page says *Pending Confirmation*, never "Confirmed".
2. Open `/admin`, see the booking arrive in real time, add a quotation, confirm, complete; verify the customer-facing timeline updates.
3. Try an invalid transition (e.g. reject a completed booking) and a non-whitelisted city via admin create/edit — both must be refused.
4. Track a booking with reference + OTP (or the secure link); confirm wrong references reveal nothing.
5. Check `/admin`, `/track`, `/booking-success` return `noindex`; check `robots.txt` and `sitemap.xml`.
6. Accept/decline the cookie banner; confirm no analytics requests before consent.
7. Keyboard-only pass through the booking form and the admin booking drawer; screen-reader spot check.
8. Confirm no demo data exists in the production database.

## F. Operations

* Back up Firestore (scheduled export) and enable point-in-time recovery.
* Review `audit_logs` and Cloud Functions error logs weekly; alert on error rate.
* Rotate the SMTP/MSG91/WhatsApp secrets on staff changes; disable leaving staff in `administrators` (takes effect immediately).
