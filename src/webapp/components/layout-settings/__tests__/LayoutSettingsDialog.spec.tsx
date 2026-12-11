import {
    anything,
    capture,
    fnmock,
    imock,
    instance,
    verify,
    when,
} from "@johanblumenberg/ts-mockito";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CompositionRoot } from "$/CompositionRoot";
import { getTestCompositionRoot } from "$/tests/getTestCompositionRoot";
import { Future } from "$/domain/entities/generic/Future";
import { Access, LayoutSettings } from "$/domain/entities/LayoutSettings";
import { LayoutSettingsRepository } from "$/domain/repositories/LayoutSettingsRepository";
import { Id, NamedRef } from "$/domain/entities/Ref";
import { getReactComponent } from "$/utils/tests";
import { LayoutSettingsDialog } from "$/webapp/components/layout-settings/LayoutSettingsDialog";

const unknownGroupWarning = "All UID's must be a valid userGroup";
const basicsRow = "Data Elements or Indicators - Basics";

describe("LayoutSettingsDialog", () => {
    it("lists sections and their columns with the stored groups, by name", async () => {
        const { compositionRoot } = givenUserGroups([{ id: "LjRqO9XzQPs", name: "Stored group" }]);
        renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });

        await verifySelectedGroups(["Stored group"]);
        verifyListed("Data Elements or Indicators - Basics");
        verifyListed("Name");
    });

    it("shows a stored group missing on the instance by its id", async () => {
        const { compositionRoot } = givenUserGroups([]);
        renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });

        await verifySelectedGroups(["LjRqO9XzQPs (not found)"]);
    });

    it("allows restoring the stored groups only after a change", async () => {
        const { compositionRoot } = givenUserGroups([{ id: "LjRqO9XzQPs", name: "Stored group" }]);
        renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });
        await verifySelectedGroups(["Stored group"]);
        verifyRestoreIsNotAllowed();

        removeGroup("Stored group");
        verifyRestoreIsAllowed();
        await verifySelectedGroups([]);
        restoreChanges();

        await verifySelectedGroups(["Stored group"]);
        verifyRestoreIsNotAllowed();
    });

    it("applies without saving when nothing changed", async () => {
        const { compositionRoot, layouts } = givenUserGroups([]);
        const { onApplied } = renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });

        applyChanges();

        await verifyChangesApplied(onApplied);
        verifyNothingSaved(layouts);
    });

    it("rejects unknown groups, and removes the warning when the groups are edited", async () => {
        const { compositionRoot, layouts } = givenUserGroups([{ id: "known", name: "New group" }]);
        renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });

        await chooseGroup("New group");
        applyChanges();

        await verifyWarning(unknownGroupWarning);
        verifyNothingSaved(layouts);

        removeGroup("LjRqO9XzQPs (not found)");

        verifyNoWarning(unknownGroupWarning);
    });

    it("hides a row from everyone, admins included, when Admin is unchecked", async () => {
        const { compositionRoot, layouts } = givenUserGroups([
            { id: "LjRqO9XzQPs", name: "Group" },
        ]);
        const { onApplied } = renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });
        await verifySelectedGroups(["Group"]);

        toggleAccess(basicsRow, "Admin");

        verifyChecked(basicsRow, { admin: false, advanced: false, normal: false });
        applyChanges();
        await verifyChangesApplied(onApplied);
        verifySavedAccess(layouts, "objectsBasics", "nobody");
    });

    it("checks Admin and Advanced User when Normal User is checked", async () => {
        const { compositionRoot } = givenUserGroups([]);
        renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });
        toggleAccess(basicsRow, "Admin");

        toggleAccess(basicsRow, "Normal User");

        verifyChecked(basicsRow, { admin: true, advanced: true, normal: true });
    });

    it("saves the chosen groups and applies the changes", async () => {
        const { compositionRoot, layouts } = givenUserGroups([
            { id: "LjRqO9XzQPs", name: "Stored group" },
            { id: "known", name: "New group" },
        ]);
        const { onApplied } = renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });

        await chooseGroup("New group");
        applyChanges();

        await verifyChangesApplied(onApplied);
        verifySavedGroups(layouts, ["LjRqO9XzQPs", "known"]);
    });
});

/* Preconditions */

