import { AppSettings } from "$/domain/entities/AppSettings";
import { FutureData } from "$/domain/entities/generic/Future";
import { HealthService } from "$/domain/entities/HealthService";
import { HealthServiceRepository } from "$/domain/repositories/HealthServiceRepository";
import { getConfiguredHealthServices } from "./getConfiguredHealthServices";

export class GetHealthServicesUseCase {
    constructor(private healthServiceRepository: HealthServiceRepository) {}

    execute(settings: AppSettings): FutureData<HealthService[]> {
        return getConfiguredHealthServices(settings, this.healthServiceRepository);
    }
}
