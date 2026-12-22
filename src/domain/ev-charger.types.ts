import type { ResolvedWidgetConfig } from "../bootstrap/config/Config.ts";
import type { SchemaWidgetConfig } from "../bootstrap/config/ConfigSchema.ts";
import type { SchemaRuntimeConfig } from "../bootstrap/config/ConfigSchemaRuntime.ts";

export type LatLng = { readonly lat: number; readonly lng: number };

export interface Connector {
  readonly type: string;
  readonly powerKw: number | null;
  readonly quantity: number | null;
}

export interface ChargingStation {
  readonly id: number;
  readonly name: string;
  readonly address: string;
  readonly lat: number;
  readonly lng: number;
  readonly connectors: readonly Connector[];
  readonly available: boolean;
  readonly distanceKm: number;
}

export type EVChargerFinderDataConfig = SchemaWidgetConfig["data"];
export type EVChargerFinderConfig = ResolvedWidgetConfig;
export type TranslationsConfig = SchemaWidgetConfig["translations"];
export type ReactEdgeRuntimeConfig = SchemaRuntimeConfig;
export type ReactEdgeRuntimeIntegrations = SchemaRuntimeConfig["integrations"];
export type DistanceUnit = "km";
export interface DistanceOption { readonly value: number; readonly label: string }
export const BASE_RADIUS_KM = [5, 10, 25, 50] as const;
