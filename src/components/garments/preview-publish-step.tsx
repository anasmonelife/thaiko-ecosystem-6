import { AlertTriangle, CheckCircle2 } from "lucide-react";

import { Field, SectionCard } from "@/components/garments/field";
import { ModelPreview } from "@/components/garments/model-preview";
import { StatusBadge } from "@/components/garments/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { bi } from "@/lib/bilingual";
import { versionLabel, type GarmentModel, type Issue, type WizardStep } from "@/lib/garment-models";

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function PreviewPublishStep({
  model,
  issues,
  canPublish,
  note,
  onNoteChange,
  onGoToStep,
}: {
  model: GarmentModel;
  issues: Issue[];
  canPublish: boolean;
  note: string;
  onNoteChange: (note: string) => void;
  onGoToStep: (step: WizardStep) => void;
}) {
  return (
    <div className="space-y-4">
      {issues.length > 0 ? (
        <section
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 md:p-5"
        >
          <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <AlertTriangle className="size-5 shrink-0 text-destructive" />
            {bi("പൂർത്തിയാക്കാനുള്ളവ", "Still to complete")}
          </h3>
          <ul className="mt-3 space-y-2">
            {issues.map((issue) => (
              <li
                key={`${issue.step}-${issue.en}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"
              >
                <p className="min-w-0 text-sm text-foreground">
                  {issue.ml} <span className="text-muted-foreground">· {issue.en}</span>
                </p>
                <button
                  type="button"
                  onClick={() => onGoToStep(issue.step)}
                  className="shrink-0 rounded-lg border bg-background px-3 py-1.5 text-sm font-medium text-primary hover:bg-accent"
                >
                  {bi("തിരുത്തുക", `Step ${issue.step}`)}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="flex items-center gap-3 rounded-2xl border bg-card p-4 md:p-5">
          <CheckCircle2 className="size-6 shrink-0 text-primary" />
          <p className="min-w-0 font-medium text-foreground">
            {canPublish
              ? bi("എല്ലാം പൂർത്തിയായി. പ്രസിദ്ധീകരിക്കാം", "Everything is complete. Ready to publish")
              : bi(
                  "എല്ലാം പൂർത്തിയായി. അനുമതിക്ക് അയക്കാം",
                  "Everything is complete. Ready to send for approval",
                )}
          </p>
        </section>
      )}

      <SectionCard
        title={bi("പ്രിവ്യൂ", "Preview")}
        subtitle="ഓരോരുത്തരും ഈ മോഡൽ കാണുന്ന രീതി · How each person will see this model"
      >
        <ModelPreview model={model} />
      </SectionCard>

      <SectionCard title={bi("പതിപ്പ്", "Version")}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={model.status} />
          <span className="rounded-full border px-2.5 py-0.5 text-xs font-semibold text-foreground">
            {versionLabel(model)}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          പ്രസിദ്ധീകരിക്കുമ്പോൾ പുതിയ പതിപ്പ് ഉണ്ടാകും. പഴയ ഓർഡറുകൾ അവയുടെ പതിപ്പിൽ തന്നെ തുടരും ·
          Publishing creates a new version. Earlier orders keep the version they were taken on.
        </p>
        {canPublish ? (
          <Field label={bi("പതിപ്പ് കുറിപ്പ്", "Version note")} htmlFor="version-note">
            <Textarea
              id="version-note"
              rows={2}
              value={note}
              onChange={(event) => onNoteChange(event.target.value)}
              placeholder="ഈ പതിപ്പിൽ എന്താണ് മാറിയത്? · What changed in this version?"
            />
          </Field>
        ) : null}
        {model.history.length > 0 ? (
          <ol className="space-y-2" aria-label="Version history">
            {[...model.history].reverse().map((entry) => (
              <li key={entry.version} className="rounded-xl border bg-background p-3">
                <p className="text-sm font-semibold text-foreground">
                  v{entry.version} · {formatDate(entry.date)} · {entry.by}
                </p>
                {entry.note ? <p className="text-sm text-muted-foreground">{entry.note}</p> : null}
              </li>
            ))}
          </ol>
        ) : null}
      </SectionCard>
    </div>
  );
}
