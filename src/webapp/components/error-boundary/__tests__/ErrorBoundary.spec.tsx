import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "$/webapp/components/error-boundary/ErrorBoundary";

describe("ErrorBoundary", () => {
    afterEach(() => vi.restoreAllMocks());

    it("shows its content when nothing fails", () => {
        renderPage(<ErrorBoundary>Content</ErrorBoundary>);

        verifyShown("Content");
    });

    it("shows a message instead of what fails, and leaves the rest alone", () => {
        givenASilentConsole();

        renderPage(
            <>
                <p>Sibling</p>
                <ErrorBoundary>
                    <BrokenContent />
                </ErrorBoundary>
            </>
        );

        verifyShown("Something went wrong");
        verifyShown("Sibling");
    });
});

/* Preconditions */

const BrokenContent = (): React.ReactElement => {
    throw new Error("Broken");
};

/** Keeps out of the output what React and the boundary log. jsdom still reports the error. */
function givenASilentConsole() {
    vi.spyOn(console, "error").mockImplementation(() => {});
}

/* Rendering and actions */

function renderPage(page: React.ReactElement) {
    render(page);
}

/* Verifications */

function verifyShown(text: string) {
    expect(screen.getByText(text)).toBeInTheDocument();
}
