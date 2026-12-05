import { MemoryRouter } from "react-router-dom";
import { RenderResult, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { createUser } from "$/domain/entities/__tests__/userFixtures";
import { getReactComponent } from "$/utils/tests";
import { SideMenu } from "$/webapp/components/side-menu/SideMenu";

describe("SideMenu", () => {
    it("shows an administrator every screen, in order", () => {
        renderMenu({ admin: true });

        verifyItems(["Search", "Dossiers", "Programs", "Data Sets", "Indicators", "Admin"]);
    });

    it("does not offer Admin to users who are not administrators", () => {
        renderMenu({ admin: false });

        verifyItems(["Search", "Dossiers", "Programs", "Data Sets", "Indicators"]);
    });

    it("does not offer Dossiers without a health service group set", () => {
        renderMenu({ admin: true, hasHealthServiceGroupSet: false });

        verifyItems(["Search", "Programs", "Data Sets", "Indicators", "Admin"]);
    });

    it.each([
        ["Search", "/search"],
        ["Dossiers", "/dossiers"],
        ["Programs", "/dossierPrograms"],
        ["Data Sets", "/datasets"],
        ["Indicators", "/dossierIndicators"],
        ["Admin", "/admin"],
    ])("links %s to %s", (item, path) => {
        renderMenu({ admin: true });

        verifyLink(item, path);
    });

    it.each([
        ["Data Sets", "/datasets"],
        ["Dossiers", "/dossiers/editor"],
    ])("highlights only %s on %s", (item, path) => {
        const view = renderMenu({ admin: true, path });

        verifyCurrentItem(item);
        verifyHighlightedItems(view, [item]);
    });
});

/* Rendering and actions */

function renderMenu(options: {
    admin: boolean;
    hasHealthServiceGroupSet?: boolean;
    path?: string;
}) {
    const { admin, hasHealthServiceGroupSet = true, path = "/search" } = options;
    const adminGroup = { id: "adminGroupId", name: "Admins" };

    return getReactComponent(
        <MemoryRouter initialEntries={[path]}>
            <SideMenu />
        </MemoryRouter>,
        {
            currentUser: createUser({ userGroups: admin ? [adminGroup] : [] }),
            settings: createSettings({
                adminGroup,
                healthServiceGroupSet: hasHealthServiceGroupSet
                    ? { id: "groupSetId", name: "Services" }
                    : undefined,
            }),
        }
    );
}

/* Verifications */

function verifyItems(items: string[]) {
    const shown = screen.getAllByRole("link").map(link => link.textContent);
    expect(shown).toEqual(items);
}

function verifyLink(item: string, path: string) {
    expect(screen.getByRole("link", { name: item })).toHaveAttribute("href", path);
}

/** What assistive technology announces as the open screen. */
function verifyCurrentItem(item: string) {
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent(item);
}

/** What is seen: the highlight is only a css class of the menu item. */
function verifyHighlightedItems(view: RenderResult, items: string[]) {
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const highlighted = Array.from(view.container.querySelectorAll("li.active"));
    expect(highlighted.map(item => item.textContent)).toEqual(items);
}
