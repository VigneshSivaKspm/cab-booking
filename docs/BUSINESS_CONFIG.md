# Business Configuration Guide

Nothing about the business is hard-coded. Until the owner supplies verified details, the site shows a neutral wordmark ("Cab & Group Travel") and **hides** every feature that needs the missing value (call button, WhatsApp button, footer address, JSON-LD business data, etc.).

## Where values live

| What | Where in the admin panel | Who edits |
| --- | --- | --- |
| Company name, tagline, logo | Business Settings → Company | owner |
| Brand colours | Business Settings → Brand colors (defaults: `web/src/config/theme.ts`) | owner |
| Phone, WhatsApp, email, address, hours | Business Settings → Contact details | owner |
| Social links (https only) | Business Settings → Social media links | owner |
| SEO title/description/OG image/site URL, hero headline/sub-text | Business Settings → SEO & homepage content | owner |
| Approved business claims (experience, ratings…) | Business Settings → Claims — shown **only when ticked approved** | owner |
| Legal pages | Business Settings → Legal — each page has an **Approved** flag; unapproved pages show a draft banner and are `noindex` | owner |
| Analytics IDs (GA4 / GTM / Meta Pixel) | Business Settings → Analytics (loaded only after cookie consent) | owner |
| Notification recipients, channels, DLT/WhatsApp template ids | Business Settings → Notification preferences (stored privately) | owner |
| Vehicle photo, description, seats, amenities, availability, order | Fleet | owner, admin |
| Defaults used before anything is saved | `web/src/config/business.ts` | developer |

Phone numbers must be in international format, e.g. `+914412345678`.

## Vehicles

Six categories exist (`shared/vehicles.ts`). Seating capacity and amenities are blank and **hidden** until the business verifies and enters them. Mark a category unavailable to disable its "Book This Vehicle" button and booking option.

## The pickup-city whitelist is protected

It is **not** a setting. It lives in `shared/cities.ts`, applies to the website, backend, admin-created bookings and admin edits, and cannot be changed from the admin panel or any API. To change it (only with written owner authorisation):

1. Edit `shared/cities.ts` (add a stable lowercase id; never reuse or rename ids of past bookings).
2. Bump `PICKUP_CITY_LIST_VERSION`.
3. Update the count/test expectations in `tests/unit/shared.test.ts` and the "35" copy on the site.
4. `npm run typecheck && npm test`, then deploy functions **and** hosting together.

## Notification templates (SMS / WhatsApp)

Create templates with the provider and enter their ids/names in Admin → Notifications. Variable order must match:

| Type | Variables |
| --- | --- |
| admin_new_booking | reference, customer name, pickup city, pickup date-time |
| booking_received | customer name, reference |
| quotation_provided | customer name, reference, quotation amount (INR) |
| booking_confirmed | customer name, reference, pickup date-time |
| booking_cancelled / booking_rejected | customer name, reference |
| pickup_reminder | customer name, reference, pickup date-time, pickup city |

Indian SMS requires DLT entity registration, an approved sender ID and approved templates (MSG91 flow ids). WhatsApp requires an approved Meta WhatsApp Business account and approved templates; the permanent token is stored in Secret Manager.

## Content you must supply before launch

Company name & logo · verified phone/WhatsApp/email/address/hours · real vehicle photographs · verified seat counts and amenities (optional) · reviewed Privacy, Terms, Cancellation and Quotation policies (including any cancellation fees, which the software never invents) · any marketing claims you want to publish.
