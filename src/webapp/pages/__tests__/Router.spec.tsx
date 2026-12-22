import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { createUser } from "$/domain/entities/__tests__/userFixtures";
import { getReactComponent } from "$/utils/tests";
import { Router } from "$/webapp/pages/Router";

describe("Router", () => {
    it.each([
        ["/search", "Search"],
        ["/dossiers", "Dossiers"],
        ["/dossiers/editor", "Dossiers"],
        ["/dossierPrograms", "Programs"],
        ["/datasets", "Data Sets"],
        ["/dossierIndicators", "Indicators"],
        ["/admin", "Admin"],
    ])("opens %s on the %s screen", (path, title) => {
        openApp(path, { admin: true });

        verifyOpenScreen(path, title);
    });

    it.each(["/", "/nowhere"])("sends %s, which has no screen, to Search", path => {
        openApp(path, { admin: true });

        verifyOpenScreen("/search", "Search");
    });

    it.each(["/admin", "/dossiers/editor"])(
        "sends users who are not administrators from %s to Search",
        path => {
            openApp(path, { admin: false });

            verifyOpenScreen("/search", "Search");
        }
    );

    it("lets users who are not administrators read the dossiers", () => {
        openApp("/dossiers", { admin: false });

        verifyOpenScreen("/dossiers", "Dossiers");
    });

    it.each(["/dossiers", "/dossiers/editor"])(
        "sends %s to Search without a health service group set",
        path => {
            openApp(path, { admin: true, hasHealthServiceGroupSet: false });

            verifyOpenScreen("/search", "Search");
        }
    );
});

/* Rendering and actions */

function openApp(path: string, options: { admin: boolean; hasHealthServiceGroupSet?: boolean }) {
    const { admin, hasHealthServiceGroupSet = true } = options;
    const adminGroup = { id: "adminGroupId", name: "Admins" };
    window.location.hash = path;

    getReactComponent(<Router />, {
        currentUser: createUser({ userGroups: admin ? [adminGroup] : [] }),
        settings: createSettings({
            adminGroup,
            healthServiceGroupSet: hasHealthServiceGroupSet
                ? { id: "groupSetId", name: "Services" }
                : undefined,
        }),
    });
}

/* Verifications */

function verifyOpenScreen(path: string, title: string) {
    expect(window.location.hash).toBe(`#${path}`);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
}
