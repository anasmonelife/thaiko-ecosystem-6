import { X } from "lucide-react";

import { ImageUploader } from "@/components/garments/image-uploader";
import { Field, SectionCard } from "@/components/garments/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { bi } from "@/lib/bilingual";
import type { GarmentModel, Production } from "@/lib/garment-models";

const MAX_ATTACHMENTS = 4;

export function ProductionConfigurationStep({
  model,
  onChange,
}: {
  model: GarmentModel;
  onChange: (model: GarmentModel) => void;
}) {
  const { fabric, cutting, stitching } = model.production;
  const update = (patch: Partial<Production>) =>
    onChange({ ...model, production: { ...model.production, ...patch } });
  const setFabric = (patch: Partial<Production["fabric"]>) => update({ fabric: { ...fabric, ...patch } });
  const setCutting = (patch: Partial<Production["cutting"]>) =>
    update({ cutting: { ...cutting, ...patch } });
  const setStitching = (patch: Partial<Production["stitching"]>) =>
    update({ stitching: { ...stitching, ...patch } });

  return (
    <div className="space-y-4">
      <SectionCard title={bi("തുണി വിവരങ്ങൾ", "Fabric Details")}>
        <Field label={bi("പ്രധാന തുണി", "Main Fabric")} htmlFor="fabric-main">
          <Input
            id="fabric-main"
            className="h-11"
            maxLength={120}
            value={fabric.mainFabric}
            onChange={(event) => setFabric({ mainFabric: event.target.value })}
          />
        </Field>
        <div className="flex items-center justify-between gap-3 rounded-xl border bg-background p-3">
          <Label htmlFor="fabric-lining">{bi("ലൈനിംഗ് വേണം", "Lining Required")}</Label>
          <Switch
            id="fabric-lining"
            checked={fabric.liningRequired}
            onCheckedChange={(liningRequired) => setFabric({ liningRequired })}
          />
        </div>
        {fabric.liningRequired ? (
          <Field label={bi("ലൈനിംഗ് തരം", "Lining Type")} htmlFor="fabric-lining-type">
            <Input
              id="fabric-lining-type"
              className="h-11"
              maxLength={120}
              value={fabric.liningType}
              onChange={(event) => setFabric({ liningType: event.target.value })}
            />
          </Field>
        ) : null}
        <Field label={bi("തുണിയുടെ ദിശ", "Fabric Direction")} htmlFor="fabric-direction">
          <Input
            id="fabric-direction"
            className="h-11"
            maxLength={160}
            value={fabric.fabricDirection}
            onChange={(event) => setFabric({ fabricDirection: event.target.value })}
          />
        </Field>
        <Field label={bi("തുണി സംബന്ധിച്ച കുറിപ്പുകൾ", "Additional Fabric Notes")} htmlFor="fabric-notes">
          <Textarea
            id="fabric-notes"
            rows={2}
            maxLength={500}
            value={fabric.notes}
            onChange={(event) => setFabric({ notes: event.target.value })}
          />
        </Field>
      </SectionCard>

      <SectionCard title={bi("കട്ടിംഗ് നിർദ്ദേശങ്ങൾ", "Cutting Instructions")}>
        <Field label={bi("കട്ടിംഗ് കുറിപ്പുകൾ", "Cutting Notes")} htmlFor="cutting-notes">
          <Textarea
            id="cutting-notes"
            rows={2}
            maxLength={500}
            value={cutting.notes}
            onChange={(event) => setCutting({ notes: event.target.value })}
          />
        </Field>
        <Field label={bi("സീം അലവൻസ്", "Seam Allowance")} htmlFor="cutting-seam">
          <Input
            id="cutting-seam"
            className="h-11"
            maxLength={160}
            value={cutting.seamAllowance}
            onChange={(event) => setCutting({ seamAllowance: event.target.value })}
          />
        </Field>
        <Field
          label={bi("പ്രത്യേക കട്ടിംഗ് നിർദ്ദേശങ്ങൾ", "Special Cutting Instructions")}
          htmlFor="cutting-special"
        >
          <Textarea
            id="cutting-special"
            rows={2}
            maxLength={500}
            value={cutting.special}
            onChange={(event) => setCutting({ special: event.target.value })}
          />
        </Field>
      </SectionCard>

      <SectionCard title={bi("തയ്യൽ നിർദ്ദേശങ്ങൾ", "Stitching Instructions")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={bi("കഴുത്ത് ഫിനിഷിംഗ്", "Neck Finishing")} htmlFor="stitch-neck">
            <Input
              id="stitch-neck"
              className="h-11"
              maxLength={160}
              value={stitching.neckFinishing}
              onChange={(event) => setStitching({ neckFinishing: event.target.value })}
            />
          </Field>
          <Field label={bi("കൈ ഫിനിഷിംഗ്", "Sleeve Finishing")} htmlFor="stitch-sleeve">
            <Input
              id="stitch-sleeve"
              className="h-11"
              maxLength={160}
              value={stitching.sleeveFinishing}
              onChange={(event) => setStitching({ sleeveFinishing: event.target.value })}
            />
          </Field>
          <Field label={bi("വശങ്ങളിലെ തയ്യൽ", "Side Stitching")} htmlFor="stitch-side">
            <Input
              id="stitch-side"
              className="h-11"
              maxLength={160}
              value={stitching.sideStitching}
              onChange={(event) => setStitching({ sideStitching: event.target.value })}
            />
          </Field>
          <Field label={bi("ബോട്ടം ഫിനിഷിംഗ്", "Bottom Finishing")} htmlFor="stitch-bottom">
            <Input
              id="stitch-bottom"
              className="h-11"
              maxLength={160}
              value={stitching.bottomFinishing}
              onChange={(event) => setStitching({ bottomFinishing: event.target.value })}
            />
          </Field>
        </div>
        <Field label={bi("പ്രത്യേക നിർദ്ദേശങ്ങൾ", "Special Instructions")} htmlFor="stitch-special">
          <Textarea
            id="stitch-special"
            rows={2}
            maxLength={500}
            value={stitching.special}
            onChange={(event) => setStitching({ special: event.target.value })}
          />
        </Field>
      </SectionCard>

      <SectionCard
        title={bi("ചിത്രങ്ങളും കുറിപ്പുകളും", "Attachments & Notes")}
        subtitle={bi(`${MAX_ATTACHMENTS} ചിത്രങ്ങൾ വരെ`, `Up to ${MAX_ATTACHMENTS} images`)}
      >
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Production attachments">
          {model.production.attachments.map((image, index) => (
            <li key={index} className="relative aspect-square overflow-hidden rounded-xl border">
              <img src={image} alt={`Attachment ${index + 1}`} className="size-full object-cover" />
              <button
                type="button"
                aria-label={`${bi("നീക്കുക", "Remove")} attachment ${index + 1}`}
                onClick={() =>
                  update({
                    attachments: model.production.attachments.filter((_, item) => item !== index),
                  })
                }
                className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full bg-background/90 shadow-sm"
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
          {model.production.attachments.length < MAX_ATTACHMENTS ? (
            <li>
              <ImageUploader
                label={bi("ചിത്രം ചേർക്കുക", "Add image")}
                aspect="aspect-square"
                value=""
                onChange={(image) => {
                  if (image) update({ attachments: [...model.production.attachments, image] });
                }}
              />
            </li>
          ) : null}
        </ul>
        <Field label={bi("കൂടുതൽ കുറിപ്പുകൾ", "Additional Notes")} htmlFor="production-notes">
          <Textarea
            id="production-notes"
            rows={3}
            maxLength={800}
            value={model.production.additionalNotes}
            onChange={(event) => update({ additionalNotes: event.target.value })}
          />
        </Field>
      </SectionCard>
    </div>
  );
}
