import { ImageUploader } from "@/components/garments/image-uploader";
import { Field, SectionCard } from "@/components/garments/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { bi } from "@/lib/bilingual";
import {
  AGE_GROUPS,
  CATEGORIES,
  GENDERS,
  generateModelCode,
  type CategoryId,
  type GarmentModel,
  type ModelImages,
} from "@/lib/garment-models";

const IMAGE_SLOTS: { key: keyof ModelImages; ml: string; en: string }[] = [
  { key: "main", ml: "പ്രധാന ചിത്രം", en: "Main Model Image" },
  { key: "front", ml: "മുൻവശം", en: "Front View" },
  { key: "back", ml: "പിൻവശം", en: "Back View" },
  { key: "side", ml: "വശം", en: "Side View" },
];

export function BasicInformationStep({
  model,
  onChange,
  otherCodes,
}: {
  model: GarmentModel;
  onChange: (model: GarmentModel) => void;
  /** Codes of every other model, used to pick the next free code. */
  otherCodes: readonly string[];
}) {
  function changeCategory(value: string) {
    const category = value as CategoryId;
    // A model that was never published takes a code that matches its category.
    const code = model.publishedVersion === 0 ? generateModelCode(category, otherCodes) : model.code;
    onChange({ ...model, category, code });
  }

  return (
    <div className="space-y-4">
      <SectionCard title={bi("അടിസ്ഥാന വിവരങ്ങൾ", "Basic Information")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={bi("വസ്ത്ര വിഭാഗം", "Garment Category")} htmlFor="model-category">
            <Select value={model.category} onValueChange={changeCategory}>
              <SelectTrigger id="model-category" className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.ml} · {category.en}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field
            label={bi("മോഡൽ കോഡ്", "Model Code")}
            htmlFor="model-code"
            hint={bi("സ്വയം നൽകുന്നു", "Auto-generated")}
          >
            <Input id="model-code" readOnly value={model.code} className="h-11 bg-muted font-mono" />
          </Field>
        </div>
        <Field label={bi("മോഡലിന്റെ പേര്", "Model Name")} htmlFor="model-name">
          <Input
            id="model-name"
            maxLength={120}
            className="h-11 text-base"
            value={model.name}
            onChange={(event) => onChange({ ...model, name: event.target.value })}
          />
        </Field>
        <Field label={bi("വിവരണം", "Description")} htmlFor="model-description">
          <Textarea
            id="model-description"
            rows={3}
            maxLength={600}
            value={model.description}
            onChange={(event) => onChange({ ...model, description: event.target.value })}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={bi("ആർക്ക്", "Gender")} htmlFor="model-gender">
            <Select value={model.gender} onValueChange={(gender) => onChange({ ...model, gender })}>
              <SelectTrigger id="model-gender" className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GENDERS.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.ml} · {item.en}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label={bi("പ്രായ വിഭാഗം", "Age Group")} htmlFor="model-age">
            <Select
              value={model.ageGroup}
              onValueChange={(ageGroup) => onChange({ ...model, ageGroup })}
            >
              <SelectTrigger id="model-age" className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AGE_GROUPS.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.ml} · {item.en}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </SectionCard>

      <SectionCard
        title={bi("ചിത്രങ്ങൾ", "Garment Photos")}
        subtitle={bi("പ്രധാന ചിത്രം നിർബന്ധമാണ്", "The main image is required")}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {IMAGE_SLOTS.map((slot) => (
            <ImageUploader
              key={slot.key}
              label={bi(slot.ml, slot.en)}
              value={model.images[slot.key]}
              onChange={(value) =>
                onChange({ ...model, images: { ...model.images, [slot.key]: value } })
              }
            />
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
