import { describe, expect, test } from "vitest";
import type { z } from "zod";
import { activitySchema, contactSchema, dealSchema, MESSAGES, organizationSchema, withScheme } from "./validation";

function errors(schema: z.ZodType, value: unknown): Record<string, string> {
  const result = schema.safeParse(value);
  if (result.success) return {};
  return Object.fromEntries(result.error.issues.map((i) => [String(i.path[0]), i.message]));
}

const org = { name: "Acme", website: "", industry: "", notes: "" };
const contact = { name: "Jo", email: "", phone: "", job_title: "", organization_id: "", status: "lead" };
const deal = {
  name: "Renewal",
  organization_id: "1",
  contact_id: "",
  stage: "new",
  value: "1000",
  probability: "10",
  close_date: "",
};
const activity = {
  type: "note",
  contact_id: "1",
  deal_id: "",
  description: "Spoke",
  occurred_at: "2026-12-07T09:30",
  follow_up_date: "",
  done: false,
};

describe("names are required", () => {
  test.each([organizationSchema, contactSchema, dealSchema])("%#", (schema) => {
    const base = schema === organizationSchema ? org : schema === contactSchema ? contact : deal;
    expect(errors(schema, { ...base, name: "   " })).toEqual({ name: MESSAGES.name });
    expect(errors(schema, base)).toEqual({});
  });
});

test("emails must look like emails", () => {
  expect(errors(contactSchema, { ...contact, email: "jo@acme" })).toEqual({
    email: "Enter an email like name@company.com",
  });
  expect(errors(contactSchema, { ...contact, email: "jo@acme.example" })).toEqual({});
});

test("websites must look like web addresses, https:// added if left off", () => {
  expect(errors(organizationSchema, { ...org, website: "not a site" })).toEqual({
    website: "Enter a web address like www.company.com",
  });
  expect(errors(organizationSchema, { ...org, website: "acme.example" })).toEqual({});
  expect(withScheme("acme.example")).toBe("https://acme.example");
  expect(withScheme("http://acme.example")).toBe("http://acme.example");
});

describe("deals", () => {
  test("organization required", () => {
    expect(errors(dealSchema, { ...deal, organization_id: "" })).toEqual({ organization_id: "Choose an organization" });
  });

  test.each(["-1", "abc"])("value %j is rejected", (value) => {
    expect(errors(dealSchema, { ...deal, value })).toEqual({ value: "Enter a value of zero or more" });
  });

  test.each(["0", "48,500", "48500.50", ""])("value %j is fine", (value) => {
    expect(errors(dealSchema, { ...deal, value })).toEqual({});
  });

  test.each(["-1", "101", "12.5", "", "x"])("probability %j is rejected", (probability) => {
    expect(errors(dealSchema, { ...deal, probability })).toEqual({ probability: "Enter a whole number from 0 to 100" });
  });

  test.each(["0", "100", "75"])("probability %j is fine", (probability) => {
    expect(errors(dealSchema, { ...deal, probability })).toEqual({});
  });
});

describe("activities", () => {
  test("needs a contact or a deal", () => {
    expect(errors(activitySchema, { ...activity, contact_id: "" })).toEqual({
      contact_id: "Choose a contact or a deal",
    });
    expect(errors(activitySchema, { ...activity, contact_id: "", deal_id: "4" })).toEqual({});
  });

  test("needs a description and a time", () => {
    expect(errors(activitySchema, { ...activity, description: " ", occurred_at: "" })).toEqual({
      description: "Enter a description",
      occurred_at: "Enter a date and time",
    });
  });
});
