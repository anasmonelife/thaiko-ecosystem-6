import { cn } from "@/lib/utils";

export function Brand({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="THAIKO"
      className={cn("inline-flex h-12 shrink-0 items-center gap-2 text-primary", className)}
    >
      <img
        src="/favicon.png"
        alt=""
        width={64}
        height={64}
        className="size-8 shrink-0 object-contain"
      />
      <span className="text-[1.05rem] font-bold tracking-[0.18em]">THAIKO</span>
    </div>
  );
}
