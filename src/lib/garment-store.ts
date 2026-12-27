// Garment models are synced with the public.garment_models table in Supabase.
// Every read and write goes through this file so screens stay simple.
import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { GarmentModel } from "./garment-models";

interface GarmentModelRow {
  id: string;
  code: string;
  category: string;
  status: string;
  name: string;
  data: GarmentModel;
  published_version: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

const EMPTY: GarmentModel[] = [];

// Supabase generated types may not include garment_models yet.
function table() {
  return (supabase as unknown as {
    from: (name: "garment_models") => ReturnType<typeof supabase.from>;
  }).from("garment_models");
}

let cache: GarmentModel[] = [];
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit(next: GarmentModel[]) {
  cache = next;
  listeners.forEach((listener) => listener());
}

function toRow(model: GarmentModel) {
  return {
    id: model.id,
    code: model.code,
    category: model.category,
    status: model.status,
    name: model.name,
    data: model,
    published_version: model.publishedVersion,
  };
}

export function refreshGarmentModels(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (loading) return loading;

  loading = (async () => {
    const { data, error } = await table()
      .select("id, code, category, status, name, data, published_version, created_by, created_at, updated_at")
      .order("updated_at", { ascending: false });

    loading = null;
    if (error) {
      toast.error("മോഡലുകൾ ലോഡ് ചെയ്യാൻ കഴിഞ്ഞില്ല (Could not load garment models)");
      return;
    }
    loaded = true;
    emit(((data ?? []) as unknown as GarmentModelRow[]).map((row) => row.data));
  })();

  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function read(): GarmentModel[] {
  return cache;
}

export function useGarmentModels(): GarmentModel[] {
  useEffect(() => {
    if (!loaded) void refreshGarmentModels();
  }, []);
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function getGarmentModels(): GarmentModel[] {
  return cache;
}

export function upsertGarmentModel(model: GarmentModel): boolean {
  const previous = cache;
  const exists = previous.some((item) => item.id === model.id);
  const next = exists
    ? previous.map((item) => (item.id === model.id ? model : item))
    : [model, ...previous];

  emit(next);

  void (async () => {
    const { error } = await table().upsert(toRow(model) as never, { onConflict: "id" });
    if (error) {
      emit(previous);
      toast.error("മോഡൽ സേവ് ചെയ്യാൻ കഴിഞ്ഞില്ല (Could not save garment model)");
    }
  })();

  return true;
}

export function deleteGarmentModel(id: string): boolean {
  const previous = cache;
  emit(previous.filter((item) => item.id !== id));

  void (async () => {
    const { error } = await table().delete().eq("id", id);
    if (error) {
      emit(previous);
      toast.error("മോഡൽ നീക്കം ചെയ്യാൻ കഴിഞ്ഞില്ല (Could not delete garment model)");
    }
  })();

  return true;
}
