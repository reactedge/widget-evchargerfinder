import { renderToString } from "react-dom/server";
import { WidgetComponent } from "./WidgetComponent.tsx";

export function renderHtml(contract: unknown): string {
    return renderToString(<WidgetComponent contract={contract} />);
}
