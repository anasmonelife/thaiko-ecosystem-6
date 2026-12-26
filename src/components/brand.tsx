import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return <img src="/favicon.svg" alt="" className={cn("size-9 rounded-xl", className)} />;
}

export function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <BrandMark />
      <div className="leading-tight">
        <p className="text-lg font-bold tracking-[0.18em] text-primary">THAIKO</p>
        <p className="text-[11px] text-muted-foreground">സ്മാർട്ട് സ്റ്റിച്ചിങ് മാനേജ്മെന്റ്</p>
      </div>
    </div>
  );
}
