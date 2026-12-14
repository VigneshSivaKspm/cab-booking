import { z } from "zod";
import { longText, optionalText } from "./validation";

/**
 * Editable business settings. NOTE: the approved pickup-city list is
 * deliberately NOT part of these settings, and `.strict()` guarantees that
 * unknown keys (e.g. an attempt to smuggle in `pickupCities`) are rejected.
 */

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour like #0B132B.");
const httpsUrl = z
  .string()
  .max(500)
  .refine((v) => v === "" || /^https:\/\/[^\s<>"']+$/i.test(v), "Must be an https:// URL or empty.");
const phone = z
  .string()
  .max(20)
  .refine((v) => v === "" || /^\+\d{8,15}$/.test(v), "Use international format, e.g. +914412345678.");
const email = z
  .string()
  .max(120)
  .refine((v) => v === "" || /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v), "Enter a valid email address.");

const legalDoc = z
  .object({
    content: longText(20_000, "Policy content"),
    /** Must be set by the business owner after review. */
    approved: z.boolean(),
  })
  .strict();

export const publicSettingsSchema = z
  .object({
    companyName: optionalText(80, "Company name"),
    tagline: optionalText(140, "Tagline"),
    logoUrl: httpsUrl,
    colors: z
      .object({ navy: hex, blue: hex, gold: hex, background: hex, text: hex, muted: hex })
      .strict(),
    contact: z
      .object({
        phone,
        whatsapp: phone,
        email,
        address: longText(300, "Address"),
        hours: longText(200, "Business hours"),
      })
      .strict(),
    social: z
      .object({ facebook: httpsUrl, instagram: httpsUrl, youtube: httpsUrl, x: httpsUrl, linkedin: httpsUrl })
      .strict(),
    seo: z
      .object({
        siteTitle: optionalText(70, "Site title"),
        siteDescription: optionalText(170, "Site description"),
        ogImageUrl: httpsUrl,
        siteUrl: httpsUrl,
      })
      .strict(),
    homepage: z
      .object({
        heroHeadline: optionalText(80, "Headline"),
        heroSubtext: optionalText(220, "Supporting text"),
      })
      .strict(),
    claims: z
      .array(z.object({ id: z.string().max(40), text: optionalText(200, "Claim"), approved: z.boolean() }).strict())
      .max(12),
    legal: z
      .object({
        privacy: legalDoc,
        terms: legalDoc,
        cancellation: legalDoc,
        quotation: legalDoc,
      })
      .strict(),
    analytics: z
      .object({
        ga4Id: z.string().max(20).refine((v) => v === "" || /^G-[A-Z0-9]{4,12}$/.test(v), "Format: G-XXXXXXXXXX"),
        gtmId: z.string().max(20).refine((v) => v === "" || /^GTM-[A-Z0-9]{4,10}$/.test(v), "Format: GTM-XXXXXXX"),
        metaPixelId: z.string().max(20).refine((v) => v === "" || /^\d{8,20}$/.test(v), "Digits only."),
      })
      .strict(),
  })
  .strict();

export type PublicSettings = z.infer<typeof publicSettingsSchema>;

export const notificationPrefsSchema = z
  .object({
    adminEmails: z.array(email.refine((v) => v !== "", "Enter an email address.")).max(10),
    adminMobiles: z.array(z.string().regex(/^\+91[6-9]\d{9}$/, "Use +91 and a 10-digit mobile.")).max(10),
    emailFrom: email,
    channels: z
      .object({
        adminEmail: z.boolean(),
        adminSms: z.boolean(),
        adminWhatsapp: z.boolean(),
        customerSms: z.boolean(),
        customerWhatsapp: z.boolean(),
      })
      .strict(),
    whatsappPhoneNumberId: z.string().max(40).regex(/^\d*$/, "Digits only."),
    whatsappLanguage: z.string().max(10),
    smsTemplates: z.record(z.string().max(40), z.string().max(60)),
    whatsappTemplates: z.record(z.string().max(40), z.string().max(80)),
    remindersEnabled: z.boolean(),
  })
  .strict();

export const vehicleSettingsSchema = z
  .object({
    vehicleId: z.string(),
    imageUrl: httpsUrl,
    description: optionalText(400, "Description"),
    /** Only fill in when verified by the business. null = not shown. */
    seatingCapacity: z.number().int().min(1).max(80).nullable(),
    amenities: z.array(optionalText(60, "Amenity").pipe(z.string().min(1))).max(12),
    available: z.boolean(),
    displayOrder: z.number().int().min(1).max(99),
  })
  .strict();

export type VehicleSettingsInput = z.infer<typeof vehicleSettingsSchema>;

/** Public vehicle document as stored in Firestore `vehicles/{id}`. */
export interface VehicleDoc {
  id: string;
  name: string;
  imageUrl: string;
  description: string;
  seatingCapacity: number | null;
  amenities: string[];
  available: boolean;
  displayOrder: number;
}
