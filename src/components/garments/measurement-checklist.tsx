import { PlayCircle } from "lucide-react";

import type { MeasurementPoint } from "@/lib/garment-models";
import { cn } from "@/lib/utils";

/** The measurement sequence as a measurement expert reads it. */
export function MeasurementChecklist({ points }: { points: MeasurementPoint[] }) {
  if (points.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        അളവുകൾ ചേർത്തിട്ടില്ല · No measurement points yet
      </p>
    );
  }
  return (
    <ol className="space-y-3" aria-label="Measurement checklist">
      {points.map((point, index) => (
        <li
          key={point.id}
          className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border bg-background p-3"
        >
          <span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
            {index + 1}
          </span>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="font-semibold text-foreground">
                {point.nameMl || "—"} <span className="font-normal">· {point.name || "—"}</span>
              </p>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-medium",
                  point.required ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                )}
              >
                {point.required ? "നിർബന്ധം · Required" : "ഐച്ഛികം · Optional"}
              </span>
              <span className="text-xs text-muted-foreground">
                {point.bodyArea} · {point.unit}
              </span>
            </div>
            {point.instructionMl ? <p className="text-sm text-foreground">{point.instructionMl}</p> : null}
            {point.instructionEn ? (
              <p className="text-sm text-muted-foreground">{point.instructionEn}</p>
            ) : null}
            {point.referenceImage ? (
              <img
                src={point.referenceImage}
                alt={`${point.name} reference`}
                loading="lazy"
                className="size-28 rounded-lg border object-cover"
              />
            ) : null}
            {point.videoUrl ? (
              <a
                href={point.videoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                <PlayCircle className="size-4" /> വീഡിയോ കാണുക (Watch video)
              </a>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
