import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { MapPin, Pencil, Phone, Plus, Search, ShieldAlert, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { canManageCustomers, isAdminRole, wardNumbers } from "@/lib/roles";
import {
  createCustomer,
  listCustomers,
  listPanchayathOptions,
  updateCustomer,
} from "@/lib/customers/store";
import {
  filterCustomers,
  normalizeCustomerPhone,
  validateCustomerInput,
  type CustomerRecord,
} from "@/lib/customers/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/customers")({
  head: () => ({
    meta: [
      { title: "ഉപഭോക്താക്കൾ (Customers) | THAIKO" },
      { name: "description", content: "Manage customer records for THAIKO measurements." },
      { property: "og:title", content: "ഉപഭോക്താക്കൾ (Customers) | THAIKO" },
      { property: "og:description", content: "Manage customer records for THAIKO measurements." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustomersPage,
});

function CustomersPage() {
  const { roles } = useAuth();
  const allowed = canManageCustomers(roles);
  const admin = isAdminRole(roles);
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerRecord | null>(null);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [panchayathId, setPanchayathId] = useState("");
  const [wardNumber, setWardNumber] = useState("");
  const [addressNote, setAddressNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const customersQuery = useQuery({
    queryKey: ["customers"],
    queryFn: listCustomers,
    enabled: allowed,
  });

  const panchayathsQuery = useQuery({
    queryKey: ["panchayaths", "options"],
    queryFn: listPanchayathOptions,
    enabled: allowed,
  });

  const panchayathMap = useMemo(
    () => new Map((panchayathsQuery.data ?? []).map((p) => [p.id, p])),
    [panchayathsQuery.data],
  );

  const selectedPanchayath = panchayathId ? (panchayathMap.get(panchayathId) ?? null) : null;
  const wards = selectedPanchayath ? wardNumbers(selectedPanchayath.ward_count) : [];

  const filteredCustomers = useMemo(
    () => filterCustomers(customersQuery.data ?? [], search),
    [customersQuery.data, search],
  );

  const saveMutation = useMutation({
    mutationFn: async () => {
      const parsedWard = wardNumber ? Number(wardNumber) : null;
      const result = validateCustomerInput(
        {
          full_name: fullName,
          phone,
          panchayath_id: panchayathId || null,
          ward_number: parsedWard,
          address_note: addressNote || null,
        },
        selectedPanchayath,
      );

      if (!result.ok) {
        setFormError(`${result.errorMl} (${result.errorEn})`);
        throw new Error(result.errorEn);
      }

      setFormError(null);
      if (editing) {
        return updateCustomer(editing.id, result.value);
      }
      return createCustomer(result.value);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
      toast.success(
        editing
          ? "ഉപഭോക്താവിന്റെ വിവരം പുതുക്കി (Customer updated)"
          : "പുതിയ ഉപഭോക്താവിനെ ചേർത്തു (Customer added)",
      );
      setDialogOpen(false);
    },
    onError: (error: Error) => {
      if (!formError) {
        toast.error(error.message || "സേവ് ചെയ്യാൻ കഴിഞ്ഞില്ല (Could not save customer)");
      }
    },
  });

  function openCreateDialog() {
    setEditing(null);
    setFullName("");
    setPhone("");
    setPanchayathId("");
    setWardNumber("");
    setAddressNote("");
    setFormError(null);
    setDialogOpen(true);
  }

  function openEditDialog(customer: CustomerRecord) {
    setEditing(customer);
    setFullName(customer.full_name);
    setPhone(customer.phone);
    setPanchayathId(customer.panchayath_id ?? "");
    setWardNumber(customer.ward_number ? String(customer.ward_number) : "");
    setAddressNote(customer.address_note ?? "");
    setFormError(null);
    setDialogOpen(true);
  }

  if (!allowed) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-border bg-card p-6 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-destructive" />
        <h1 className="mt-3 text-lg font-semibold text-foreground">
          അനുമതിയില്ല (Access Denied)
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          ഉപഭോക്താക്കളുടെ വിവരങ്ങൾ അഡ്മിൻ, സൂപ്പർ അഡ്മിൻ, മെഷർമെന്റ് എക്സ്പെർട്ട് എന്നിവർക്ക്
          മാത്രമേ കാണാൻ കഴിയൂ.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            ഉപഭോക്താക്കൾ (Customers)
          </h1>
          <p className="text-sm text-muted-foreground">
            {admin
              ? "എല്ലാ ഉപഭോക്താക്കളുടെയും വിവരങ്ങൾ നിയന്ത്രിക്കാം."
              : "നിങ്ങൾ ചേർത്ത ഉപഭോക്താക്കളുടെ വിവരങ്ങൾ മാത്രം ഇവിടെ കാണാം."}
          </p>
        </div>
        <Button onClick={openCreateDialog} className="w-full gap-2 sm:w-auto">
          <Plus className="h-4 w-4" />
          പുതിയ ഉപഭോക്താവ് (Add Customer)
        </Button>
      </header>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="പേര് അല്ലെങ്കിൽ മൊബൈൽ നമ്പർ തിരയുക (Search name or mobile)"
          className="pl-9"
        />
      </div>

      {customersQuery.isLoading ? (
        <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          ലോഡ് ചെയ്യുന്നു... (Loading customers)
        </div>
      ) : customersQuery.isError ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          ഉപഭോക്താക്കളെ ലോഡ് ചെയ്യാൻ കഴിഞ്ഞില്ല (Failed to load customers).
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
          <UserRound className="mx-auto h-9 w-9 text-muted-foreground" />
          <p className="mt-2 font-medium text-foreground">
            ഉപഭോക്താക്കളെ കണ്ടെത്തിയില്ല (No customers found)
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            പുതിയ ഉപഭോക്താവിനെ ചേർക്കാൻ മുകളിലെ ബട്ടൺ അമർത്തുക.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {filteredCustomers.map((customer) => {
            const panchayath = customer.panchayath_id
              ? panchayathMap.get(customer.panchayath_id)
              : undefined;

            return (
              <li
                key={customer.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold text-foreground">{customer.full_name}</h2>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditDialog(customer)}
                      aria-label={`തിരുത്തുക ${customer.full_name}`}
                      className="h-8 gap-1 px-2"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      തിരുത്തുക
                    </Button>
                  </div>
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Phone className="h-3.5 w-3.5" />
                    <span>{customer.phone}</span>
                  </p>
                  {(panchayath || customer.ward_number) && (
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>
                        {panchayath ? `${panchayath.name}` : "പഞ്ചായത്ത്"}
                        {customer.ward_number ? ` · വാർഡ് ${customer.ward_number}` : ""}
                      </span>
                    </p>
                  )}
                  {customer.address_note && (
                    <p className="text-xs text-muted-foreground">{customer.address_note}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? "ഉപഭോക്താവിനെ തിരുത്തുക (Edit Customer)"
                : "പുതിയ ഉപഭോക്താവ് (Add Customer)"}
            </DialogTitle>
            <DialogDescription>
              പേര്, 10 അക്ക മൊബൈൽ നമ്പർ, പഞ്ചായത്ത്, വാർഡ് എന്നിവ നൽകുക.
            </DialogDescription>
          </DialogHeader>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="customer-name">പേര് (Full Name) *</Label>
              <Input
                id="customer-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="ഉദാ: ഫാത്തിമ കെ"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="customer-phone">മൊബൈൽ നമ്പർ (Mobile) *</Label>
              <Input
                id="customer-phone"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(normalizeCustomerPhone(e.target.value))}
                placeholder="10 അക്ക നമ്പർ"
                maxLength={10}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="customer-panchayath">പഞ്ചായത്ത് (Panchayath)</Label>
                <select
                  id="customer-panchayath"
                  value={panchayathId}
                  onChange={(e) => {
                    setPanchayathId(e.target.value);
                    setWardNumber("");
                  }}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">തിരഞ്ഞെടുക്കുക (Select)</option>
                  {(panchayathsQuery.data ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.district})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="customer-ward">വാർഡ് (Ward)</Label>
                <select
                  id="customer-ward"
                  value={wardNumber}
                  onChange={(e) => setWardNumber(e.target.value)}
                  disabled={!selectedPanchayath}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground disabled:opacity-50"
                >
                  <option value="">തിരഞ്ഞെടുക്കുക (Select)</option>
                  {wards.map((ward) => (
                    <option key={ward} value={ward}>
                      വാർഡ് {ward}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="customer-note">വിലാസം / കുറിപ്പ് (Address Note)</Label>
              <Textarea
                id="customer-note"
                value={addressNote}
                onChange={(e) => setAddressNote(e.target.value)}
                placeholder="ലാൻഡ്‌മാർക്ക് അല്ലെങ്കിൽ ചെറിയ കുറിപ്പ്"
                rows={2}
              />
            </div>

            {formError && <p className="text-sm text-destructive">{formError}</p>}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saveMutation.isPending}
              >
                റദ്ദാക്കുക (Cancel)
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "സേവ് ചെയ്യുന്നു..." : "സേവ് ചെയ്യുക (Save)"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
