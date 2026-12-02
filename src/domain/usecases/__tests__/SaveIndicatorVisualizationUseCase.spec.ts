import { anything, capture, imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { UserGroupRepository } from "$/domain/repositories/UserGroupRepository";
import { VisualizationRepository } from "$/domain/repositories/VisualizationRepository";
import { SaveIndicatorVisualizationUseCase } from "$/domain/usecases/SaveIndicatorVisualizationUseCase";
import { success } from "./useCaseFixtures";

const source = { kind: "programIndicator", id: "pi1", name: "Program indicator" } as const;

describe("SaveIndicatorVisualizationUseCase", () => {
    it("shares it with all users only if the group exists", async () => {
        const { useCase, visualizations } = givenSharingGroup(false);

        const id = await useCase
            .execute(source, givenSettingsWithSharingGroup("everyone"))
            .toPromise();

        expect(id).toBe("uid");
        expect(capture(visualizations.save).first()[0].allUsersGroupId).toBeUndefined();
    });

    it("shares it with the group chosen in Admin", async () => {
        const { useCase, groups, visualizations } = givenSharingGroup(true);
        const settings = givenSettingsWithSharingGroup("everyone");

        await useCase.execute(source, settings).toPromise();

        verify(groups.exists("everyone")).called();
        expect(capture(visualizations.save).first()[0].allUsersGroupId).toBe("everyone");
    });
});

function givenSettingsWithSharingGroup(allUsersGroup: string) {
    const { metadataIds } = createSettings();
    return createSettings({ metadataIds: { ...metadataIds, allUsersGroup } });
}

function givenSharingGroup(exists: boolean) {
    const groups = imock<UserGroupRepository>();
    when(groups.exists(anything())).thenReturn(success(exists));
    const visualizations = imock<VisualizationRepository>();
    when(visualizations.save(anything())).thenReturn(success("uid"));
    return {
        useCase: new SaveIndicatorVisualizationUseCase(instance(groups), instance(visualizations)),
        groups,
        visualizations,
    };
}
