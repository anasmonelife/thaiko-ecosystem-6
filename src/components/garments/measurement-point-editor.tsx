import { useState, type FormEvent } from "react";

import { ImageUploader } from "@/components/garments/image-uploader";
import { Field } from "@/components/garments/field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { bi } from "@/lib/bilingual";
import { BODY_AREAS, type MeasurementPoint, type MeasurementUnit } from "@/lib/garment-models";

export function MeasurementPointEditor({
  point,
  isNew,
  onSave,
  onClose,
}: {
  point: MeasurementPoint;
  isNew: boolean;
  onSave: (point: MeasurementPoint) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(point);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<MeasurementPoint>) => setDraft((current) => ({ ...current, ...patch }));
  const bodyAreas = BODY_AREAS.includes(draft.bodyArea as (typeof BODY_AREAS)[number])
    ? BODY_AREAS
    : [...BODY_AREAS, draft.bodyArea];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!draft.name.trim() || !draft.nameMl.trim()) {
      setError(bi("ഇംഗ്ലീഷ്, മലയാളം പേരുകൾ നൽകുക", "Enter both the English and Malayalam name"));
      return;
    }
    const videoUrl = draft.videoUrl.trim();
    if (videoUrl && !/^https?:\/\/\S+$/i.test(videoUrl)) {
      setError(bi("ശരിയായ വീഡിയോ ലിങ്ക് നൽകുക", "Enter a valid video link starting with http"));
      return;
    }
    onSave({ ...draft, name: draft.name.trim(), nameMl: draft.nameMl.trim(), videoUrl });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isNew ? "അളവ് ചേർക്കുക" : "അളവ് തിരുത്തുക"}</DialogTitle>
          <DialogDescription>
            {isNew ? "Add measurement point" : "Edit measurement point"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={bi("അളവിന്റെ പേര്", "Measurement Name")} htmlFor="point-name">
              <Input
                id="point-name"
                className="h-11"
                maxLength={60}
                value={draft.name}
                onChange={(event) => set({ name: event.target.value })}
              />
            </Field>
            <Field label={bi("മലയാളം പേര്", "Malayalam Name")} htmlFor="point-name-ml">
              <Input
                id="point-name-ml"
                className="h-11"
                maxLength={60}
                value={draft.nameMl}
                onChange={(event) => set({ nameMl: event.target.value })}
              />
            </Field>
            <Field label={bi("ശരീരഭാഗം", "Body Area")} htmlFor="point-area">
              <Select value={draft.bodyArea} onValueChange={(bodyArea) => set({ bodyArea })}>
                <SelectTrigger id="point-area" className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {bodyAreas.map((area) => (
                    <SelectItem key={area} value={area}>
                      {area}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={bi("യൂണിറ്റ്", "Unit")} htmlFor="point-unit">
              <Select
                value={draft.unit}
                onValueChange={(unit) => set({ unit: unit as MeasurementUnit })}
              >
                <SelectTrigger id="point-unit" className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inch">inch</SelectItem>
                  <SelectItem value="cm">cm</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border bg-background p-3">
            <Label htmlFor="point-required">{bi("നിർബന്ധം", "Required")}</Label>
            <Switch
              id="point-required"
              checked={draft.required}
              onCheckedChange={(required) => set({ required })}
            />
          </div>

          <Field label={bi("നിർദ്ദേശം – മലയാളം", "Instruction in Malayalam")} htmlFor="point-instruction-ml">
            <Textarea
              id="point-instruction-ml"
              rows={2}
              maxLength={400}
              value={draft.instructionMl}
              onChange={(event) => set({ instructionMl: event.target.value })}
            />
          </Field>
          <Field label={bi("നിർദ്ദേശം – ഇംഗ്ലീഷ്", "Instruction in English")} htmlFor="point-instruction-en">
            <Textarea
              id="point-instruction-en"
              rows={2}
              maxLength={400}
              value={draft.instructionEn}
              onChange={(event) => set({ instructionEn: event.target.value })}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-[9rem_minmax(0,1fr)]">
            <ImageUploader
              label={bi("റഫറൻസ് ചിത്രം", "Reference image")}
              aspect="aspect-square"
              className="max-w-36"
              value={draft.referenceImage}
              onChange={(referenceImage) => set({ referenceImage })}
            />
            <Field
              label={bi("റഫറൻസ് വീഡിയോ ലിങ്ക്", "Reference video URL")}
              htmlFor="point-video"
              hint={bi("ഐച്ഛികം", "Optional")}
            >
              <Input
                id="point-video"
                type="url"
                inputMode="url"
                className="h-11"
                placeholder="https://"
                maxLength={300}
                value={draft.videoUrl}
                onChange={(event) => set({ videoUrl: event.target.value })}
              />
            </Field>
          </div>

          {error ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="h-12 w-full text-base">
            {bi("സേവ് ചെയ്യുക", "Save measurement")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
