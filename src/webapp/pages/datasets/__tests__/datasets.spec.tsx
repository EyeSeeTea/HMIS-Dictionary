import { MemoryRouter } from "react-router-dom";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getTestCompositionRoot } from "$/tests/getTestCompositionRoot";
import { getTestRepositories } from "$/data/repositories/testRepositories";
import { createUser } from "$/domain/entities/__tests__/userFixtures";
import { CategoryCombo, DataSet, DataSetElement, DataSetSection } from "$/domain/entities/DataSet";
import { Future } from "$/domain/entities/generic/Future";
import { LayoutSection, LayoutSettings } from "$/domain/entities/LayoutSettings";
import { LayoutSettingsRepository } from "$/domain/repositories/LayoutSettingsRepository";
import { getReactComponent } from "$/utils/tests";
import { DataSetsPage } from "$/webapp/pages/datasets/DataSetsPage";

describe("Data Sets", () => {
    it("shows each section with its number of data elements", async () => {
        const sections = [
            givenASection("Cases", [givenADataElement("Malaria cases")]),
            givenASection("Deaths", []),
        ];

        await openDataSet({ sections });

        verifySectionCount("Cases", 1);
        verifySectionCount("Deaths", 0);
    });

    it("shows the options of a data element, with a dash for an unnamed one", async () => {
        const element = givenADataElement("Malaria cases", { optionNames: ["Yes", ""] });

        await openDataSet({ sections: [givenASection("Cases", [element])] });

        verifyOptions("Cases", ["Yes", "-"]);
    });

    it("shows only the section columns that the layout lets the user see", async () => {
        const layout = givenALayoutWhereEveryoneSeesInSections(["name", "options"]);
        const sections = [givenASection("Cases", [givenADataElement("Malaria cases")])];

        await openDataSet({ sections, layout, admin: false });

        verifySectionColumns("Cases", ["Name", "Options"]);
    });

    it("does not show the sections to a user the layout does not let see them", async () => {
        const layout = givenALayoutWhereOnlyAdminsSeeTheSections();
        const sections = [givenASection("Cases", [givenADataElement("Malaria cases")])];

        await openDataSet({ sections, layout, admin: false });

        verifySectionIsNotShown("Cases");
    });

    it("shows no sections until the permissions are loaded", async () => {
        const layout = givenPermissionsStillLoading();
        const sections = [givenASection("Cases", [givenADataElement("Malaria cases")])];

        await chooseDataSet({ sections, layout });

        verifySectionIsNotShown("Cases");
    });

    it("spans each category combination over the rows of its categories", async () => {
        const combo = givenACategoryCombo("Age and sex", [
            { name: "Age", items: ["<5", ">=5"] },
            { name: "Sex", items: ["Female", "Male"] },
        ]);
        const element = givenADataElement("Malaria cases", { categoryCombo: combo });

        await openDataSet({ sections: [givenASection("Cases", [element])], combos: [combo] });

        verifyCategoryRows([
            ["Age and sex", "Age", "<5>=5"],
            ["Sex", "FemaleMale"],
        ]);
        verifyRowsSpannedBy("Age and sex", 2);
    });

    it("prints only the category combination columns left in the print selection", async () => {
        const combo = givenACategoryCombo("Age and sex", [
            { name: "Age", items: ["<5", ">=5"] },
            { name: "Sex", items: ["Female", "Male"] },
        ]);
        const element = givenADataElement("Malaria cases", { categoryCombo: combo });

        await openDataSet({ sections: [givenASection("Cases", [element])], combos: [combo] });
        leaveColumnOutOfPrint("Items");

        verifyCategoryRows([
            ["Age and sex", "Age", "<5>=5"],
            ["Sex", "FemaleMale"],
        ]);
        verifyPrintedCategoryColumns(["Category Combination", "Categories"]);
        verifyPrintedCategoryRows([["Age and sex", "Age"], ["Sex"]]);
    });
});

/* Preconditions */

function givenADataElement(name: string, attrs: Partial<DataSetElement> = {}): DataSetElement {
    return {
        id: name,
        name,
        shortName: "",
        formName: "",
        description: "",
        valueType: "NUMBER",
        aggregationType: "SUM",
        optionNames: [],
        categoryCombo: { id: "default", name: "default" },
        ...attrs,
    };
}

/** Its id is its name. */
function givenASection(name: string, dataElements: DataSetElement[]): DataSetSection {
    return { id: name, name, description: "", dataElements };
}

function givenACategoryCombo(name: string, categories: CategoryCombo["categories"]): CategoryCombo {
    return { id: "combo", name, categories };
}

function givenALayoutWhereEveryoneSeesInSections(columnKeys: string[]) {
    return givenADataSetsLayout(section => ({
        ...section,
        columns: section.columns.map(column => ({
            ...column,
            access: columnKeys.includes(column.key) ? "everyone" : "admin",
        })),
    }));
}

function givenALayoutWhereOnlyAdminsSeeTheSections() {
    return givenADataSetsLayout(section => ({ ...section, access: "admin" }));
}

