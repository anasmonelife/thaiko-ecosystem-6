import { useState } from "react";
import logo from "@/assets/brand/thaiko-logo.png.asset.json";
import { cn } from "@/lib/utils";

export function Brand({ className }: { className?: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        className={cn(
          "inline-flex h-12 shrink-0 items-center font-bold tracking-[0.18em] text-primary",
          className,
        )}
      >
        THAIKO
      </span>
    );
  }

  return (
    <img
      src={logo.url}
      alt="Thaiko – Tailor on your door steps"
      width={720}
      height={299}
      onError={() => setFailed(true)}
      className={cn("h-12 w-auto shrink-0", className)}
    />
  );
}
