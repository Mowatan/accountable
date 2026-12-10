import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { renderApp } from "./test/app";
import { fakeApi } from "./test/fakeApi";

afterEach(() => vi.unstubAllGlobals());

test("the app opens on the dashboard", async () => {
  fakeApi();
  render(<App />);
  expect(await screen.findByTestId("greeting")).toBeInTheDocument();
  expect(within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "Dashboard" })).toHaveClass(
    "bg-ink",
  );
});

test("the top bar links to every section, and shows which one is open", async () => {
  fakeApi();
  const { router } = renderApp("/");
  const nav = await screen.findByRole("navigation", { name: "Main" });
  for (const [label, path] of [
    ["Organizations", "/organizations"],
    ["Contacts", "/contacts"],
    ["Deals", "/deals"],
    ["Pipeline", "/pipeline"],
  ]) {
    await userEvent.click(within(nav).getByRole("link", { name: label }));
    expect(router.state.location.pathname).toBe(path);
    expect(within(nav).getByRole("link", { name: label })).toHaveClass("bg-ink");
  }
});

test("the search box shows on lists only, and / jumps to it", async () => {
  fakeApi();
  renderApp("/organizations");
  const search = await screen.findByRole("searchbox", { name: "Search organizations" });
  await userEvent.keyboard("/");
  expect(search).toHaveFocus();
  await userEvent.type(search, "glob");
  expect(screen.queryByRole("row", { name: /Acme Corp/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(search).toHaveValue("");

  await userEvent.click(screen.getByRole("link", { name: "Dashboard" }));
  await screen.findByTestId("greeting");
  expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
});

test("/ doesn't jump to the search box while typing in a field", async () => {
  fakeApi();
  renderApp("/organizations");
  await userEvent.click(await screen.findByRole("button", { name: "Add organization" }));
  const name = screen.getByLabelText("Name");
  await userEvent.type(name, "A/B");
  expect(name).toHaveValue("A/B");
});

test("an unknown address shows a not-found page that links to the dashboard", async () => {
  fakeApi();
  const { router } = renderApp("/nowhere");
  expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "Go to the dashboard" }));
  expect(router.state.location.pathname).toBe("/");
});

test("a table with no records offers to add the first one", async () => {
  const api = fakeApi();
  api.data.organizations = [];
  renderApp("/organizations");
  expect(await screen.findByText("No organizations yet.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Add the first organization" }));
  expect(screen.getByRole("dialog", { name: "Add organization" })).toBeInTheDocument();
});
