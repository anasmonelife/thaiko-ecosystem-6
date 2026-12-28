import logo from "@/assets/brand/thaiko-logo.png.asset.json";
import { cn } from "@/lib/utils";

export function Brand({ className }: { className?: string }) {
  return (
    <img
      src={logo.url}
      alt="Thaiko – Tailor on your door steps"
      width={720}
      height={299}
      className={cn("h-12 w-auto shrink-0", className)}
    />
  );
}
