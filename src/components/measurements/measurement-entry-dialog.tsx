import { useEffect, useMemo, useState } from "react";
import { Loader2, Save, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { MeasurementUnit } from "@/lib/garment-models";
import { saveMeasurement } from "@/lib/measurements/store";
import {
  resolveMeasurementPoints,
  validateMeasurementValues,
  type MeasurementCustomerOption,
  type MeasurementModelOption,
  type MeasurementSummaryRow,
} from "@/lib/measurements/types";

interface MeasurementEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  customers: readonly MeasurementCustomerOption[];
  models: readonly MeasurementModelOption[];
  editing: MeasurementSummaryRow | null;
  onSaved: () => void;
}

export function MeasurementEntryDialog({
  open,
  onOpenChange,
  userId,
  customers,
  models,
  editing,
  onSaved,
}: MeasurementEntryDialogProps) {
  const [customerId, setCustomerId] = useState("");
  const [modelId, setModelId] = useState("");
  const [unit, setUnit] = useState<MeasurementUnit>("inch");
  const [rawValues, setRawValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState<"draft" | "submitted" | null>(null);

  const readOnly = Boolean(editing && editing.status !== "draft");

  useEffect(() => {
    if (!open) return;

    if (editing) {
      setCustomerId(editing.customer_id);
      setModelId(editing.model_id);
      setUnit(editing.unit === "cm" ? "cm" : "inch");
      setNotes(editing.notes ?? "");

      const nextValues: Record<string, string> = {};
      for (const [key, value] of Object.entries(editing.values ?? {})) {
        if (value !== null && value !== undefined) {
          nextValues[key] = String(value);
        }
      }
      setRawValues(nextValues);
    } else {
      setCustomerId("");
      setModelId("");
      setUnit("inch");
      setRawValues({});
      setNotes("");
    }
    setSaving(null);
  }, [open, editing]);

  const selectedModel = useMemo(
    () => models.find((m) => m.id === modelId) ?? null,
    [models, modelId],
  );

  const availableModels = useMemo(
    () => (editing ? models : models.filter((model) => model.isPublished)),
    [editing, models],
  );
  const measurementVersion = editing?.model_version ?? selectedModel?.published_version ?? 0;
  const points = selectedModel
    ? resolveMeasurementPoints(selectedModel, measurementVersion)
    : [];

  function handleModelChange(nextId: string) {
    setModelId(nextId);
    setRawValues({});
  }

  async function handleSave(status: "draft" | "submitted") {
    if (readOnly) return;

    if (!customerId) {
      toast.error("ഉപഭോക്താവിനെ തിരഞ്ഞെടുക്കുക (Please select a customer).");
      return;
    }
    if (!selectedModel) {
      toast.error("മോഡൽ തിരഞ്ഞെടുക്കുക (Please select a garment model).");
      return;
    }

    const { values, error } = validateMeasurementValues(points, rawValues, status);
    if (error) {
      toast.error(error);
      return;
    }

    setSaving(status);
    try {
      await saveMeasurement(
        {
          ...(editing ? { id: editing.id } : {}),
          customer_id: customerId,
          model_id: selectedModel.id,
          model_version: editing?.model_version ?? (selectedModel.published_version || 1),
          unit,
          values,
          notes: notes.trim() ? notes.trim() : null,
          status,
        },
        userId,
      );

      toast.success(
        status === "submitted"
          ? "അളവുകൾ സമർപ്പിച്ചു (Measurements submitted)."
          : "ഡ്രാഫ്റ്റ് സേവ് ചെയ്തു (Draft saved).",
      );
      onSaved();
      onOpenChange(false);
    } catch (err) {
      console.error("[saveMeasurement]", err);
      toast.error("അളവുകൾ സേവ് ചെയ്യാനായില്ല (Failed to save measurements).");
    } finally {
      setSaving(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            <span>
              {readOnly
                ? "അളവ് വിവരങ്ങൾ (View Measurement)"
                : editing
                  ? "അളവ് തിരുത്തുക (Edit Measurement)"
                  : "പുതിയ അളവ് ചേർക്കുക (New Measurement Entry)"}
            </span>
            {editing ? (
              <span className="rounded-full border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                v{editing.model_version}
              </span>
            ) : null}
          </DialogTitle>
          <DialogDescription>
            {readOnly
              ? "സമർപ്പിച്ച അളവുകൾ മാറ്റാനാകില്ല (Submitted and approved measurements are read-only)."
              : "ഉപഭോക്താവും മോഡലും തിരഞ്ഞെടുത്ത് അളവുകൾ രേഖപ്പെടുത്തുക (Select customer and model, then enter values)."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="entry-customer">ഉപഭോക്താവ് (Customer) *</Label>
              <select
                id="entry-customer"
                value={customerId}
                disabled={readOnly || Boolean(editing)}
                onChange={(e) => setCustomerId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60"
              >
                <option value="">തിരഞ്ഞെടുക്കുക (Select customer)</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.full_name} ({customer.phone})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="entry-model">മോഡൽ (Garment Model) *</Label>
              <select
                id="entry-model"
                value={modelId}
                disabled={readOnly || Boolean(editing)}
                onChange={(e) => handleModelChange(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60"
              >
                <option value="">തിരഞ്ഞെടുക്കുക (Select model)</option>
                {availableModels.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name} ({model.code}) · v{model.published_version}
                  </option>
                ))}
              </select>
              {editing && selectedModel ? (
                <p className="text-xs text-muted-foreground">
                  ഈ റെക്കോർഡ് മോഡൽ പതിപ്പ് v{editing.model_version}-നോട് ബന്ധിപ്പിച്ചിരിക്കുന്നു
                  (This record is bound to model version v{editing.model_version}).
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>യൂണിറ്റ് (Unit)</Label>
            <div className="flex gap-2">
              {(["inch", "cm"] as const).map((u) => (
                <Button
                  key={u}
                  type="button"
                  size="sm"
                  disabled={readOnly}
                  variant={unit === u ? "default" : "outline"}
                  onClick={() => setUnit(u)}
                >
                  {u === "inch" ? "ഇഞ്ച് (inch)" : "സെ.മീ (cm)"}
                </Button>
              ))}
            </div>
          </div>

          {selectedModel ? (
            points.length === 0 ? (
              <div className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
                ഈ മോഡലിന് അളവ് പോയിന്റുകൾ ചേർത്തിട്ടില്ല (No measurement points configured for this
                model).
              </div>
            ) : (
              <div className="space-y-3 rounded-lg border p-4">
                <p className="text-sm font-medium">
                  അളവ് പോയിന്റുകൾ (Measurement Points · {points.length})
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  {points.map((point) => (
                    <div key={point.id} className="space-y-1">
                      <Label htmlFor={`mp-${point.id}`}>
                        {point.nameMl ? `${point.nameMl} (${point.name})` : point.name}
                        {point.required ? <span className="ml-1 text-destructive">*</span> : null}
                      </Label>
                      <div className="relative">
                        <Input
                          id={`mp-${point.id}`}
                          type="number"
                          step="0.1"
                          min="0"
                          inputMode="decimal"
                          disabled={readOnly}
                          value={rawValues[point.id] ?? ""}
                          onChange={(e) =>
                            setRawValues((prev) => ({ ...prev, [point.id]: e.target.value }))
                          }
                          placeholder="0.0"
                          className="pr-14"
                        />
                        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground uppercase">
                          {unit}
                        </span>
                      </div>
                      {point.instructionMl ? (
                        <p className="text-xs text-muted-foreground">{point.instructionMl}</p>
                      ) : null}
                      {point.instructionEn ? (
                        <p className="text-xs text-muted-foreground">{point.instructionEn}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            )
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="entry-notes">കുറിപ്പുകൾ (Notes)</Label>
            <Textarea
              id="entry-notes"
              rows={3}
              disabled={readOnly}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="പ്രത്യേക നിർദ്ദേശങ്ങൾ (Optional fitting notes)"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={saving !== null}
            onClick={() => onOpenChange(false)}
          >
            അടയ്ക്കുക (Close)
          </Button>
          {!readOnly ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={saving !== null}
                onClick={() => void handleSave("draft")}
              >
                {saving === "draft" ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <Save className="mr-2 size-4" />
                )}
                ഡ്രാഫ്റ്റായി സേവ് ചെയ്യുക (Save Draft)
              </Button>
              <Button
                type="button"
                disabled={saving !== null}
                onClick={() => void handleSave("submitted")}
              >
                {saving === "submitted" ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <Send className="mr-2 size-4" />
                )}
                സമർപ്പിക്കുക (Submit)
              </Button>
            </>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
