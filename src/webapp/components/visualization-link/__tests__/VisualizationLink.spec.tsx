import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompositionRoot } from "$/CompositionRoot";
import { getTestCompositionRoot } from "$/tests/getTestCompositionRoot";
import { Future } from "$/domain/entities/generic/Future";
import { getReactComponent } from "$/utils/tests";
import { VisualizationLink } from "$/webapp/components/visualization-link/VisualizationLink";

describe("VisualizationLink", () => {
    afterEach(() => vi.restoreAllMocks());

    it("tells why the table could not be opened, and can be pressed again", async () => {
        silenceConsoleError();
        const openTab = givenABrowserTabOpener();
        const compositionRoot = givenAFailingSave("Conflict");
        renderComponent(compositionRoot);

        clickOnViewTable();

        await verifyNotice("The table could not be opened: Conflict");
        await verifyViewTableIsEnabled();
        expect(openTab).not.toHaveBeenCalled();
    });

    it("shows the quotes of the failure reason as they are", async () => {
        silenceConsoleError();
        const compositionRoot = givenAFailingSave(`Property "name" isn't unique`);
        renderComponent(compositionRoot);

        clickOnViewTable();

        await verifyNotice(`The table could not be opened: Property "name" isn't unique`);
    });
});

/** The component logs the failure that the test provokes. */
function silenceConsoleError() {
    vi.spyOn(console, "error").mockImplementation(() => {});
}

function givenABrowserTabOpener() {
    return vi.spyOn(window, "open").mockReturnValue(null);
}

function givenAFailingSave(reason: string) {
    return getTestCompositionRoot({
        visualizationRepository: { save: () => Future.error(new Error(reason)) },
    });
}

function renderComponent(compositionRoot: CompositionRoot) {
    getReactComponent(
        <VisualizationLink
            source={{ kind: "programIndicator", id: "pi1", name: "Program indicator" }}
        />,
        { compositionRoot }
    );
}

function getViewTableButton() {
    return screen.getByRole("button", { name: "View Table" });
}

function clickOnViewTable() {
    fireEvent.click(getViewTableButton());
}

async function verifyNotice(message: string) {
    expect(await screen.findByText(message)).toBeInTheDocument();
}

async function verifyViewTableIsEnabled() {
    await waitFor(() => expect(getViewTableButton()).toBeEnabled());
}
