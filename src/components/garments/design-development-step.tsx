import { Check } from "lucide-react";

import { ImageUploader } from "@/components/garments/image-uploader";
import { Field, SectionCard } from "@/components/garments/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { bi } from "@/lib/bilingual";
import {
  CUSTOM_DESIGN,
  DESIGN_SECTIONS,
  type DesignPart,
  type GarmentModel,
} from "@/lib/garment-models";
import { cn } from "@/lib/utils";

export function DesignDevelopmentStep({
  model,
  onChange,
}: {
  model: GarmentModel;
  onChange: (model: GarmentModel) => void;
}) {
  function updatePart(key: DesignPart["key"], patch: Partial<DesignPart>) {
    onChange({
      ...model,
      designParts: model.designParts.map((part) => (part.key === key ? { ...part, ...patch } : part)),
    });
  }

  return (
    <div className="space-y-4">
      {DESIGN_SECTIONS.map((section) => {
        const part = model.designParts.find((item) => item.key === section.key);
        if (!part) return null;
        const fieldId = `design-${section.key}`;
        return (
          <SectionCard key={section.key} title={bi(section.ml, section.en)}>
            <div
              role="group"
              aria-label={`${section.en} options`}
              className="grid grid-cols-2 gap-2 sm:grid-cols-3"
            >
              {section.options.map((option) => {
                const selected = part.designType === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      updatePart(section.key, {
                        designType: selected ? "" : option,
                        designName: selected || option === CUSTOM_DESIGN ? "" : option,
                      })
                    }
                    className={cn(
                      "flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background text-foreground hover:bg-accent",
                    )}
                  >
                    <span className="min-w-0">{option}</span>
                    {selected ? <Check className="size-4 shrink-0" /> : null}
                  </button>
                );
              })}
            </div>

            {part.designType ? (
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
                <div className="space-y-4">
                  <Field label={bi("ഡിസൈനിന്റെ പേര്", "Design name")} htmlFor={`${fieldId}-name`}>
                    <Input
                      id={`${fieldId}-name`}
                      maxLength={80}
                      className="h-11"
                      value={part.designName}
                      onChange={(event) => updatePart(section.key, { designName: event.target.value })}
                    />
                  </Field>
                  <Field label={bi("വിവരണം", "Description")} htmlFor={`${fieldId}-description`}>
                    <Textarea
                      id={`${fieldId}-description`}
                      rows={2}
                      maxLength={400}
                      value={part.description}
                      onChange={(event) =>
                        updatePart(section.key, { description: event.target.value })
                      }
                    />
                  </Field>
                  <Field label={bi("പ്രത്യേക കുറിപ്പുകൾ", "Special notes")} htmlFor={`${fieldId}-notes`}>
                    <Textarea
                      id={`${fieldId}-notes`}
                      rows={2}
                      maxLength={400}
                      value={part.notes}
                      onChange={(event) => updatePart(section.key, { notes: event.target.value })}
                    />
                  </Field>
                </div>
                <ImageUploader
                  label={bi("റഫറൻസ് ചിത്രം", "Reference image")}
                  aspect="aspect-square"
                  className="max-w-36"
                  value={part.referenceImage}
                  onChange={(referenceImage) => updatePart(section.key, { referenceImage })}
                />
              </div>
            ) : null}
          </SectionCard>
        );
      })}

      <SectionCard
        title={bi("ടെക്നിക്കൽ സ്കെച്ച്", "Technical Sketch")}
        subtitle={bi("വസ്ത്രത്തിന്റെ വര ചേർക്കാം", "Upload the flat sketch of the garment")}
      >
        <ImageUploader
          label={bi("സ്കെച്ച്", "Sketch")}
          aspect="aspect-video"
          className="max-w-md"
          value={model.technicalSketch}
          onChange={(technicalSketch) => onChange({ ...model, technicalSketch })}
        />
      </SectionCard>
    </div>
  );
}
