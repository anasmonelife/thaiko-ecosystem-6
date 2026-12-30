import { cn } from "@/lib/utils";

const THAIKO_LOGO_URL =
  "https://phtmrbtnbswxxbttbaeo.supabase.co/storage/v1/object/public/logo/bria-rmbg3-cutout.png";

export function Brand({ className }: { className?: string }) {
  return (
    <img
      src={THAIKO_LOGO_URL}
      alt="Thaiko – Tailor on your door steps"
      width={900}
      height={450}
      decoding="async"
      className={cn("h-12 w-auto shrink-0 object-contain", className)}
    />
  );
}
