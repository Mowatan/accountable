import type { ContactImpact, DealImpact, OrganizationImpact } from "../api/types";

// What the delete confirmation says will happen to linked records (R5.1). Nothing is deleted but the record.

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function list(parts: string[]): string {
  return parts.length === 2 ? `${parts[0]} and ${parts[1]}` : parts[0];
}

export function organizationMessage(i: OrganizationImpact): string {
  const parts = [
    i.contacts && count(i.contacts, "contact", "contacts"),
    i.deals && count(i.deals, "deal", "deals"),
  ].filter(Boolean) as string[];
  if (!parts.length) return "Nothing else is linked to it.";
  return `Its ${list(parts)} will be kept but no longer linked to an organization.`;
}

export function contactMessage(i: ContactImpact): string {
  const parts: string[] = [];
  if (i.activities) parts.push(`${count(i.activities, "activity", "activities")} will be kept, unlinked`);
  if (i.deals)
    parts.push(`${count(i.deals, "deal", "deals")} will lose ${i.deals === 1 ? "its" : "their"} main contact`);
  if (!parts.length) return "Nothing else is linked to them.";
  return `Their ${list(parts)}.`;
}

export function dealMessage(i: DealImpact): string {
  if (!i.activities) return "Nothing else is linked to it.";
  return `Its ${count(i.activities, "activity", "activities")} will be kept, unlinked, and still show in recent activity.`;
}
