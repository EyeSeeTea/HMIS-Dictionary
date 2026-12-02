import { anything, deepEqual, fnmock, instance, verify } from "@johanblumenberg/ts-mockito";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
    DataTable,
    DataTableColumn,
    DataTableProps,
} from "$/webapp/components/data-table/DataTable";

type Row = { id: string; name: string; size: number };

const rows: Row[] = [
    { id: "1", name: "Charlie", size: 3 },
    { id: "2", name: "alpha", size: 10 },
    { id: "3", name: "Bravo", size: 2 },
];

const columns: DataTableColumn<Row>[] = [
    { key: "name", header: "Name", render: r => r.name, sortValue: r => r.name },
    { key: "size", header: "Size", render: r => r.size, sortValue: r => r.size },
    { key: "hidden", header: "Hidden", render: () => "x", visible: false },
];

const isCharlie = (row: Row) => row.name === "Charlie";

describe("DataTable", () => {
    it("shows only the visible columns", () => {
        renderTable();

        verifyColumnIsShown("Size");
        verifyColumnIsNotShown("Hidden");
    });

    it("sorts text ignoring case, ascending first and then descending", () => {
        renderTable();

        sortBy("name");
        verifyNames(["alpha", "Bravo", "Charlie"]);
        sortBy("name");

        verifyNames(["Charlie", "Bravo", "alpha"]);
    });

    it("sorts numbers as numbers", () => {
        renderTable();

        sortBy("size");

        verifySizes(["2", "3", "10"]);
    });

    it("shows the empty text when there are no rows", () => {
        renderTable({ rows: [], emptyText: "Nothing" });

        verifyText("Nothing");
    });

    it("shows the rows one page at a time", () => {
        renderTable({ pageSizes: [2, 50] });
        verifyNames(["Charlie", "alpha"]);

        goToNextPage();

        verifyNames(["Bravo"]);
    });

    it("keeps the priority rows on top when sorting by a column", () => {
        renderTable({ isPriorityRow: isCharlie });

        sortBy("name");

        verifyNames(["Charlie", "alpha", "Bravo"]);
    });

    it("reports the rows once, even when the array of columns is new", () => {
        const onPageRowsChange = givenARowsListener();
        const { renderAgainWithNewColumns } = renderTable({
            onPageRowsChange: instance(onPageRowsChange),
        });

        renderAgainWithNewColumns();

        verifyReportedOnce(onPageRowsChange, rows);
    });
});

/* Preconditions */

function givenARowsListener() {
    return fnmock<(rows: Row[]) => void>();
}

/* Rendering and actions */

function renderTable(props: Partial<DataTableProps<Row>> = {}) {
    // A new array of columns on each render, as pages do
    const table = () => (
        <DataTable rows={rows} columns={[...columns]} getRowId={row => row.id} {...props} />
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
