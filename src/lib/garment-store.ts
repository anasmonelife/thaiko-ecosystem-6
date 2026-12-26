// Garment models are kept in this browser for now. Every read and write goes
// through this file, so moving to database tables later changes only this file.
import { useSyncExternalStore } from "react";

import type { GarmentModel } from "./garment-models";
import { sampleModels } from "./garment-sample-data";

const STORAGE_KEY = "thaiko.garment-models.v1";
const EMPTY: GarmentModel[] = [];

let cache: GarmentModel[] | null = null;
const listeners = new Set<() => void>();

function read(): GarmentModel[] {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    cache = raw ? (JSON.parse(raw) as GarmentModel[]) : sampleModels();
  } catch {
    cache = sampleModels();
  }
  return cache;
}

/** Returns false when the browser has no room left (too many large photos). */
function write(models: GarmentModel[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(models));
  } catch {
    return false;
  }
  cache = models;
  listeners.forEach((listener) => listener());
  return true;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useGarmentModels(): GarmentModel[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function getGarmentModels(): GarmentModel[] {
  return read();
}

export function upsertGarmentModel(model: GarmentModel): boolean {
  const models = read();
  const exists = models.some((item) => item.id === model.id);
  return write(exists ? models.map((item) => (item.id === model.id ? model : item)) : [model, ...models]);
}

export function deleteGarmentModel(id: string): boolean {
  return write(read().filter((item) => item.id !== id));
}
