import { ImagePlus, Loader2, X } from "lucide-react";
import { useId, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { bi } from "@/lib/bilingual";
import { uploadGarmentImage } from "@/lib/image-file";

import { cn } from "@/lib/utils";

export function ImageUploader({
  label,
  value,
  onChange,
  className,
  aspect = "aspect-[3/4]",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  aspect?: string;
}) {
  const inputId = useId();
  const [busy, setBusy] = useState(false);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
       try {
      onChange(await uploadGarmentImage(file));
    } catch {
      toast.error(bi("ഈ ചിത്രം ചേർക്കാനായില്ല", "This image could not be added"));
    } finally {

      setBusy(false);
    }
  }

  return (
    <div className={cn("min-w-0", className)}>
      <p className="mb-1.5 text-sm font-medium text-foreground">{label}</p>
      <div className={cn("relative overflow-hidden rounded-xl border bg-muted", aspect)}>
        {value ? (
          <>
            <img src={value} alt={label} className="size-full object-cover" />
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label={`${bi("നീക്കുക", "Remove")} – ${label}`}
              className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm"
            >
              <X className="size-4" />
            </button>
          </>
        ) : (
          <label
            htmlFor={inputId}
            className="flex size-full cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-border p-3 text-center text-muted-foreground transition-colors hover:bg-accent"
          >
            {busy ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-6" />}
            <span className="text-xs">{bi("ചിത്രം ചേർക്കുക", "Upload")}</span>
          </label>
        )}
      </div>
      <input
        id={inputId}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label={label}
        onChange={handleFile}
      />
    </div>
  );
}
