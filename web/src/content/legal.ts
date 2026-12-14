/**
 * DEFAULT LEGAL DRAFTS — NOT APPROVED.
 *
 * These are neutral, factual starting points that describe how the booking
 * system works. They intentionally do NOT invent cancellation fees, refund
 * percentages, advance-payment rules, company registration details or any
 * other legal specifics. The business owner (ideally with legal advice) must
 * review and replace them in Admin → Business Settings → Legal Policy Content
 * and tick “Approved” before launch. Until approved, the public pages show a
 * visible “Draft — pending review” notice and are marked noindex.
 *
 * Format: simple Markdown-like text — "## Heading", "- bullet", blank line = paragraph.
 */
export type LegalKey = "privacy" | "terms" | "cancellation" | "quotation";

export interface LegalPageMeta {
  key: LegalKey;
  path: string;
  title: string;
  description: string;
}

export const LEGAL_PAGES: LegalPageMeta[] = [
  { key: "privacy", path: "/privacy-policy", title: "Privacy Policy", description: "How booking information is collected, used and protected." },
  { key: "terms", path: "/terms-and-conditions", title: "Terms and Conditions", description: "Terms that apply when you submit a booking request." },
  { key: "cancellation", path: "/cancellation-policy", title: "Cancellation Policy", description: "How cancellations and changes to booking requests are handled." },
  { key: "quotation", path: "/booking-quotation-policy", title: "Booking & Quotation Policy", description: "How booking requests, quotations and confirmations work." },
];

export const DEFAULT_LEGAL: Record<LegalKey, string> = {
  privacy: `## What we collect
When you submit a booking request we collect only what is needed to handle it:
- Your name and mobile number
- Your pickup city, drop location, pickup date and time
- The vehicle category you selected

We do not ask for payment card details, passwords or identity documents to submit a booking request.

## How your details reach us
This website does not store what you type on a server of ours. When you choose to send, your details are placed in a WhatsApp message addressed to us, and we receive them only if you send it. WhatsApp handles that message under its own privacy policy. Some of what you type in the booking form may be kept in your own browser until you close it, so that you do not lose it.

## If you apply to attach your vehicle
We collect your name, e-mail address, mobile number, years of driving experience, driving license number and, if you give them, the vehicle type and year of manufacture. We use these only to review your application and contact you about it.

## How we use it
- To review your request, check availability and prepare a quotation
- To contact you about your request, including by phone, SMS, WhatsApp or email where those channels are configured
- To prevent spam, fraud and misuse of the service

## Optional analytics
If analytics are enabled, they are loaded only after you accept them. Analytics events never contain your name, mobile number or booking details.

## Sharing and retention
[Business owner to complete: service providers used (for example hosting, SMS/WhatsApp providers) and how long booking records are kept.]

## Your rights
You may ask us to access, correct or erase the personal information we hold about you, subject to applicable law, by contacting us using the details on our Contact page.

## Contact and grievance
[Business owner to complete: legal entity name, registered address and the name/contact of the person responsible for privacy queries.]`,

  terms: `## Booking requests
Sending your journey details to us creates a booking request. It is not a confirmed reservation. A reservation is confirmed only when our team confirms it to you after reviewing availability and providing a quotation.

## Information you provide
You are responsible for providing accurate contact and journey details. Pickups are available only from the cities listed on our Service Locations page. Drop locations may be anywhere; whether a destination can be served is confirmed by our team.

## Quotations
Prices are not calculated automatically. Our team provides a quotation based on your travel requirements. A quotation is not a confirmed booking until it is confirmed by our team.

## Vehicle availability
Vehicle categories shown on the website are for selection purposes. Availability is confirmed for each request.

## Changes and cancellations
Please see the Cancellation Policy.

## Limitation and governing law
[Business owner to complete with legal advice: liability, jurisdiction and dispute-resolution terms.]`,

  cancellation: `## Cancelling a booking request
If your plans change, please message us as early as possible and tell us your name and pickup date.

## Cancellation charges and refunds
[Business owner to complete: any cancellation charges, advance-payment terms and refund rules. None are defined on this website until the business owner approves them.]

## Cancellations by us
We may need to cancel or decline a request, for example if a vehicle is unavailable. When that happens we will tell you and, where possible, give you the reason.`,

  quotation: `## From request to confirmed reservation
1. Booking request: you send us your journey details on WhatsApp.
2. Under review: our team checks availability and your requirements.
3. Quotation provided: we share a quotation for your journey.
4. Confirmed: your reservation is confirmed only after our team confirms it to you.
5. Completed: the journey has taken place.

A request may instead end as Cancelled or Rejected.

## Pricing
Prices are never calculated automatically. Each quotation is prepared by our team for your specific requirements.

## Payments
No online payment is required to submit a booking request. [Business owner to complete: how and when payment is collected for confirmed bookings.]`,
};