/** The default layout of the screen, changing its "sections" part. */
function givenADataSetsLayout(
    changeSections: (section: LayoutSection) => LayoutSection
): LayoutSettingsRepository {
    const defaults = LayoutSettings.defaults("datasets", undefined);
    const layout = defaults.update(
        defaults.sections.map(section =>
            section.key === "sections" ? changeSections(section) : section
        ),
        []
    );

    return {
        ...getTestRepositories().layoutSettingsRepository,
        get: () => Future.success(layout),
    };
}

/** The layout settings are asked for, and never arrive. */
function givenPermissionsStillLoading(): LayoutSettingsRepository {
    return {
        ...getTestRepositories().layoutSettingsRepository,
        get: () => Future.fromComputation(() => () => {}),
    };
}

/* Rendering and actions */

type DataSetOptions = {
    sections: DataSetSection[];
    combos?: CategoryCombo[];
    layout?: LayoutSettingsRepository;
    admin?: boolean;
};

/** Chooses the data set and waits until all of it has loaded. */
async function openDataSet(options: DataSetOptions) {
    await chooseDataSet(options);
    await waitFor(() => expect(screen.queryByTestId("loading-banner")).not.toBeInTheDocument());
}

/** Opens the screen, as an administrator by default, and chooses the only data set. */
async function chooseDataSet(options: DataSetOptions) {
    const {
        sections,
        combos = [],
        layout = getTestRepositories().layoutSettingsRepository,
        admin = true,
    } = options;
    const dataSet = DataSet.create({
        id: "dataSetId",
        name: "Malaria",
        description: "",
        sections,
        hasRealSections: true,
        dataElementIds: [],
        assignedIndicatorIds: [],
    });
    const compositionRoot = getTestCompositionRoot({
        dataSetRepository: {
            ...getTestRepositories().dataSetRepository,
            getAll: () => Future.success([{ id: dataSet.id, name: dataSet.name }]),
            get: () => Future.success(dataSet),
            getCategoryCombos: ids =>
                Future.success(combos.filter(combo => ids.includes(combo.id))),
        },
        layoutSettingsRepository: layout,
    });

    getReactComponent(
        <MemoryRouter>
            <DataSetsPage />
        </MemoryRouter>,
        {
            compositionRoot,
            currentUser: createUser({
                userGroups: admin ? [{ id: "adminGroupId", name: "Admins" }] : [],
            }),
        }
    );

    await screen.findByRole("option", { name: dataSet.name });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: dataSet.id } });
    await screen.findByRole("heading", { level: 1, name: dataSet.name });
}

function leaveColumnOutOfPrint(column: string) {
    fireEvent.click(screen.getByRole("button", { name: /Print selection/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: column }));
}

function getSection(name: string) {
    return screen.getByTestId(`section-${name}`);
}

function getCategoryCombinations() {
    return screen.getByTestId("section-categoryCombinations");
}

/* Verifications */

function verifySectionCount(section: string, count: number) {
    expect(
        within(getSection(section)).getByText(`Number of Elements in Section: ${count}`)
    ).toBeInTheDocument();
}

function verifyOptions(section: string, options: string[]) {
    const shown = within(getSection(section))
        .getAllByRole("listitem")
        .map(item => item.textContent);
    expect(shown).toEqual(options);
}

function verifySectionColumns(section: string, titles: string[]) {
    const shown = within(getSection(section))
        .getAllByRole("columnheader")
        .map(header => header.textContent);
    expect(shown).toEqual(titles);
}

function verifySectionIsNotShown(section: string) {
    expect(screen.queryByTestId(`section-${section}`)).not.toBeInTheDocument();
}

/** The cells of each row of the category combinations, from top to bottom. */
function verifyCategoryRows(rows: string[][]) {
    const [_titles, ...bodyRows] = within(getCategoryCombinations()).getAllByRole("row");
    const shown = bodyRows.map(row =>
        within(row)
            .getAllByRole("cell")
            .map(cell => cell.textContent)
    );
    expect(shown).toEqual(rows);
}

/** The titles of the category combinations that go on paper. */
function verifyPrintedCategoryColumns(titles: string[]) {
    const headers = within(getCategoryCombinations()).getAllByRole("columnheader");
    expect(printedTexts(headers)).toEqual(titles);
}

/** The cells of each row of the category combinations that go on paper, from top to bottom . */
function verifyPrintedCategoryRows(rows: string[][]) {
    const [_titles, ...bodyRows] = within(getCategoryCombinations()).getAllByRole("row");
    const printed = bodyRows.map(row => printedTexts(within(row).getAllByRole("cell")));
    expect(printed).toEqual(rows);
}

/** The print stylesheet hides what has the "no-print" class. */
function printedTexts(elements: HTMLElement[]): Array<string | null> {
    return elements
        .filter(element => !element.classList.contains("no-print"))
        .map(element => element.textContent);
}

function verifyRowsSpannedBy(combo: string, rows: number) {
    expect(within(getCategoryCombinations()).getByText(combo)).toHaveAttribute(
        "rowspan",
        String(rows)
    );
}
