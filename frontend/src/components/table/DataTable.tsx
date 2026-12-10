import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type TableOptions,
  type Row,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, IconButton } from "../ui/Button";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    /** Right-aligned, in the mono font. */
    numeric?: boolean;
  }
}

/** Numbers by value, text alphabetically ignoring case. Empty values go last, by each column's sortUndefined. */
function byValue<T>(a: Row<T>, b: Row<T>, columnId: string): number {
  const x = a.getValue(columnId);
  const y = b.getValue(columnId);
  if (typeof x === "number" && typeof y === "number") return x - y;
  return String(x ?? "").localeCompare(String(y ?? ""), undefined, { sensitivity: "base", numeric: true });
}

export interface DataTableProps<T> {
  data: T[];
  /** Whatever useReactTable accepts, since each column holds values of its own type. */
  columns: TableOptions<T>["columns"];
  /** The text the search box matches against: every visible text column. */
  searchText: (row: T) => (string | null | undefined)[];
  query: string;
  onClearSearch: () => void;
  onOpen: (row: T) => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  rowName: (row: T) => string;
  /** What's missing, for the empty state: "organizations". */
  noun: string;
  addLabel: string;
  onAdd: () => void;
  initialSort?: SortingState;
  above?: ReactNode;
}

export function DataTable<T>({
  data,
  columns,
  searchText,
  query,
  onClearSearch,
  onOpen,
  onEdit,
  onDelete,
  rowName,
  noun,
  addLabel,
  onAdd,
  initialSort = [],
  above,
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const table = useReactTable({
    data,
    columns,
    defaultColumn: { sortingFn: byValue },
    state: { sorting, globalFilter: query },
    onSortingChange: setSorting,
    globalFilterFn: (row, _columnId, value: string) => {
      const q = value.trim().toLowerCase();
      return !q || searchText(row.original).some((text) => text?.toLowerCase().includes(q));
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });
  const rows = table.getRowModel().rows;

  return (
    <div className="panel">
      {above}
      <table className="w-full border-separate border-spacing-0">
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header, i) => {
                const sorted = header.column.getIsSorted();
                const numeric = header.column.columnDef.meta?.numeric;
                return (
                  <th
                    key={header.id}
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                    className={`sticky top-0 z-10 bg-panel px-3 py-3 xl:px-4 text-xs font-medium text-ink-muted shadow-[inset_0_-1px_0_var(--line)] ${numeric ? "text-right" : "text-left"} ${i === 0 && !above ? "rounded-tl-[18px]" : ""}`}
                  >
                    <button
                      type="button"
                      onClick={header.column.getToggleSortingHandler()}
                      className={`inline-flex items-center gap-1 hover:text-ink ${sorted ? "text-ink" : ""}`}
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {sorted === "asc" && <ArrowUp className="size-3.5" aria-hidden />}
                      {sorted === "desc" && <ArrowDown className="size-3.5" aria-hidden />}
                    </button>
                  </th>
                );
              })}
              <th
                className={`sticky top-0 z-10 w-24 bg-panel shadow-[inset_0_-1px_0_var(--line)] ${above ? "" : "rounded-tr-[18px]"}`}
              >
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          ))}
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              onClick={() => onOpen(row.original)}
              className="group h-12 cursor-pointer transition-colors hover:bg-wash"
            >
              {row.getVisibleCells().map((cell) => (
                <td
                  key={cell.id}
                  className={`border-b border-line px-3 py-2 group-last:border-b-0 xl:px-4 ${cell.column.columnDef.meta?.numeric ? "num text-right" : ""}`}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
              <td className="border-b border-line px-2 group-last:border-b-0">
                {/* Each action stops its click there, so the row doesn't open as well. */}
                <div className="flex justify-end gap-0.5">
                  <IconButton
                    label={`Edit ${rowName(row.original)}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(row.original);
                    }}
                  >
                    <Pencil className="size-4" />
                  </IconButton>
                  <IconButton
                    label={`Delete ${rowName(row.original)}`}
                    tone="danger"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(row.original);
                    }}
                  >
                    <Trash2 className="size-4" />
                  </IconButton>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && (
        <div className="flex flex-col items-center gap-3 px-6 py-14 text-center text-ink-muted">
          {data.length === 0 ? (
            <>
              <p>No {noun} yet.</p>
              <Button icon={<Plus className="size-4" />} onClick={onAdd}>
                {addLabel}
              </Button>
            </>
          ) : (
            <>
              <p>Nothing matches “{query.trim()}”.</p>
              <Button variant="ghost" onClick={onClearSearch}>
                Clear search
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
