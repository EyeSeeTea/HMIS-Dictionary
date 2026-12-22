import React from "react";
import { Button } from "@dhis2/ui";
import { IconLaunch16 } from "@dhis2/ui-icons";
import { useSnackbar } from "@eyeseetea/d2-ui-components";
import { IndicatorVisualizationSource } from "$/domain/entities/IndicatorVisualization";
import i18n from "$/utils/i18n";
import { useAppContext } from "$/webapp/contexts/app-context";

export type VisualizationLinkProps = {
    source: IndicatorVisualizationSource;
    /** A button (Search) or a link (the tables of Programs). */
    variant?: "button" | "link";
};

/** Creates (or updates) a pivot table for the indicator and opens it in the Data Visualizer. */
export const VisualizationLink: React.FC<VisualizationLinkProps> = React.memo(
    ({ source, variant = "button" }) => {
        const { compositionRoot, baseUrl, settings } = useAppContext();
        const snackbar = useSnackbar();
        const [saving, setSaving] = React.useState(false);

        const open = () => {
            setSaving(true);

            compositionRoot.visualizations.save.execute(source, settings).run(
                id => {
                    setSaving(false);
                    window.open(`${baseUrl}/dhis-web-data-visualizer/index.html#/${id}`, "_blank");
                },
                error => {
                    setSaving(false);
                    console.error(error);
                    snackbar.error(
                        i18n.t("The table could not be opened: {{message}}", {
                            message: error.message,
                            nsSeparator: false,
                            // React escapes the text: doing it here too would show "&quot;"
                            interpolation: { escapeValue: false },
                        })
                    );
                }
            );
        };

        if (variant === "link") {
            return (
                <a
                    href="#view-table"
                    className="no-print"
                    aria-disabled={saving}
                    onClick={event => {
                        event.preventDefault();
                        if (!saving) open();
                    }}
                >
                    <span role="img" aria-label={i18n.t("View Table")}>
                        <IconLaunch16 />
                    </span>
                </a>
            );
        }

        return (
            <span className="no-print">
                <Button
                    small
                    secondary
                    disabled={saving}
                    icon={<IconLaunch16 />}
                    onClick={open}
                    title={i18n.t("View Table")}
                    dataTest="visualization-link"
                />
            </span>
        );
    }
);
