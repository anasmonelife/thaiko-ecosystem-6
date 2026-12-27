import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Save, Send, UploadCloud } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { BasicInformationStep } from "@/components/garments/basic-information-step";
import { DesignDevelopmentStep } from "@/components/garments/design-development-step";
import { MeasurementConfigurationStep } from "@/components/garments/measurement-configuration-step";
import { PreviewPublishStep } from "@/components/garments/preview-publish-step";
import { ProductionConfigurationStep } from "@/components/garments/production-configuration-step";
import { StatusBadge } from "@/components/garments/status-badge";
import { Button } from "@/components/ui/button";
import { bi } from "@/lib/bilingual";
import {
  publishIssues,
  publishModel,
  saveAsDraft,
  submitForApproval,
  versionLabel,
  type GarmentModel,
} from "@/lib/garment-models";
import { upsertGarmentModel, useGarmentModels } from "@/lib/garment-store";
import { cn } from "@/lib/utils";

const STEPS = [
  { id: 1, ml: "അടിസ്ഥാന വിവരങ്ങൾ", en: "Basic Information" },
  { id: 2, ml: "ഡിസൈൻ", en: "Design Development" },
  { id: 3, ml: "അളവുകൾ", en: "Measurements" },
  { id: 4, ml: "നിർമ്മാണം", en: "Production" },
  { id: 5, ml: "പ്രിവ്യൂ", en: "Preview & Publish" },
] as const;

type StepId = (typeof STEPS)[number]["id"];

export function ModelWizard({
  initial,
  isNew,
  publisher,
  canPublish,
}: {
  initial: GarmentModel;
  isNew: boolean;
  /** Name recorded in the version history when this person publishes. */
  publisher: string;
  canPublish: boolean;
}) {
  const navigate = useNavigate();
  const models = useGarmentModels();
  const [model, setModel] = useState(initial);
  const [step, setStep] = useState<StepId>(1);
  const [note, setNote] = useState("");
  const otherCodes = useMemo(
    () => models.filter((item) => item.id !== model.id).map((item) => item.code),
    [models, model.id],
  );
  const issues = publishIssues(model);
  const current = STEPS.find((item) => item.id === step) ?? STEPS[0];
  const previous = STEPS.find((item) => item.id === step - 1);
  const following = STEPS.find((item) => item.id === step + 1);

  function goTo(next: StepId) {
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  function persist(next: GarmentModel, message: string) {
    if (!upsertGarmentModel(next)) {
      toast.error(
        bi(
          "സേവ് ചെയ്യാനായില്ല. ചില ചിത്രങ്ങൾ നീക്കി വീണ്ടും ശ്രമിക്കുക",
          "Could not save: this browser is out of space. Remove some photos and try again",
        ),
      );
      return;
    }
    toast.success(message);
    void navigate({ to: "/models" });
  }

  const now = () => new Date().toISOString();

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
        <Button asChild variant="outline" size="icon" className="shrink-0">
          <Link to="/models" aria-label={bi("മോഡലുകളിലേക്ക് മടങ്ങുക", "Back to Garment Models")}>
            <ArrowLeft className="size-4" />
          </Link>
        </Button>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-foreground md:text-3xl">
            {isNew ? bi("പുതിയ മോഡൽ", "New Garment Model") : bi("മോഡൽ തിരുത്തുക", "Edit Garment Model")}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{model.code}</span>
            <span>{versionLabel(model)}</span>
            <StatusBadge status={model.status} />
          </div>
        </div>
      </div>

      <nav aria-label="Steps">
        <ol className="grid grid-cols-5 gap-1.5">
          {STEPS.map((item) => {
            const active = item.id === step;
            const complete = item.id === 5 ? issues.length === 0 : !issues.some((issue) => issue.step === item.id);
            return (
              <li key={item.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => goTo(item.id)}
                  aria-current={active ? "step" : undefined}
                  aria-label={`${item.id}. ${item.en}`}
                  className={cn(
                    "flex w-full flex-col items-center gap-1 rounded-xl border px-1 py-2 text-center transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:bg-accent",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-7 items-center justify-center rounded-full text-sm font-semibold",
                      active ? "bg-primary-foreground text-primary" : "bg-muted text-foreground",
                    )}
                  >
                    {complete && !active ? <Check className="size-4" /> : item.id}
                  </span>
                  <span className="hidden w-full truncate text-xs font-medium sm:block">{item.ml}</span>
                  <span className="hidden w-full truncate text-[0.7rem] opacity-75 md:block">{item.en}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="mt-2 text-sm font-semibold text-foreground sm:hidden">
          {current.id}/5 · {current.ml} ({current.en})
        </p>
      </nav>

      {step === 1 ? <BasicInformationStep model={model} onChange={setModel} otherCodes={otherCodes} /> : null}
      {step === 2 ? <DesignDevelopmentStep model={model} onChange={setModel} /> : null}
      {step === 3 ? <MeasurementConfigurationStep model={model} onChange={setModel} /> : null}
      {step === 4 ? <ProductionConfigurationStep model={model} onChange={setModel} /> : null}
      {step === 5 ? (
        <PreviewPublishStep
          model={model}
          issues={issues}
          canPublish={canPublish}
          note={note}
          onNoteChange={setNote}
          onGoToStep={goTo}
        />
      ) : null}

      <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-between">
        <Button
          type="button"
          variant="outline"
          disabled={!previous}
          onClick={() => previous && goTo(previous.id)}
        >
          <ArrowLeft className="size-4" /> {bi("പിന്നോട്ട്", "Back")}
        </Button>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              persist(saveAsDraft(model, now()), bi("ഡ്രാഫ്റ്റ് സേവ് ചെയ്തു", "Draft saved"))
            }
          >
            <Save className="size-4" /> {bi("ഡ്രാഫ്റ്റായി സേവ് ചെയ്യുക", "Save as Draft")}
          </Button>
          {following ? (
            <Button type="button" onClick={() => goTo(following.id)}>
              {bi("അടുത്തത്", "Next")} <ArrowRight className="size-4" />
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant={canPublish ? "outline" : "default"}
                disabled={issues.length > 0}
                onClick={() =>
                  persist(submitForApproval(model, now()), bi("അനുമതിക്ക് അയച്ചു", "Sent for approval"))
                }
              >
                <Send className="size-4" /> {bi("അനുമതിക്ക് അയക്കുക", "Submit for Approval")}
              </Button>
              {canPublish ? (
                <Button
                  type="button"
                  disabled={issues.length > 0}
                  onClick={() =>
                    persist(
                      publishModel(model, now(), publisher, note),
                      bi("മോഡൽ പ്രസിദ്ധീകരിച്ചു", "Model published"),
                    )
                  }
                >
                  <UploadCloud className="size-4" /> {bi("പ്രസിദ്ധീകരിക്കുക", "Publish")}
                </Button>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
