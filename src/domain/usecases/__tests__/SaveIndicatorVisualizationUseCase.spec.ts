import { defaultMetadataIds } from "$/domain/entities/MetadataIds";
import { describe, expect, it, vi } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { IndicatorVisualization } from "$/domain/entities/IndicatorVisualization";
import { UserGroupRepository } from "$/domain/repositories/UserGroupRepository";
import { VisualizationRepository } from "$/domain/repositories/VisualizationRepository";
import { SaveIndicatorVisualizationUseCase } from "$/domain/usecases/SaveIndicatorVisualizationUseCase";
import { fake, success } from "./useCaseFixtures";

const settings = createSettings();
const source = { kind: "programIndicator", id: "pi1", name: "Program indicator" } as const;

describe("SaveIndicatorVisualizationUseCase", () => {
    it("shares it with all users only if the group exists", async () => {
        const save = vi.fn((_visualization: IndicatorVisualization) => success("uid"));
        const useCase = new SaveIndicatorVisualizationUseCase(
            fake<UserGroupRepository>({ exists: () => success(false) }),
            fake<VisualizationRepository>({ save })
        );

        const id = await useCase.execute(source, createSettings()).toPromise();

        expect(id).toBe("uid");
        expect(save.mock.calls[0]?.[0].allUsersGroupId).toBeUndefined();
    });

    it("shares it with the group chosen in Admin", async () => {
        const exists = vi.fn((_id: string) => success(true));
        const save = vi.fn((_visualization: IndicatorVisualization) => success("uid"));
        const useCase = new SaveIndicatorVisualizationUseCase(
            fake<UserGroupRepository>({ exists }),
            fake<VisualizationRepository>({ save })
        );
        const settings = createSettings({
            metadataIds: { ...defaultMetadataIds, allUsersGroup: "everyone" },
        });

        await useCase.execute(source, settings).toPromise();

        expect(exists).toHaveBeenCalledWith("everyone");
        expect(save.mock.calls[0]?.[0].allUsersGroupId).toBe("everyone");
    });
});
