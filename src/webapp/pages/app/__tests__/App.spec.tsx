import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CompositionRoot } from "$/CompositionRoot";
import { getTestRepositories } from "$/data/repositories/testRepositories";
import { Future } from "$/domain/entities/generic/Future";
import { getTestCompositionRoot } from "$/tests/getTestCompositionRoot";
import { App } from "$/webapp/pages/app/App";

describe("App", () => {
    it("explains why it could not start", async () => {
        renderApp(givenSettingsThatCannotBeRead("Query failed"));

        await verifyNotice("The app could not be loaded", "Query failed");
    });
});

function givenSettingsThatCannotBeRead(reason: string): CompositionRoot {
    return getTestCompositionRoot({
        appSettingsRepository: {
            ...getTestRepositories().appSettingsRepository,
            get: () => Future.error(new Error(reason)),
        },
    });
}

function renderApp(compositionRoot: CompositionRoot) {
    render(<App compositionRoot={compositionRoot} baseUrl="http://dhis2.test" locale="en" />);
}

async function verifyNotice(title: string, reason: string) {
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.getByText(reason)).toBeInTheDocument();
}
