import { DndContext } from "@dnd-kit/core";
import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { Deal } from "../../api/types";
import { columnFigures, matchesSearch } from "../../lib/board";
import { renderWithApp } from "../../test/render";
import { Column } from "./Column";

function deal(id: number, name: string, value_cents: number): Deal {
  return {
    id,
    name,
    organization_id: 1,
    organization_name: "Acme Corp",
    contact_id: null,
    contact_name: null,
    stage: "proposal",
    value_cents,
    probability: 50,
    expected_cents: value_cents / 2,
    close_date: "2027-01-31",
    position: id,
    late: false,
  };
}

const deals = [
  deal(1, "Patient portal", 1_000_000),
  deal(2, "Portal upgrade", 2_000_000),
  deal(3, "Training", 4_000_000),
];

function show(query: string) {
  renderWithApp(
    <DndContext>
      <Column
        stage="proposal"
        cards={deals.filter((d) => matchesSearch(d, query))}
        figures={columnFigures(deals, "proposal")}
        searching={query !== ""}
        onNewDeal={() => {}}
      />
    </DndContext>,
  );
}

test("while searching, the header says how many are shown and the figures still count every deal", () => {
  show("portal");
  expect(screen.getByTestId("column-count")).toHaveTextContent("2 of 3 shown");
  expect(screen.getByTestId("column-value")).toHaveTextContent("US$70,000");
  expect(screen.getByTestId("column-expected")).toHaveTextContent("US$35k exp.");
  expect(screen.queryByText("Training")).not.toBeInTheDocument();
});

test("without a search, the header shows the count", () => {
  show("");
  expect(screen.getByTestId("column-count")).toHaveTextContent("3");
  expect(screen.getAllByTestId("deal-card")).toHaveLength(3);
});

test("each column has a New deal button for its stage", () => {
  show("");
  expect(screen.getByRole("button", { name: "New deal in Proposal" })).toBeInTheDocument();
});
