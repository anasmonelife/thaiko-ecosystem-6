import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Loader2, Lock, Phone } from "lucide-react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { customerLogin } from "@/lib/customer-auth.functions";

export const Route = createFileRoute("/customer/login")({
  head: () => ({
    meta: [
      { title: "കസ്റ്റമർ ലോഗിൻ (Customer Login) | THAIKO" },
      {
        name: "description",
        content: "Sign in to your Thaiko customer account using your mobile number and password.",
      },
      { property: "og:title", content: "Customer Login | THAIKO" },
      {
        property: "og:description",
        content: "Access your Thaiko orders, stitching bookings, and saved measurement profiles.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustomerLoginPage,
});

function CustomerLoginPage() {
  const navigate = useNavigate();
  const loginFn = useServerFn(customerLogin);

  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mobile.trim() || !password) {
      toast.error("മൊബൈൽ നമ്പറും പാസ്‌വേഡും നൽകുക (Enter mobile number and password)");
      return;
    }

    setSubmitting(true);
    try {
      const result = await loginFn({ data: { mobile, password } });
      if (!result.ok) {
        toast.error(result.error ?? "ലോഗിൻ പരാജയപ്പെട്ടു (Login failed)");
        return;
      }
      toast.success("വിജയകരമായി ലോഗിൻ ചെയ്തു (Signed in successfully)");
      await navigate({ to: "/customer" });
    } catch {
      toast.error("സെർവറുമായി ബന്ധപ്പെടാൻ കഴിഞ്ഞില്ല (Could not connect to server)");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link to="/customer" aria-label="Thaiko Home">
            <Brand />
          </Link>
        </div>

        <Card className="rounded-2xl shadow-sm">
          <CardHeader className="space-y-1 text-center">
            <CardTitle className="text-2xl font-bold">
              കസ്റ്റമർ ലോഗിൻ
              <span className="mt-1 block text-sm font-normal text-muted-foreground">
                Customer Sign In
              </span>
            </CardTitle>
            <CardDescription>
              നിങ്ങളുടെ മൊബൈൽ നമ്പറും പാസ്‌വേഡും ഉപയോഗിച്ച് പ്രവേശിക്കുക
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="customer-mobile">മൊബൈൽ നമ്പർ (Mobile Number)</Label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="customer-mobile"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    placeholder="9876543210"
                    className="h-11 pl-10"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="customer-password">പാസ്‌വേഡ് (Password)</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="customer-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="h-11 pl-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="h-11 w-full rounded-xl" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    ലോഗിൻ ചെയ്യുന്നു... (Signing in...)
                  </>
                ) : (
                  <>
                    ലോഗിൻ ചെയ്യുക (Sign In)
                    <ArrowRight className="ml-2 size-4" />
                  </>
                )}
              </Button>
            </form>

            <div className="mt-6 space-y-2 text-center text-sm text-muted-foreground">
              <p>
                പുതിയ അക്കൗണ്ട് വേണോ? (New to Thaiko?){" "}
                <Link to="/customer/signup" className="font-semibold text-primary hover:underline">
                  രജിസ്റ്റർ ചെയ്യുക (Create Account)
                </Link>
              </p>
              <p>
                <Link to="/auth" className="text-xs hover:underline">
                  സ്റ്റാഫ് ലോഗിൻ (Staff Sign In)
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
