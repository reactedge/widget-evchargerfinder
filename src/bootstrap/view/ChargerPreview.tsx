import { WIDGET_ID } from "../config/Config.ts";
import { useTranslationState } from "../../state/Translation/useTranslationState.ts";

export function ChargerPreview() {
    const { t } = useTranslationState();
    const title = t("Find a charger near you");

    return (
        <section className={`reactedge-${WIDGET_ID}`} aria-label={title}>
            <p>{t("UK electric vehicle charging")}</p>
            <h2>{title}</h2>
            <p>{t("Search nearby charging points and check connector and power details.")}</p>
        </section>
    );
}
