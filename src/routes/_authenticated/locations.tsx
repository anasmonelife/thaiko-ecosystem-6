import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  redirect,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Loader2, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { LoadError, PageHeader } from "@/components/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { panchayathsQuery, type Panchayath } from "@/lib/queries";
import { isAdminRole, MAX_WARD_COUNT, wardNumbers } from "@/lib/roles";

export const Route = createFileRoute("/_authenticated/locations")({
  head: () => ({ meta: [{ title: "സ്ഥലങ്ങൾ (Locations) – THAIKO" }] }),
  beforeLoad: ({ context }) => {
    if (!isAdminRole(context.me.roles)) throw redirect({ to: "/dashboard" });
  },
  loader: ({ context }) => {
    void context.queryClient.ensureQueryData(panchayathsQuery);
  },
  errorComponent: LocationsError,
  notFoundComponent: () => <p className="text-muted-foreground">Page not found.</p>,
  component: LocationsPage,
});

function LocationsError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <LoadError
      onRetry={() => {
        void router.invalidate();
        reset();
      }}
    />
  );
}

const DEFAULT_STATE = "Kerala";
const DEFAULT_DISTRICT = "Malappuram";

type FormTarget = { mode: "add" } | { mode: "edit"; panchayath: Panchayath };

function LocationsPage() {
  const { data: panchayaths } = useSuspenseQuery(panchayathsQuery);
  const queryClient = useQueryClient();
  const [formTarget, setFormTarget] = useState<FormTarget | null>(null);
  const [toDelete, setToDelete] = useState<Panchayath | null>(null);

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("panchayaths").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["panchayaths"] });
      toast.success("ഇല്ലാതാക്കി (Panchayath removed)");
    },
    onError: () => toast.error("ഇല്ലാതാക്കാനായില്ല (Could not remove)"),
  });

  return (
    <>
      <PageHeader
        title="സ്ഥലങ്ങൾ"
        subtitle="Locations · Panchayaths & wards"
        action={
          <Button className="h-12 text-base" onClick={() => setFormTarget({ mode: "add" })}>
            <Plus className="size-5" /> പഞ്ചായത്ത് ചേർക്കുക (Add panchayath)
          </Button>
        }
      />

      {panchayaths.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-card p-8 text-center text-muted-foreground">
          പഞ്ചായത്തുകൾ ചേർത്തിട്ടില്ല · No panchayaths yet
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2" aria-label="Panchayath list">
          {panchayaths.map((panchayath) => (
            <li key={panchayath.id} className="rounded-2xl border bg-card p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold text-foreground">
                    {panchayath.name}
                  </p>
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="size-4 shrink-0" />
                    <span className="truncate">
                      {panchayath.district}, {panchayath.state}
                    </span>
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`തിരുത്തുക (Edit) ${panchayath.name}`}
                    onClick={() => setFormTarget({ mode: "edit", panchayath })}
                  >
                    <Pencil className="size-5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`ഇല്ലാതാക്കുക (Delete) ${panchayath.name}`}
                    onClick={() => setToDelete(panchayath)}
                  >
                    <Trash2 className="size-5 text-destructive" />
                  </Button>
                </div>
              </div>

              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-medium text-primary">
                  {panchayath.wardCount} വാർഡുകൾ (Wards 1–{panchayath.wardCount})
                </summary>
                <ol className="mt-3 flex flex-wrap gap-1.5" aria-label={`${panchayath.name} wards`}>
                  {wardNumbers(panchayath.wardCount).map((ward) => (
                    <li
                      key={ward}
                      className="flex size-9 items-center justify-center rounded-lg bg-secondary text-sm font-medium text-secondary-foreground"
                    >
                      {ward}
                    </li>
                  ))}
                </ol>
              </details>
            </li>
          ))}
        </ul>
      )}

      {formTarget ? (
        <PanchayathDialog
          key={formTarget.mode === "edit" ? formTarget.panchayath.id : "add"}
          target={formTarget}
          onClose={() => setFormTarget(null)}
        />
      ) : null}

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{toDelete?.name} ഇല്ലാതാക്കണോ?</AlertDialogTitle>
            <AlertDialogDescription>
              Delete this panchayath and its wards? ഇത് തിരിച്ചെടുക്കാനാവില്ല.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>റദ്ദാക്കുക (Cancel)</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (toDelete) remove.mutate(toDelete.id);
              }}
            >
              ഇല്ലാതാക്കുക (Delete)
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function PanchayathDialog({ target, onClose }: { target: FormTarget; onClose: () => void }) {
  const { me } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const existing = target.mode === "edit" ? target.panchayath : null;
  const [name, setName] = useState(existing?.name ?? "");
  const [wardCount, setWardCount] = useState(existing ? String(existing.wardCount) : "");
  const [state, setState] = useState(existing?.state ?? DEFAULT_STATE);
  const [district, setDistrict] = useState(existing?.district ?? DEFAULT_DISTRICT);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async (values: {
      name: string;
      ward_count: number;
      state: string;
      district: string;
    }) => {
      const { error: saveError } = existing
        ? await supabase.from("panchayaths").update(values).eq("id", existing.id)
        : await supabase.from("panchayaths").insert({ ...values, created_by: me.id });
      if (saveError) throw saveError;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["panchayaths"] });
      toast.success("സേവ് ചെയ്തു (Panchayath saved)");
      onClose();
    },
    onError: (saveError: { code?: string }) =>
      setError(
        saveError.code === "23505"
          ? "ഈ പഞ്ചായത്ത് നേരത്തെ ചേർത്തിട്ടുണ്ട് (This panchayath already exists in this district)"
          : "സേവ് ചെയ്യാനായില്ല, വീണ്ടും ശ്രമിക്കുക (Could not save, please try again)",
      ),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const count = Number(wardCount);
    if (!Number.isInteger(count) || count < 1 || count > MAX_WARD_COUNT) {
      setError(
        `വാർഡുകളുടെ എണ്ണം 1 മുതൽ ${MAX_WARD_COUNT} വരെ ആയിരിക്കണം (Ward count must be 1 to ${MAX_WARD_COUNT})`,
      );
      return;
    }
    if (!name.trim() || !state.trim() || !district.trim()) {
      setError("എല്ലാ വിവരങ്ങളും നൽകുക (Fill in every field)");
      return;
    }
    save.mutate({
      name: name.trim(),
      ward_count: count,
      state: state.trim(),
      district: district.trim(),
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{existing ? "പഞ്ചായത്ത് തിരുത്തുക" : "പഞ്ചായത്ത് ചേർക്കുക"}</DialogTitle>
          <DialogDescription>{existing ? "Edit panchayath" : "Add panchayath"}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="panchayath-name">പഞ്ചായത്തിന്റെ പേര് (Panchayath name)</Label>
            <Input
              id="panchayath-name"
              required
              maxLength={100}
              className="h-12 text-base"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="panchayath-wards">വാർഡുകളുടെ എണ്ണം (Ward count)</Label>
            <Input
              id="panchayath-wards"
              required
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_WARD_COUNT}
              className="h-12 text-base"
              value={wardCount}
              onChange={(event) => setWardCount(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {Number(wardCount) >= 1
                ? `വാർഡ് 1 മുതൽ ${wardCount} വരെ ലഭ്യമാകും (Wards 1 to ${wardCount})`
                : "ഉദാ: 25 നൽകിയാൽ വാർഡ് 1 മുതൽ 25 വരെ (e.g. 25 gives wards 1 to 25)"}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="panchayath-state">സംസ്ഥാനം (State)</Label>
              <Input
                id="panchayath-state"
                required
                maxLength={60}
                className="h-12 text-base"
                value={state}
                onChange={(event) => setState(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="panchayath-district">ജില്ല (District)</Label>
              <Input
                id="panchayath-district"
                required
                maxLength={60}
                className="h-12 text-base"
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
              />
            </div>
          </div>

          {error ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" disabled={save.isPending} className="h-12 w-full text-base">
            {save.isPending ? <Loader2 className="size-5 animate-spin" /> : null}
            സേവ് ചെയ്യുക (Save)
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
