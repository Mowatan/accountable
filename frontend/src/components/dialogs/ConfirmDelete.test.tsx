import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { contactMessage, dealMessage, organizationMessage } from "../../lib/deleteMessages";
import { mockApi, renderWithApp } from "../../test/render";
import { ConfirmDelete } from "./ConfirmDelete";

afterEach(() => vi.unstubAllGlobals());

test("names the record and shows the real counts from delete-impact", async () => {
  mockApi({ "GET /api/organizations/7/delete-impact": () => [200, { name: "Acme Corp", contacts: 4, deals: 3 }] });
  const onConfirm = vi.fn(async () => {});
  renderWithApp(
    <ConfirmDelete
      target={{
        name: "Acme Corp",
        impactPath: "/organizations/7/delete-impact",
        describe: organizationMessage,
        onConfirm,
      }}
      onClose={() => {}}
    />,
  );
  expect(screen.getByRole("heading", { name: "Delete Acme Corp?" })).toBeInTheDocument();
  expect(
    await screen.findByText("Its 4 contacts and 3 deals will be kept but no longer linked to an organization."),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  expect(onConfirm).toHaveBeenCalledOnce();
});

test("Cancel deletes nothing", async () => {
  mockApi({ "GET /api/deals/2/delete-impact": () => [200, { name: "Renewal", activities: 0 }] });
  const onConfirm = vi.fn(async () => {});
  const onClose = vi.fn();
  renderWithApp(
    <ConfirmDelete
      target={{ name: "Renewal", impactPath: "/deals/2/delete-impact", describe: dealMessage, onConfirm }}
      onClose={onClose}
    />,
  );
  await screen.findByText("Nothing else is linked to it.");
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalled();
  expect(onConfirm).not.toHaveBeenCalled();
});

describe("what the confirmation says", () => {
  test("organizations", () => {
    expect(organizationMessage({ name: "A", contacts: 1, deals: 0 })).toBe(
      "Its 1 contact will be kept but no longer linked to an organization.",
    );
    expect(organizationMessage({ name: "A", contacts: 0, deals: 0 })).toBe("Nothing else is linked to it.");
  });

  test("contacts", () => {
    expect(contactMessage({ name: "Jo", activities: 5, deals: 2 })).toBe(
      "Their 5 activities will be kept, unlinked and 2 deals will lose their main contact.",
    );
    expect(contactMessage({ name: "Jo", activities: 0, deals: 1 })).toBe("Their 1 deal will lose its main contact.");
  });

  test("deals", () => {
    expect(dealMessage({ name: "R", activities: 6 })).toBe(
      "Its 6 activities will be kept, unlinked, and still show in recent activity.",
    );
  });
});
