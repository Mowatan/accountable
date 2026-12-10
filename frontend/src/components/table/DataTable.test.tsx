import { createColumnHelper } from "@tanstack/react-table";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { money } from "../../lib/format";
import { renderWithApp } from "../../test/render";
import { DataTable } from "./DataTable";

interface Row {
  id: number;
  name: string;
  industry: string | null;
  value: number;
  close: string | null;
}

const rows: Row[] = [
  { id: 1, name: "Acme Corp", industry: "Retail", value: 950_000, close: "2026-12-20" },
  { id: 2, name: "beta ltd", industry: "Energy", value: 10_000_000, close: "2026-02-01" },
  { id: 3, name: "Cobalt Inc", industry: null, value: 2_500_000, close: null },
];

const col = createColumnHelper<Row>();
const columns = [
  col.accessor("name", { header: "Name" }),
  col.accessor((r) => r.industry ?? undefined, { id: "industry", header: "Industry", sortUndefined: "last" }),
  col.accessor("value", { header: "Value", meta: { numeric: true }, cell: (c) => money(c.getValue()) }),
  col.accessor((r) => r.close ?? undefined, { id: "close", header: "Close date", sortUndefined: "last" }),
];

function Harness({ data = rows, onAdd = () => {} }: { data?: Row[]; onAdd?: () => void }) {
  const [query, setQuery] = useState("");
  return (
    <>
      <input aria-label="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <DataTable
        data={data}
        columns={columns}
        searchText={(r) => [r.name, r.industry]}
        query={query}
        onClearSearch={() => setQuery("")}
        onOpen={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        rowName={(r) => r.name}
        noun="organizations"
        addLabel="Add the first organization"
        onAdd={onAdd}
      />
    </>
  );
}

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0].textContent);

describe("search", () => {
  test("matches any visible text column, ignoring case", async () => {
    renderWithApp(<Harness />);
    await userEvent.type(screen.getByLabelText("Search"), "BETA");
    expect(names()).toEqual(["beta ltd"]);
    await userEvent.clear(screen.getByLabelText("Search"));
    await userEvent.type(screen.getByLabelText("Search"), "retail");
    expect(names()).toEqual(["Acme Corp"]);
  });

  test("says when nothing matches, and offers to clear the search", async () => {
    renderWithApp(<Harness />);
    await userEvent.type(screen.getByLabelText("Search"), "zzz");
    expect(screen.getByText("Nothing matches “zzz”.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(names()).toHaveLength(3);
  });
});

describe("sorting", () => {
  test("clicking a heading sorts, clicking again reverses, and an arrow shows the order", async () => {
    renderWithApp(<Harness />);
    const heading = screen.getByRole("button", { name: "Name" });
    await userEvent.click(heading);
    expect(names()).toEqual(["Acme Corp", "beta ltd", "Cobalt Inc"]);
    expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute("aria-sort", "ascending");
    await userEvent.click(heading);
    expect(names()).toEqual(["Cobalt Inc", "beta ltd", "Acme Corp"]);
    expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute("aria-sort", "descending");
  });

  test("money sorts by value, not as text", async () => {
    renderWithApp(<Harness />);
    const heading = screen.getByRole("button", { name: "Value" });
    await userEvent.click(heading);
    const order = names();
    // As text, "US$100,000" would sort before "US$9,500".
    expect(order).toEqual(["beta ltd", "Cobalt Inc", "Acme Corp"]);
    await userEvent.click(heading);
    expect(names()).toEqual(["Acme Corp", "Cobalt Inc", "beta ltd"]);
  });

  test("dates sort by date, with empty ones last", async () => {
    renderWithApp(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Close date" }));
    expect(names()).toEqual(["beta ltd", "Acme Corp", "Cobalt Inc"]);
  });
});

test("an empty table offers to add the first record", async () => {
  const onAdd = vi.fn();
  renderWithApp(<Harness data={[]} onAdd={onAdd} />);
  expect(screen.getByText("No organizations yet.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Add the first organization" }));
  expect(onAdd).toHaveBeenCalled();
});

test("each row has edit and delete actions", () => {
  renderWithApp(<Harness />);
  expect(screen.getByRole("button", { name: "Edit Acme Corp" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete Acme Corp" })).toBeInTheDocument();
});
