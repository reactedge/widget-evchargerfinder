import { readPreviewConfig } from "../config/Config.ts";
import { TranslationStateProvider } from "../../state/Translation/TranslationStateProvider.tsx";
import { ChargerPreview } from "./ChargerPreview.tsx";

export function WidgetView({ contract }: { contract: unknown }) {
    const config = readPreviewConfig(contract);
    return (
        <TranslationStateProvider translations={config.translations}>
            <ChargerPreview />
        </TranslationStateProvider>
    );
}
