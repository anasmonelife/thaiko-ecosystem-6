import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  MapPin,
  Palette,
  Plus,
  Ruler,
  Scissors,
  ShieldCheck,
  Shirt,
  UserPlus,
  Users,
} from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { canManageGarmentModels } from "@/lib/garment-models";
import { useGarmentModels } from "@/lib/garment-store";
import { panchayathsQuery, staffQuery } from "@/lib/queries";
import { isAdminRole, primaryRole, ROLE_LABELS, type AppRole } from "@/lib/roles";
import { listStaffStitchingBookings } from "@/lib/stitching/stitching.functions";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "ഡാഷ്ബോർഡ് (Dashboard) – THAIKO" }] }),
  component: DashboardPage,
});

const ROLE_ICONS: Record<AppRole, typeof Users> = {
  super_admin: ShieldCheck,
  admin: ShieldCheck,
  fashion_designer: Palette,
  measurement_expert: Ruler,
  tailor: Scissors,
};

const STAFF_ROLES: AppRole[] = ["admin", "fashion_designer", "measurement_expert", "tailor"];

function DashboardPage() {
  const { me } = Route.useRouteContext();
  const role = primaryRole(me.roles);
  const isAdmin = isAdminRole(me.roles);

  return (
    <>
      <PageHeader
        title={`നമസ്കാരം${me.fullName ? `, ${me.fullName}` : ""}`}
        subtitle={role ? `${ROLE_LABELS[role].ml} · ${ROLE_LABELS[role].en}` : "Dashboard"}
      />
      <div className="space-y-6">
        {canManageGarmentModels(me.roles) ? <GarmentModelsSummary /> : null}
        {isAdmin ? <AdminOverview /> : <StaffWelcome role={role} />}
      </div>
    </>
  );
}

function GarmentModelsSummary() {
  const models = useGarmentModels();
  const published = models.filter((model) => model.status === "published").length;
  return (
    <section aria-label="Garment models">
      <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
        വസ്ത്ര മോഡലുകൾ · Garment Models
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          to="/models"
          className="flex items-center gap-4 rounded-2xl border bg-card p-5 text-foreground transition-colors hover:bg-accent"
        >
          <Shirt className="size-8 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="block text-lg font-semibold">
              {models.length} മോഡലുകൾ · {published} പ്രസിദ്ധീകരിച്ചു
            </span>
            <span className="block text-sm text-muted-foreground">
              {models.length} models · {published} published
            </span>
          </span>
        </Link>
        <Link
          to="/models/new"
          className="flex items-center gap-4 rounded-2xl bg-primary p-5 text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Plus className="size-8 shrink-0" />
          <span className="min-w-0">
            <span className="block text-lg font-semibold">പുതിയ മോഡൽ</span>
            <span className="block text-sm opacity-80">New garment model</span>
          </span>
        </Link>
      </div>
    </section>
  );
}

function StitchingBookingsSummary() {
  const listFn = useServerFn(listStaffStitchingBookings);
  const bookingsQuery = useQuery({
    queryKey: ["staff-stitching-bookings-summary"],
    queryFn: () => listFn(),
  });

  const bookings = bookingsQuery.data?.ok ? bookingsQuery.data.bookings : null;
  const pendingCount = bookings ? bookings.filter((b) => b.status === "pending").length : null;
  const totalCount = bookings ? bookings.length : null;

  return (
    <section aria-label="Stitching bookings">
      <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
        തയ്യൽ ബുക്കിംഗുകൾ · Stitching Bookings
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          to="/stitching/bookings"
          className="flex items-center gap-4 rounded-2xl border bg-card p-5 text-foreground transition-colors hover:bg-accent"
        >
          <Scissors className="size-8 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="block text-lg font-semibold">
              {pendingCount != null ? pendingCount : "–"} പുതിയ അപേക്ഷകൾ ·{" "}
              {totalCount != null ? totalCount : "–"} ആകെ
            </span>
            <span className="block text-sm text-muted-foreground">
              {pendingCount != null ? pendingCount : "–"} pending ·{" "}
              {totalCount != null ? totalCount : "–"} total — View queue
            </span>
          </span>
        </Link>
        <Link
          to="/stitching/bookings"
          className="flex items-center gap-4 rounded-2xl bg-primary p-5 text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Scissors className="size-8 shrink-0" />
          <span className="min-w-0">
            <span className="block text-lg font-semibold">തയ്യൽ ബുക്കിംഗ് കൈകാര്യം ചെയ്യുക</span>
            <span className="block text-sm opacity-80">Manage Stitching Bookings</span>
          </span>
        </Link>
      </div>
    </section>
  );
}

