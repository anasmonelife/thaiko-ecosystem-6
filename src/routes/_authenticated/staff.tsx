import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  redirect,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MapPin, Phone, UserPlus } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { LoadError, PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MIN_PASSWORD_LENGTH, normalizeMobile } from "@/lib/phone";
import { panchayathsQuery, staffQuery, type Panchayath, type StaffMember } from "@/lib/queries";
import { creatableRoles, isAdminRole, ROLE_LABELS, ROLES, type AppRole } from "@/lib/roles";
import { createStaff, updateStaffPanchayath, type CreateStaffResult } from "@/lib/staff.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/staff")({
  head: () => ({ meta: [{ title: "ജീവനക്കാർ (Staff) – THAIKO" }] }),
  beforeLoad: ({ context }) => {
    if (!isAdminRole(context.me.roles)) throw redirect({ to: "/dashboard" });
  },
  loader: ({ context }) => {
    void context.queryClient.ensureQueryData(staffQuery);
    void context.queryClient.ensureQueryData(panchayathsQuery);
  },
  errorComponent: StaffError,
  notFoundComponent: () => <p className="text-muted-foreground">Page not found.</p>,
  component: StaffPage,
});

function StaffError({ reset }: ErrorComponentProps) {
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

const FAILURE_MESSAGES: Record<Exclude<CreateStaffResult, { ok: true }>["reason"], string> = {
  forbidden: "ഈ റോൾ ചേർക്കാൻ നിങ്ങൾക്ക് അനുമതിയില്ല (You are not allowed to add this role)",
  invalid_mobile: "ശരിയായ 10 അക്ക മൊബൈൽ നമ്പർ നൽകുക (Enter a valid 10-digit mobile number)",
  mobile_taken: "ഈ മൊബൈൽ നമ്പർ നേരത്തെ ചേർത്തിട്ടുണ്ട് (This mobile number is already registered)",
  panchayath_required: "ഈ റോളിന് പഞ്ചായത്ത് നിർബന്ധമാണ് (Panchayath is required for this role)",
  failed: "ചേർക്കാനായില്ല, വീണ്ടും ശ്രമിക്കുക (Could not add, please try again)",
};

function needsPanchayath(role: string): boolean {
  return role === "measurement_expert" || role === "tailor";
}

function StaffPage() {
  const { me } = Route.useRouteContext();
  const { data: staff } = useSuspenseQuery(staffQuery);
  const { data: panchayaths } = useSuspenseQuery(panchayathsQuery);
  const [filter, setFilter] = useState<AppRole | "all">("all");
  const [open, setOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const allowedRoles = creatableRoles(me.roles);

  const panchayathMap = useMemo(
    () => new Map(panchayaths.map((p) => [p.id, p])),
    [panchayaths],
  );

  const visible =
    filter === "all" ? staff : staff.filter((member) => member.roles.includes(filter));

  return (
    <>
      <PageHeader
        title="ജീവനക്കാർ"
        subtitle="Staff"
        action={
          <Button className="h-12 text-base" onClick={() => setOpen(true)}>
            <UserPlus className="size-5" /> ജീവനക്കാരെ ചേർക്കുക (Add staff)
          </Button>
        }
      />

      <div
        className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1"
        role="group"
        aria-label="Filter by role"
      >
        {(["all", ...ROLES] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
              filter === value
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:bg-accent",
            )}
          >
            {value === "all" ? "എല്ലാം (All)" : ROLE_LABELS[value].ml}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-card p-8 text-center text-muted-foreground">
          ആരെയും ചേർത്തിട്ടില്ല · No staff here yet
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2" aria-label="Staff list">
          {visible.map((member) => {
            const p = member.panchayathId ? panchayathMap.get(member.panchayathId) : undefined;
            const roleNeedsPanchayath = member.roles.some((r) => needsPanchayath(r));
            return (
              <li key={member.id} className="rounded-2xl border bg-card p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <p className="truncate text-lg font-semibold text-foreground">
                    {member.fullName || "—"}
                  </p>
                  <div className="flex flex-col items-end gap-1">
                    {member.roles.map((role) => (
                      <Badge key={role} variant={role === "super_admin" ? "default" : "secondary"}>
                        {ROLE_LABELS[role].en}
                      </Badge>
                    ))}
                  </div>
                </div>
                <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                  <Phone className="size-4 shrink-0" />
                  <span className="truncate">{member.phone ?? member.email}</span>
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="size-4 shrink-0 text-primary" />
                    {p ? (
                      <span className="text-foreground">
                        {p.name} ({p.district})
                      </span>
                    ) : (
                      <span className={roleNeedsPanchayath ? "font-medium text-destructive" : ""}>
                        {roleNeedsPanchayath
                          ? "പഞ്ചായത്ത് നിയോഗിച്ചിട്ടില്ല (Unassigned)"
                          : "എല്ലാ പഞ്ചായത്തുകളും (All Panchayaths)"}
                      </span>
                    )}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingStaff(member)}
                  >
                    പഞ്ചായത്ത് മാറ്റുക
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <AddStaffDialog
        open={open}
        onOpenChange={setOpen}
        allowedRoles={allowedRoles}
        panchayaths={panchayaths}
      />
      <EditPanchayathDialog
        staff={editingStaff}
        onClose={() => setEditingStaff(null)}
        panchayaths={panchayaths}
      />
    </>
  );
}

function AddStaffDialog({
  open,
  onOpenChange,
  allowedRoles,
  panchayaths,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allowedRoles: AppRole[];
  panchayaths: Panchayath[];
}) {
  const queryClient = useQueryClient();
  const createStaffFn = useServerFn(createStaff);
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<string>("");
  const [panchayathId, setPanchayathId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: createStaffFn,
    onSuccess: (result) => {
      if (!result.ok) {
        setError(FAILURE_MESSAGES[result.reason]);
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast.success("ചേർത്തു (Staff added)");
      setFullName("");
      setMobile("");
      setPassword("");
      setRole("");
      setPanchayathId("");
      onOpenChange(false);
    },
    onError: () => setError(FAILURE_MESSAGES.failed),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const target = allowedRoles.find((value) => value === role);
    if (!target || target === "super_admin") {
      setError("റോൾ തിരഞ്ഞെടുക്കുക (Choose a role)");
      return;
    }
    if (needsPanchayath(target) && !panchayathId) {
      setError(FAILURE_MESSAGES.panchayath_required);
      return;
    }
    if (!normalizeMobile(mobile)) {
      setError(FAILURE_MESSAGES.invalid_mobile);
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(
        `പാസ്‌വേഡിൽ കുറഞ്ഞത് ${MIN_PASSWORD_LENGTH} അക്ഷരങ്ങൾ വേണം (Password needs at least ${MIN_PASSWORD_LENGTH} characters)`,
      );
      return;
    }
    mutation.mutate({
      data: {
        fullName: fullName.trim(),
        mobile,
        password,
        role: target,
        panchayathId: panchayathId || null,
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>ജീവനക്കാരെ ചേർക്കുക</DialogTitle>
          <DialogDescription>
            Add staff. Measurement Expert, Tailor എന്നിവർക്ക് പഞ്ചായത്ത് നിർബന്ധമാണ്.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="staff-role">റോൾ (Role)</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger id="staff-role" className="h-12 w-full text-base">
                <SelectValue placeholder="തിരഞ്ഞെടുക്കുക (Choose)" />
              </SelectTrigger>
              <SelectContent>
                {allowedRoles.map((value) => (
                  <SelectItem key={value} value={value}>
                    {ROLE_LABELS[value].ml} ({ROLE_LABELS[value].en})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="staff-panchayath">
              പഞ്ചായത്ത് (Panchayath){needsPanchayath(role) ? " *" : " (Optional)"}
            </Label>
            <Select value={panchayathId} onValueChange={setPanchayathId}>
              <SelectTrigger id="staff-panchayath" className="h-12 w-full text-base">
                <SelectValue placeholder="പഞ്ചായത്ത് തിരഞ്ഞെടുക്കുക" />
              </SelectTrigger>
              <SelectContent>
                {panchayaths.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} ({p.district})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="staff-name">പേര് (Name)</Label>
            <Input
              id="staff-name"
              required
              maxLength={100}
              className="h-12 text-base"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="staff-mobile">മൊബൈൽ നമ്പർ (Mobile number)</Label>
            <Input
              id="staff-mobile"
              required
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              maxLength={15}
              className="h-12 text-base"
              value={mobile}
              onChange={(event) => setMobile(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="staff-password">പാസ്‌വേഡ് (Password)</Label>
            <Input
              id="staff-password"
              required
              autoComplete="off"
              maxLength={72}
              className="h-12 text-base"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          {error ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" disabled={mutation.isPending} className="h-12 w-full text-base">
            {mutation.isPending ? <Loader2 className="size-5 animate-spin" /> : null}
            സേവ് ചെയ്യുക (Save)
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditPanchayathDialog({
  staff,
  onClose,
  panchayaths,
}: {
  staff: StaffMember | null;
  onClose: () => void;
  panchayaths: Panchayath[];
}) {
  const queryClient = useQueryClient();
  const updateFn = useServerFn(updateStaffPanchayath);
  const [selected, setSelected] = useState<string>(staff?.panchayathId ?? "__none__");

  const mutation = useMutation({
    mutationFn: updateFn,
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error ?? "അപ്ഡേറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല");
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast.success("പഞ്ചായത്ത് അപ്ഡേറ്റ് ചെയ്തു (Panchayath updated)");
      onClose();
    },
    onError: () => toast.error("അപ്ഡേറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല"),
  });

  if (!staff) return null;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>പഞ്ചായത്ത് മാറ്റുക (Change Panchayath)</DialogTitle>
          <DialogDescription>{staff.fullName}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Select value={selected} onValueChange={setSelected}>
            <SelectTrigger className="h-12 w-full text-base">
              <SelectValue placeholder="പഞ്ചായത്ത് തിരഞ്ഞെടുക്കുക" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">എല്ലാ പഞ്ചായത്തുകളും (None / Admin)</SelectItem>
              {panchayaths.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} ({p.district})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            className="h-12 w-full"
            disabled={mutation.isPending}
            onClick={() =>
              mutation.mutate({
                data: {
                  staffId: staff.id,
                  panchayathId: selected === "__none__" ? null : selected,
                },
              })
            }
          >
            {mutation.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            സേവ് ചെയ്യുക (Save)
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
