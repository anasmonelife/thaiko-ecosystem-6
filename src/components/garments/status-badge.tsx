import { statusOf, type ModelStatus } from "@/lib/garment-models";
import { cn } from "@/lib/utils";

const STYLES: Record<ModelStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  pending_approval: "bg-gold/25 text-foreground",
  published: "bg-primary text-primary-foreground",
};

export function StatusBadge({ status, className }: { status: ModelStatus; className?: string }) {
  const info = statusOf(status);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        STYLES[status],
        className,
      )}
    >
      {info.ml} · {info.en}
    </span>
  );
}
