import { MemoryRouter } from "react-router-dom";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getTestCompositionRoot } from "$/tests/getTestCompositionRoot";
import { getTestRepositories } from "$/data/repositories/testRepositories";
import { Future } from "$/domain/entities/generic/Future";
import { Program } from "$/domain/entities/Program";
import { ProgramRepository } from "$/domain/repositories/ProgramRepository";
import { getReactComponent } from "$/utils/tests";
import { ProgramsPage } from "$/webapp/pages/programs/ProgramsPage";

describe("Programs", () => {
    it("says which parts of a program could not be loaded, and why", async () => {
        const repository = givenAProgramRepository({
            getRules: () => Future.error(new Error("HTTP 500")),
            getEventResources: () => Future.error(new Error("")),
        });

        await openProgram(repository);

        verifyLoadErrors(["Program Rules: HTTP 500", "Resources: Unknown error"]);
    });

    it("shows no load error when the whole program loads", async () => {
        await openProgram(givenAProgramRepository());

        verifyNoLoadErrors();
    });
});

/* Preconditions */

const program: Program = {
    id: "programId",
    name: "Malaria",
    description: "",
    stageIds: [],
    attributeValues: [],
    canReadData: true,
};

/** A repository with one program, whose parts load empty unless told otherwise. */
function givenAProgramRepository(parts: Partial<ProgramRepository> = {}): ProgramRepository {
    return {
        ...getTestRepositories().programRepository,
        getAll: () => Future.success([program]),
        ...parts,
    };
}

/* Rendering and actions */

/** Opens the screen and chooses the only program. */
async function openProgram(programRepository: ProgramRepository) {
    getReactComponent(
        <MemoryRouter>
            <ProgramsPage />
        </MemoryRouter>,
        { compositionRoot: getTestCompositionRoot({ programRepository }) }
    );

    await screen.findByRole("option", { name: program.name });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: program.id } });
    await screen.findByRole("heading", { level: 1, name: program.name });
    await waitFor(() => expect(screen.queryByTestId("loading-banner")).not.toBeInTheDocument());
}

/* Verifications */

function verifyLoadErrors(errors: string[]) {
    expect(screen.getByText("Some sections could not be loaded")).toBeInTheDocument();
    const shown = within(screen.getByTestId("load-errors"))
        .getAllByRole("listitem")
        .map(item => item.textContent);
    expect(shown).toEqual(errors);
}

function verifyNoLoadErrors() {
    expect(screen.queryByTestId("load-errors")).not.toBeInTheDocument();
}
