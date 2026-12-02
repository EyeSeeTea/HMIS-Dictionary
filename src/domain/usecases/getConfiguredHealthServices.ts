import { AppSettings } from "$/domain/entities/AppSettings";
import { Future, FutureData } from "$/domain/entities/generic/Future";
import { HealthService } from "$/domain/entities/HealthService";
import { HealthServiceRepository } from "$/domain/repositories/HealthServiceRepository";

export function getConfiguredHealthServices(
    settings: AppSettings,
    repository: HealthServiceRepository
): FutureData<HealthService[]> {
    const { healthServiceGroupSet } = settings;

    return healthServiceGroupSet
        ? repository.getHealthServices(healthServiceGroupSet.id)
        : Future.success([]);
}
