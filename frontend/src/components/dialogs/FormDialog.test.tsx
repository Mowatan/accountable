import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { mockApi, renderWithApp } from "../../test/render";
import { DealForm } from "../forms/DealForm";
import { OrganizationForm } from "../forms/OrganizationForm";

afterEach(() => vi.unstubAllGlobals());

test("field errors show under the field, in plain words", async () => {
  mockApi({});
  renderWithApp(<OrganizationForm onClose={() => {}} />);
  await userEvent.type(screen.getByLabelText("Website"), "not a site");
  await userEvent.click(screen.getByRole("button", { name: "Add organization" }));
  expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("Enter a name");
  expect(screen.getByLabelText("Website")).toHaveAccessibleDescription("Enter a web address like www.company.com");
});

test("the backend's errors land under the right field", async () => {
  mockApi({
    "POST /api/organizations": () => [422, { detail: [{ field: "name", msg: "Keep the name under 200 characters" }] }],
  });
  renderWithApp(<OrganizationForm onClose={() => {}} />);
  await userEvent.type(screen.getByLabelText("Name"), "Acme");
  await userEvent.click(screen.getByRole("button", { name: "Add organization" }));
  expect(await screen.findByText("Keep the name under 200 characters")).toBeInTheDocument();
  expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("Keep the name under 200 characters");
});

test("a deal's value_cents error shows under Value", async () => {
  mockApi({
    "GET /api/organizations": () => [200, [{ id: 1, name: "Acme Corp" }]],
    "GET /api/contacts": () => [200, []],
    "POST /api/deals": () => [422, { detail: [{ field: "value_cents", msg: "Enter a value of zero or more" }] }],
  });
  renderWithApp(<DealForm organizationId={1} onClose={() => {}} />);
  await screen.findByRole("option", { name: "Acme Corp" });
  await userEvent.type(screen.getByLabelText("Name"), "Renewal");
  await userEvent.type(screen.getByLabelText("Value (US$)"), "100");
  await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
  expect(await screen.findByText("Enter a value of zero or more")).toBeInTheDocument();
  expect(screen.getByLabelText("Value (US$)")).toHaveAccessibleDescription("Enter a value of zero or more");
});

test("changing the stage shows its usual probability, unless one was typed", async () => {
  mockApi({ "GET /api/organizations": () => [200, []], "GET /api/contacts": () => [200, []] });
  renderWithApp(<DealForm onClose={() => {}} />);
  const probability = screen.getByLabelText("Probability (%)");
  expect(probability).toHaveValue("10");
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "negotiation");
  expect(probability).toHaveValue("75");
  await userEvent.clear(probability);
  await userEvent.type(probability, "60");
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "proposal");
  expect(probability).toHaveValue("60");
});

test("Escape closes straight away when nothing changed", async () => {
  mockApi({});
  const onClose = vi.fn();
  renderWithApp(<OrganizationForm onClose={onClose} />);
  await userEvent.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalled();
});

test("Escape asks first when something changed", async () => {
  mockApi({});
  const onClose = vi.fn();
  renderWithApp(<OrganizationForm onClose={onClose} />);
  await userEvent.type(screen.getByLabelText("Name"), "Acme");
  await userEvent.keyboard("{Escape}");
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByText("Discard your changes?")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(screen.getByLabelText("Name")).toHaveValue("Acme");
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await userEvent.click(screen.getByRole("button", { name: "Discard" }));
  expect(onClose).toHaveBeenCalled();
});
