import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { readPreviewConfig, readWidgetConfig } from "../src/bootstrap/config/Config.ts";
import { renderHtml } from "../src/bootstrap/ssr/render.tsx";
import { parseConfig } from "../src/bootstrap/config/ConfigSchema.ts";
import { parseRuntimeConfig } from "../src/bootstrap/config/ConfigSchemaRuntime.ts";

test("contracts configure the service base URL and widget map defaults", () => {
  const contract = JSON.parse(readFileSync(new URL("../public/default.json", import.meta.url), "utf8"));
  const runtime = JSON.parse(readFileSync(new URL("../public/reactedge-runtime.json", import.meta.url), "utf8"));
  const config = parseConfig(contract);
  const integrations = parseRuntimeConfig(runtime).integrations;

  assert.deepEqual(config.data.defaultCenter, { lat: 52.3555, lng: -1.1743 });
  assert.deepEqual(contract.integration.requires, ["evchargerfinderApi"]);
  assert.equal(integrations.evchargerfinderApi.api, "http://localhost:4182");
});

test("runtime validation requires a valid ReactEdge service URL", () => {
  assert.throws(() => parseRuntimeConfig({ integrations: { evchargerfinderApi: { api: "bad url" } } }));
});

const previewContract = {
  integration: { requires: ["evchargerfinderApi"] },
  translations: { "Find a charger near you": "Trouver une borne à proximité" },
};
const service = { api: "https://charging.example.org/api" };
const hostRuntime = {
  integrations: { evchargerfinderApi: service, unrelated: {} },
  context: { store: "other" },
};

test("preview and browser share frozen defaults and only the browser resolves the charging service", () => {
  const preview = readPreviewConfig(previewContract);
  const browser = readWidgetConfig(previewContract, hostRuntime);
  assert.ok(Object.isFrozen(preview) && Object.isFrozen(browser));
  assert.deepEqual(preview, {
    ...previewContract,
    data: { defaultCenter: { lat: 52.3555, lng: -1.1743 }, zoom: 6 },
  });
  assert.equal("integrations" in preview, false);
  assert.deepEqual(browser, { ...preview, integrations: { evchargerfinderApi: service } });
});

test("both readers reject invalid map data and require exactly one charging service declaration", () => {
  for (const requires of [undefined, [], ["other"], ["evchargerfinderApi", "evchargerfinderApi"]]) {
    const input = { integration: { requires } };
    assert.throws(() => readPreviewConfig(input), /requires/);
    assert.throws(() => readWidgetConfig(input, hostRuntime), /requires/);
  }
  for (const input of [{}, { ...previewContract, data: { zoom: 0 } }]) {
    assert.throws(() => readPreviewConfig(input));
    assert.throws(() => readWidgetConfig(input, hostRuntime));
  }
});

test("browser configuration requires a runtime with an HTTP or HTTPS service URL", () => {
  assert.throws(() => readWidgetConfig(previewContract, undefined));
  assert.throws(() => readWidgetConfig(previewContract, { integrations: {} }));
  for (const api of [undefined, "", "/api", "bad url", "ftp://charging.example.org"]) {
    const runtime = { integrations: { evchargerfinderApi: { api } } };
    assert.throws(() => readWidgetConfig(previewContract, runtime), /api/);
  }
});

test("SSR translates the heading and accessible name and retains untranslated copy without runtime", () => {
  const html = renderHtml(previewContract);
  assert.match(html, /aria-label="Trouver une borne à proximité"/);
  assert.match(html, /<h2>Trouver une borne à proximité<\/h2>/);
  assert.match(html, /UK electric vehicle charging/);
  assert.doesNotMatch(html, /<script|charging\.example\.org/);
});