function AdminOverview() {
  const staff = useQuery(staffQuery);
  const panchayaths = useQuery(panchayathsQuery);
  const countOf = (target: AppRole) =>
    staff.data ? staff.data.filter((member) => member.roles.includes(target)).length : "–";
  const totalWards = panchayaths.data
    ? panchayaths.data.reduce((sum, item) => sum + item.wardCount, 0)
    : "–";

  return (
    <div className="space-y-6">
      <StitchingBookingsSummary />

      <section aria-label="Staff">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">ജീവനക്കാർ · Staff</h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {STAFF_ROLES.map((target) => {
            const Icon = ROLE_ICONS[target];
            return (
              <li key={target} className="rounded-2xl border bg-card p-4">
                <Icon className="size-6 text-primary" />
                <p className="mt-3 text-3xl font-bold text-foreground">{countOf(target)}</p>
                <p className="text-sm font-medium text-foreground">{ROLE_LABELS[target].ml}</p>
                <p className="text-xs text-muted-foreground">{ROLE_LABELS[target].en}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-label="Locations">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">സ്ഥലങ്ങൾ · Locations</h2>
        <ul className="grid grid-cols-2 gap-3">
          <li className="rounded-2xl border bg-card p-4">
            <MapPin className="size-6 text-primary" />
            <p className="mt-3 text-3xl font-bold text-foreground">
              {panchayaths.data ? panchayaths.data.length : "–"}
            </p>
            <p className="text-sm font-medium text-foreground">പഞ്ചായത്തുകൾ</p>
            <p className="text-xs text-muted-foreground">Panchayaths</p>
          </li>
          <li className="rounded-2xl border bg-card p-4">
            <MapPin className="size-6 text-gold" />
            <p className="mt-3 text-3xl font-bold text-foreground">{totalWards}</p>
            <p className="text-sm font-medium text-foreground">വാർഡുകൾ</p>
            <p className="text-xs text-muted-foreground">Wards</p>
          </li>
        </ul>
      </section>

      <section aria-label="Quick actions" className="grid gap-3 sm:grid-cols-2">
        <Link
          to="/staff"
          className="flex items-center gap-4 rounded-2xl bg-primary p-5 text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <UserPlus className="size-8 shrink-0" />
          <span className="min-w-0">
            <span className="block text-lg font-semibold">ജീവനക്കാരെ ചേർക്കുക</span>
            <span className="block text-sm opacity-80">Add staff</span>
          </span>
        </Link>
        <Link
          to="/locations"
          className="flex items-center gap-4 rounded-2xl border bg-card p-5 text-foreground transition-colors hover:bg-accent"
        >
          <MapPin className="size-8 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="block text-lg font-semibold">പഞ്ചായത്ത് ചേർക്കുക</span>
            <span className="block text-sm text-muted-foreground">Add panchayath</span>
          </span>
        </Link>
      </section>
    </div>
  );
}

function StaffWelcome({ role }: { role: AppRole | null }) {
  const Icon = role ? ROLE_ICONS[role] : Users;
  return (
    <div className="rounded-3xl border bg-card p-6 text-center">
      <Icon className="mx-auto size-12 text-primary" />
      {role ? (
        <>
          <p className="mt-4 text-xl font-semibold text-foreground">
            നിങ്ങൾ {ROLE_LABELS[role].ml} ആയി ലോഗിൻ ചെയ്തിരിക്കുന്നു
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            You are signed in as {ROLE_LABELS[role].en}. നിങ്ങളുടെ ജോലികൾ ഉടൻ ഇവിടെ കാണാം.
          </p>
        </>
      ) : (
        <>
          <p className="mt-4 text-xl font-semibold text-foreground">
            ഈ അക്കൗണ്ടിന് റോൾ നൽകിയിട്ടില്ല
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            This account has no role yet. Please contact your admin.
          </p>
        </>
      )}
    </div>
  );
}
