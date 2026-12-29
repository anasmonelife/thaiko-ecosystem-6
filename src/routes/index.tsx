import { createFileRoute, Link } from "@tanstack/react-router";

import { ArrowRight, MapPin, Ruler, Scissors, UserRound, Users } from "lucide-react";


import { Brand } from "@/components/brand";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "THAIKO – Smart Stitching Management System" },
      {
        name: "description",
        content:
          "Thaiko brings garment designs, measurements, tailors and stitching work together for the whole team.",
      },
      { property: "og:title", content: "THAIKO – Smart Stitching Management System" },
      {
        property: "og:description",
        content:
          "Thaiko brings garment designs, measurements, tailors and stitching work together for the whole team.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const HIGHLIGHTS = [
  { icon: Users, ml: "ജീവനക്കാർ", en: "Staff & roles" },
  { icon: MapPin, ml: "പഞ്ചായത്തുകൾ", en: "Locations" },
  { icon: Ruler, ml: "അളവുകൾ", en: "Measurements" },
  { icon: Scissors, ml: "തയ്യൽ", en: "Stitching" },
];

function Index() {
  return (
    <main className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto w-full max-w-3xl px-5 pt-6">
        <Brand />
      </header>

      <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-10">
        <p className="text-sm font-semibold tracking-wide text-gold">SMART STITCHING MANAGEMENT</p>
        <h1 className="mt-3 text-4xl leading-tight font-bold text-foreground sm:text-5xl">
          തയ്യൽ ജോലികൾ എല്ലാം ഒരിടത്ത്
        </h1>
        <p className="mt-4 max-w-xl text-base text-muted-foreground">
          ഡിസൈനുകൾ, അളവുകൾ, ടെയ്‌ലർമാർ, തയ്യൽ ഓർഡറുകൾ — Thaiko ടീമിനുള്ള മാനേജ്മെന്റ് സിസ്റ്റം.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link
            to="/customer/login"
            className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-lg font-semibold text-primary-foreground shadow-lg transition-colors hover:bg-primary/90 sm:w-fit"
          >
            <UserRound className="size-5" />
            കസ്റ്റമർ ലോഗിൻ <span className="text-sm font-normal opacity-80">(Customer Login)</span>
            <ArrowRight className="size-5" />
          </Link>

          <Link
            to="/dashboard"
            className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl border bg-card px-6 text-base font-semibold text-foreground transition-colors hover:bg-accent sm:w-fit"
          >
            സ്റ്റാഫ് ലോഗിൻ <span className="text-sm font-normal text-muted-foreground">(Staff Login)</span>
          </Link>
        </div>

          ലോഗിൻ ചെയ്യുക <span className="text-sm font-normal opacity-80">(Sign in)</span>
          <ArrowRight className="size-5" />
        </Link>

        <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {HIGHLIGHTS.map(({ icon: Icon, ml, en }) => (
            <li key={en} className="rounded-2xl border bg-card p-4">
              <Icon className="size-6 text-primary" />
              <p className="mt-3 font-semibold text-foreground">{ml}</p>
              <p className="text-xs text-muted-foreground">{en}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
