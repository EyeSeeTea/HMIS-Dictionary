import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, Mock, vi } from "vitest";
import { CompositionRoot } from "$/CompositionRoot";
import { getTestCompositionRoot } from "$/tests/getTestCompositionRoot";
import { Future } from "$/domain/entities/generic/Future";
import { LayoutSettings } from "$/domain/entities/LayoutSettings";
import { Id } from "$/domain/entities/Ref";
import { getReactComponent } from "$/utils/tests";
import { LayoutSettingsDialog } from "$/webapp/components/layout-settings/LayoutSettingsDialog";

const unknownGroupWarning = "All UID's must be a valid userGroup";

describe("LayoutSettingsDialog", () => {
    it("lists sections and their columns with the stored groups, by name", async () => {
        const { compositionRoot } = givenUserGroups(["LjRqO9XzQPs"]);
        renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });

        await verifySelectedGroups(["Group LjRqO9XzQPs"]);
        verifyListed("Data Elements or Indicators - Basics");
        verifyListed("Name");
    });

    it("shows a stored group missing on the instance by its id", async () => {
        const { compositionRoot } = givenUserGroups([]);
        renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });

        await verifySelectedGroups(["LjRqO9XzQPs (not found)"]);
    });

    it("allows restoring the stored groups only after a change", async () => {
        const { compositionRoot } = givenUserGroups(["LjRqO9XzQPs"]);
        renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });
        await verifySelectedGroups(["Group LjRqO9XzQPs"]);
        verifyRestoreIsNotAllowed();

        removeGroup("Group LjRqO9XzQPs");
        verifyRestoreIsAllowed();
        await verifySelectedGroups([]);
        restoreChanges();

        await verifySelectedGroups(["Group LjRqO9XzQPs"]);
        verifyRestoreIsNotAllowed();
    });

    it("applies without saving when nothing changed", async () => {
        const { compositionRoot, save } = givenUserGroups([]);
        const { onApplied } = renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });

        applyChanges();

        await verifyChangesApplied(onApplied);
        verifyNothingSaved(save);
    });

    it("rejects unknown groups, and removes the warning when the groups are edited", async () => {
        const { compositionRoot, save } = givenUserGroups(["known"]);
        renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });

        await chooseGroup("Group known");
        applyChanges();

        await verifyWarning(unknownGroupWarning);
        verifyNothingSaved(save);

        removeGroup("LjRqO9XzQPs (not found)");

        verifyNoWarning(unknownGroupWarning);
    });

    it("saves the chosen groups and applies the changes", async () => {
        const { compositionRoot, save } = givenUserGroups(["LjRqO9XzQPs", "known"]);
        const { onApplied } = renderDialog(compositionRoot, { storedGroup: "LjRqO9XzQPs" });

        await chooseGroup("Group known");
        applyChanges();

        await verifyChangesApplied(onApplied);
        verifySavedGroups(save, ["LjRqO9XzQPs", "known"]);
    });
});

/* Preconditions */

/** The user groups of the instance, each one named "Group <id>". */
function givenUserGroups(ids: Id[]) {
    const save = vi.fn((_settings: LayoutSettings) => Future.success<Error, void>(undefined));
    const compositionRoot = getTestCompositionRoot({
        layoutSettingsRepository: { get: () => Future.success(undefined), save },
        userGroupRepository: {
            getAll: () => Future.success(ids.map(id => ({ id, name: `Group ${id}` }))),
            exists: () => Future.success(true),
        },
    });

    return { compositionRoot, save };
}

/* Rendering and actions */

/** The dialog of the Search screen, with the stored advanced user group. */
function renderDialog(compositionRoot: CompositionRoot, { storedGroup }: { storedGroup: Id }) {
    const onApplied = vi.fn();
    getReactComponent(
        <LayoutSettingsDialog
            settings={LayoutSettings.defaults("search", storedGroup)}
            onClose={() => {}}
            onApplied={onApplied}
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

async function verifyChangesApplied(onApplied: Mock) {
    await waitFor(() => expect(onApplied).toHaveBeenCalled());
}

function verifyNothingSaved(save: ReturnType<typeof givenUserGroups>["save"]) {
    expect(save).not.toHaveBeenCalled();
}

function verifySavedGroups(save: ReturnType<typeof givenUserGroups>["save"], ids: Id[]) {
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0]?.[0].advancedUserGroupIds).toEqual(ids);
}
