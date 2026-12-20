import type { PreviewProps } from "../../../api/types/ssr.js";
import { WIDGET_ID } from "../config/Config.ts";
import { parseConfig } from "../config/ConfigSchema.ts";

export function WidgetComponent({ contract }: PreviewProps) {
    const { translations } = parseConfig(contract);
    const t = (text: string) => translations?.[text] ?? text;
    const title = t("Find a charger near you");

    return (
        <section className={`reactedge-${WIDGET_ID}`} aria-label={title}>
            <p>{t("UK electric vehicle charging")}</p>
            <h2>{title}</h2>
            <p>{t("Search nearby charging points and check connector and power details.")}</p>
        </section>
    );
}
