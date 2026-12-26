import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">{title}</h1>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="rounded-2xl border bg-card p-6 text-center">
      <p className="font-semibold text-foreground">വിവരങ്ങൾ ലോഡ് ചെയ്യാനായില്ല</p>
      <p className="text-sm text-muted-foreground">This page could not load.</p>
      <button
        onClick={onRetry}
        className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
      >
        വീണ്ടും ശ്രമിക്കുക (Try again)
      </button>
    </div>
  );
}
