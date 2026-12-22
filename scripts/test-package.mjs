import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { checkNpmPackage } from "../../../packages/widget-build/shared-resources/widget-preset/testNpmPackage.mjs";
import { WidgetComponent } from "../dist/npm/ssr.js";

const id = checkNpmPackage({ css: false });
const contract = JSON.parse(readFileSync("public/default.json", "utf8"));
const html = renderToStaticMarkup(createElement(WidgetComponent, { contract }));
assert.ok(html.includes(`reactedge-${id}`));
assert.ok(html.includes("Find a charger near you"));

const translated = renderToStaticMarkup(createElement(WidgetComponent, {
  contract: { ...contract, translations: { "Find a charger near you": "Trouver une borne à proximité" } },
}));
assert.match(translated, /aria-label="Trouver une borne à proximité"/);
assert.match(translated, /<h2>Trouver une borne à proximité<\/h2>/);
assert.match(translated, /UK electric vehicle charging/);
assert.throws(() => renderToStaticMarkup(createElement(WidgetComponent, {
  contract: { ...contract, integration: { requires: [] } },
})), /requires/);
