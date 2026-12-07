import { z } from "zod";
import { toCents } from "./format";

// The same checks and messages as backend/accountable/schemas.py. Form fields hold strings.

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s.]+$/;
const WEB_RE = /^https?:\/\/[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i;

export const MESSAGES = {
  name: "Enter a name",
  email: "Enter an email like name@company.com",
  website: "Enter a web address like www.company.com",
  value: "Enter a value of zero or more",
  probability: "Enter a whole number from 0 to 100",
  organization: "Choose an organization",
  description: "Enter a description",
  occurredAt: "Enter a date and time",
  link: "Choose a contact or a deal",
};

export function withScheme(website: string): string {
  const trimmed = website.trim();
  return trimmed === "" || /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

const name = z.string().trim().min(1, MESSAGES.name).max(200, "Keep the name under 200 characters");
const optional = z.string();

export const organizationSchema = z.object({
  name,
  website: z.string().refine((v) => v.trim() === "" || WEB_RE.test(withScheme(v)), MESSAGES.website),
  industry: optional,
  notes: optional,
});

export const contactSchema = z.object({
  name,
  email: z.string().refine((v) => v.trim() === "" || EMAIL_RE.test(v.trim()), MESSAGES.email),
  phone: optional,
  job_title: optional,
  organization_id: optional,
  status: z.enum(["lead", "qualified", "customer"]),
});

export const dealSchema = z.object({
  name,
  organization_id: z.string().min(1, MESSAGES.organization),
  contact_id: optional,
  stage: z.enum(["new", "qualified", "proposal", "negotiation", "won", "lost"]),
  // Empty means US$0, since a deal's value isn't required.
  value: z.string().refine((v) => {
    const cents = toCents(v);
    return cents === null || (!Number.isNaN(cents) && cents >= 0);
  }, MESSAGES.value),
  probability: z.string().refine((v) => /^\d{1,3}$/.test(v.trim()) && Number(v) <= 100, MESSAGES.probability),
  close_date: optional,
});

export const activitySchema = z
  .object({
    type: z.enum(["note", "call", "email"]),
    contact_id: optional,
    deal_id: optional,
    description: z.string().trim().min(1, MESSAGES.description),
    occurred_at: z.string().min(1, MESSAGES.occurredAt),
    follow_up_date: optional,
    done: z.boolean(),
  })
  .refine((v) => v.contact_id !== "" || v.deal_id !== "", { message: MESSAGES.link, path: ["contact_id"] });

export type OrganizationForm = z.infer<typeof organizationSchema>;
export type ContactForm = z.infer<typeof contactSchema>;
export type DealForm = z.infer<typeof dealSchema>;
export type ActivityForm = z.infer<typeof activitySchema>;

/** "" for an empty picker, or the id as a number. */
export function idOrNull(value: string): number | null {
  return value === "" ? null : Number(value);
}

export function textOrNull(value: string): string | null {
  return value.trim() === "" ? null : value.trim();
}