function givenUserGroups(groups: NamedRef[]) {
    const layouts = imock<LayoutSettingsRepository>();
    when(layouts.get(anything())).thenReturn(Future.success(undefined));
    when(layouts.save(anything())).thenReturn(Future.success(undefined));
    const compositionRoot = getTestCompositionRoot({
        layoutSettingsRepository: instance(layouts),
        userGroupRepository: {
            getAll: () => Future.success(groups),
            exists: () => Future.success(true),
        },
    });

    return { compositionRoot, layouts };
}

/* Rendering and actions */

/** The dialog of the Search screen, with the stored advanced user group. */
function renderDialog(compositionRoot: CompositionRoot, { storedGroup }: { storedGroup: Id }) {
    const onApplied = fnmock<() => void>();
    getReactComponent(
        <LayoutSettingsDialog
            settings={LayoutSettings.defaults("search", storedGroup)}
            onClose={() => {}}
            onApplied={instance(onApplied)}
        />,
        { compositionRoot }
    );

    return { onApplied };
}

async function chooseGroup(name: string) {
    const select = await screen.findByTestId("advanced-user-groups");
    fireEvent.click(within(select).getByTestId(/input$/));
    fireEvent.click(await screen.findByText(name));
}

function removeGroup(name: string) {
    const chip = within(screen.getByTestId("advanced-user-groups")).getByText(name);
    // eslint-disable-next-line testing-library/no-node-access
    const remove = chip.closest("[data-test$='chip']")?.querySelector("[data-test$='remove']");
    if (!remove) throw new Error(`No remove button for ${name}`);
    fireEvent.click(remove);
}

function toggleAccess(row: string, audience: string) {
    fireEvent.click(getAccessCheckbox(row, audience));
}

function getAccessCheckbox(row: string, audience: string) {
    return screen.getByRole<HTMLInputElement>("checkbox", { name: `${row} - ${audience}` });
}

function applyChanges() {
    fireEvent.click(screen.getByRole("button", { name: "Apply changes" }));
}

function restoreChanges() {
    fireEvent.click(getRestoreButton());
}

function getRestoreButton() {
    return screen.getByRole("button", { name: "Restore changes" });
}

/* Verifications */

/** The chips of the selected groups, by name, once the groups have loaded. */
async function verifySelectedGroups(names: string[]) {
    const select = await screen.findByTestId("advanced-user-groups");
    await waitFor(() => expect(select).not.toHaveTextContent("Loading"));
    const chips = within(select).queryAllByTestId(/chip$/);
    expect(chips.map(chip => chip.textContent)).toEqual(names);
}

function verifyListed(text: string) {
    expect(screen.getAllByText(text).length).toBeGreaterThan(0);
}

function verifyRestoreIsAllowed() {
    expect(getRestoreButton()).toBeEnabled();
}

function verifyRestoreIsNotAllowed() {
    expect(getRestoreButton()).toBeDisabled();
}

async function verifyWarning(message: string) {
    expect(await screen.findByText(message)).toBeInTheDocument();
}

function verifyNoWarning(message: string) {
    expect(screen.queryByText(message)).not.toBeInTheDocument();
}

async function verifyChangesApplied(onApplied: () => void) {
    await waitFor(() => verify(onApplied()).called());
}

function verifyNothingSaved(layouts: LayoutSettingsRepository) {
    verify(layouts.save(anything())).never();
}

function verifyChecked(
    row: string,
    expected: { admin: boolean; advanced: boolean; normal: boolean }
) {
    expect({
        admin: getAccessCheckbox(row, "Admin").checked,
        advanced: getAccessCheckbox(row, "Advanced User").checked,
        normal: getAccessCheckbox(row, "Normal User").checked,
    }).toEqual(expected);
}

function verifySavedAccess(layouts: LayoutSettingsRepository, sectionKey: string, access: Access) {
    verify(layouts.save(anything())).once();
    const saved = capture(layouts.save).first()[0];
    expect(saved.sections.find(section => section.key === sectionKey)?.access).toBe(access);
}

function verifySavedGroups(layouts: LayoutSettingsRepository, ids: Id[]) {
    verify(layouts.save(anything())).once();
    expect(capture(layouts.save).first()[0].advancedUserGroupIds).toEqual(ids);
}
