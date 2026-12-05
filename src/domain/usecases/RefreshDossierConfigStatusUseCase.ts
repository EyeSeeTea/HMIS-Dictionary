import { AppSettings } from "$/domain/entities/AppSettings";
import { DossierConfigStatus } from "$/domain/entities/DossierConfigStatus";
import { Future, FutureData } from "$/domain/entities/generic/Future";
import { AppSettingsRepository } from "$/domain/repositories/AppSettingsRepository";
import { AttributeRepository } from "$/domain/repositories/AttributeRepository";
import { HealthServiceRepository } from "$/domain/repositories/HealthServiceRepository";
import { getConfiguredHealthServices } from "./getConfiguredHealthServices";

export type DossierConfigStatusResult = { status: DossierConfigStatus; changed: boolean };

export class RefreshDossierConfigStatusUseCase {
    constructor(
        private appSettingsRepository: AppSettingsRepository,
        private attributeRepository: AttributeRepository,
        private healthServiceRepository: HealthServiceRepository
    ) {}

    execute(settings: AppSettings): FutureData<DossierConfigStatusResult> {
        return Future.joinObj({
            attributes: this.attributeRepository.getAll(),
            healthServices: getConfiguredHealthServices(settings, this.healthServiceRepository),
        }).flatMap(({ attributes, healthServices }) => {
            const status = DossierConfigStatus.build(settings, healthServices, attributes);
            const isComplete = status.isComplete();

            if (isComplete === settings.dossierConfigComplete)
                return Future.success<Error, DossierConfigStatusResult>({ status, changed: false });

            return this.appSettingsRepository
                .update({ dossierConfigComplete: isComplete })
                .map(() => ({ status, changed: true }));
        });
    }
}
