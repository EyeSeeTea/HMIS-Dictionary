import { anything, deepEqual, fnmock, instance, verify } from "@johanblumenberg/ts-mockito";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
    DataTable,
    DataTableColumn,
    DataTableProps,
} from "$/webapp/components/data-table/DataTable";

type Row = { id: string; name: string; size: number };

const columns: DataTableColumn<Row>[] = [
    { key: "name", header: "Name", render: row => row.name, sortValue: row => row.name },
    { key: "size", header: "Size", render: row => row.size, sortValue: row => row.size },
];

describe("DataTable", () => {
    it("shows only the visible columns", () => {
        renderTable({
            columns: [
                ...columns,
                { key: "hidden", header: "Hidden", render: () => "", visible: false },
            ],
        });

        verifyColumnIsShown("Size");
        verifyColumnIsNotShown("Hidden");
    });

    it("sorts text ignoring case, ascending first and then descending", () => {
        renderTable({ rows: rowsWithNames("Charlie", "alpha", "Bravo") });

        sortBy("name");
        verifyNames(["alpha", "Bravo", "Charlie"]);
        sortBy("name");

        verifyNames(["Charlie", "Bravo", "alpha"]);
    });

    it("sorts numbers as numbers", () => {
        renderTable({
            rows: [
                { id: "1", name: "First", size: 3 },
                { id: "2", name: "Second", size: 10 },
                { id: "3", name: "Third", size: 2 },
            ],
        });

        sortBy("size");

        verifySizes(["2", "3", "10"]);
    });

    it("shows the empty text when there are no rows", () => {
        renderTable({ rows: [], emptyText: "Nothing" });

        verifyText("Nothing");
    });

    it("shows the rows one page at a time", () => {
        renderTable({ rows: rowsWithNames("Charlie", "alpha", "Bravo"), pageSizes: [2, 50] });
        verifyNames(["Charlie", "alpha"]);

        goToNextPage();

        verifyNames(["Bravo"]);
    });

    it("keeps the priority rows on top when sorting by a column", () => {
        renderTable({
            rows: rowsWithNames("Charlie", "alpha", "Bravo"),
            isPriorityRow: row => row.name === "Charlie",
        });

        sortBy("name");

        verifyNames(["Charlie", "alpha", "Bravo"]);
    });

    it("reports the rows once, even when the array of columns is new", () => {
        const rows = rowsWithNames("Charlie", "alpha", "Bravo");
        const { listener, onPageRowsChange } = givenARowsListener();
        const { renderAgainWithNewColumns } = renderTable({ rows, onPageRowsChange });

        renderAgainWithNewColumns();

        verifyReportedOnce(listener, rows);
    });
});

/* Preconditions */

function rowsWithNames(...names: string[]): Row[] {
    return names.map(name => ({ id: name, name, size: 0 }));
}

function givenARowsListener() {
    const listener = fnmock<(rows: Row[]) => void>();
    return { listener, onPageRowsChange: instance(listener) };
}

/* Rendering and actions */

function renderTable({
    columns: tableColumns = columns,
    ...props
}: Partial<DataTableProps<Row>> = {}) {
    // A new array of columns on each render, as pages do
    const table = () => (
        <DataTable rows={[]} columns={[...tableColumns]} getRowId={row => row.id} {...props} />
    );
    const view = render(table());

    return { renderAgainWithNewColumns: () => view.rerender(table()) };
}

function sortBy(column: keyof Row) {
    const header = screen.getByTestId(`column-${column}`);
    fireEvent.click(within(header).getByRole("button", { name: /sort/i }));
}

function goToNextPage() {
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
}

/* Verifications */

function verifyColumnIsShown(header: string) {
    expect(screen.getByText(header)).toBeInTheDocument();
}

function verifyColumnIsNotShown(header: string) {
    expect(screen.queryByText(header)).not.toBeInTheDocument();
}

function verifyText(text: string) {
    expect(screen.getByText(text)).toBeInTheDocument();
}

function verifyNames(names: string[]) {
    expect(getColumnValues(0)).toEqual(names);
}

function verifySizes(sizes: string[]) {
    expect(getColumnValues(1)).toEqual(sizes);
}

/** The values of a column, from top to bottom, without the header row. */
function getColumnValues(index: number) {
    const [, ...bodyRows] = screen.getAllByRole("row");
    return bodyRows.map(row => within(row).getAllByRole("cell").at(index)?.textContent);
}

function verifyReportedOnce(onPageRowsChange: (rows: Row[]) => void, expected: Row[]) {
    verify(onPageRowsChange(anything())).once();
    verify(onPageRowsChange(deepEqual(expected))).once();
}
