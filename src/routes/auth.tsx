import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { loginIdentifierToEmail } from "@/lib/phone";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "ലോഗിൻ (Sign in) – THAIKO" },
      { name: "description", content: "Sign in to the Thaiko stitching management system." },
      { property: "og:title", content: "Sign in – THAIKO" },
      { property: "og:description", content: "Sign in to the Thaiko stitching management system." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already signed in: go straight to the dashboard.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const isEmail = identifier.includes("@");
    const email = loginIdentifierToEmail(identifier);
    if (!email) {
      setError(
        isEmail
          ? "ശരിയായ ഇമെയിൽ വിലാസം നൽകുക (Enter a valid email address)"
          : "ശരിയായ 10 അക്ക മൊബൈൽ നമ്പർ നൽകുക (Enter a valid 10-digit mobile number)",
      );
      return;
    }
    setBusy(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (signInError) {
      setError(
        isEmail
          ? "ഇമെയിൽ അല്ലെങ്കിൽ പാസ്‌വേഡ് തെറ്റാണ് (Wrong email or password)"
          : "നമ്പർ അല്ലെങ്കിൽ പാസ്‌വേഡ് തെറ്റാണ് (Wrong number or password)",
      );
      return;
    }
    await navigate({ to: "/dashboard", replace: true });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="flex justify-center">
          <Brand />
        </div>

        <form onSubmit={handleSubmit} className="mt-8 rounded-3xl border bg-card p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-foreground">ലോഗിൻ</h1>
          <p className="mt-1 text-sm text-muted-foreground">Sign in to continue</p>

          <div className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="identifier">മൊബൈൽ നമ്പർ / ഇമെയിൽ (Mobile number or email)</Label>
              <Input
                id="identifier"
                name="identifier"
                autoComplete="username"
                inputMode="email"
                required
                className="h-12 text-base"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">പാസ്‌വേഡ് (Password)</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className="h-12 text-base"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
          </div>

          {error ? (
            <p
              role="alert"
              className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}

          <Button type="submit" disabled={busy} className="mt-6 h-12 w-full text-base">
            {busy ? <Loader2 className="size-5 animate-spin" /> : null}
            ലോഗിൻ ചെയ്യുക (Sign in)
          </Button>
        </form>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          അക്കൗണ്ട് ഇല്ലേ? നിങ്ങളുടെ അഡ്മിനെ ബന്ധപ്പെടുക.
          <br />
          Accounts are created by an admin.
        </p>
      </div>
    </main>
  );
}
