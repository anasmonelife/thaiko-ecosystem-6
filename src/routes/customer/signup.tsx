import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Loader2, Lock, Phone, User } from "lucide-react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  customerSignup,
  listPublicPanchayaths,
  type PublicPanchayathOption,
} from "@/lib/customer-auth.functions";
import { MIN_PASSWORD_LENGTH } from "@/lib/phone";
import { wardNumbers } from "@/lib/roles";

export const Route = createFileRoute("/customer/signup")({
  head: () => ({
    meta: [
      { title: "രജിസ്ട്രേഷൻ (Create Account) | THAIKO" },
      {
        name: "description",
        content: "Create your Thaiko customer account to shop clothing and book stitching services.",
      },
      { property: "og:title", content: "Create Customer Account | THAIKO" },
      {
        property: "og:description",
        content: "Register with your mobile number, Panchayath, and Ward.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustomerSignupPage,
});

function CustomerSignupPage() {
  const navigate = useNavigate();
  const signupFn = useServerFn(customerSignup);
  const loadPanchayathsFn = useServerFn(listPublicPanchayaths);

  const [panchayaths, setPanchayaths] = useState<PublicPanchayathOption[]>([]);
  const [loadingLocations, setLoadingLocations] = useState(true);

  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [panchayathId, setPanchayathId] = useState("");
  const [wardNumber, setWardNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    loadPanchayathsFn()
      .then((rows) => {
        if (active) setPanchayaths(rows);
      })
      .catch(() => {
        if (active) {
          toast.error("പഞ്ചായത്ത് വിവരങ്ങൾ ലോഡ് ചെയ്യാൻ കഴിഞ്ഞില്ല (Could not load Panchayaths)");
        }
      })
      .finally(() => {
        if (active) setLoadingLocations(false);
      });
    return () => {
      active = false;
    };
  }, [loadPanchayathsFn]);

  const selectedPanchayath = useMemo(
    () => panchayaths.find((p) => p.id === panchayathId) ?? null,
    [panchayaths, panchayathId],
  );

  const wards = useMemo(
    () => (selectedPanchayath ? wardNumbers(selectedPanchayath.wardCount) : []),
    [selectedPanchayath],
  );

  function handlePanchayathChange(nextId: string) {
    setPanchayathId(nextId);
    // Reset Ward whenever Panchayath changes
    setWardNumber("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!fullName.trim()) {
      toast.error("മുഴുവൻ പേര് നൽകുക (Enter your full name)");
      return;
    }
    if (!panchayathId) {
      toast.error("പഞ്ചായത്ത് തിരഞ്ഞെടുക്കുക (Select a Panchayath)");
      return;
    }
    if (!wardNumber) {
      toast.error("വാർഡ് തിരഞ്ഞെടുക്കുക (Select a Ward)");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      toast.error(
        `പാസ്‌വേഡിന് കുറഞ്ഞത് ${MIN_PASSWORD_LENGTH} അക്ഷരങ്ങൾ വേണം (Password must be at least ${MIN_PASSWORD_LENGTH} characters)`,
      );
      return;
    }
    if (password !== confirmPassword) {
      toast.error("പാസ്‌വേഡുകൾ പൊരുത്തപ്പെടുന്നില്ല (Passwords do not match)");
      return;
    }

    setSubmitting(true);
    try {
      const result = await signupFn({
        data: {
          fullName: fullName.trim(),
          mobile,
          panchayathId,
          wardNumber: Number(wardNumber),
          password,
        },
      });
      if (!result.ok) {
        toast.error(result.error ?? "രജിസ്ട്രേഷൻ പരാജയപ്പെട്ടു (Registration failed)");
        return;
      }
      toast.success("അക്കൗണ്ട് വിജയകരമായി സൃഷ്ടിച്ചു (Account created successfully)");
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
              പുതിയ അക്കൗണ്ട്
              <span className="mt-1 block text-sm font-normal text-muted-foreground">
                Create Customer Account
              </span>
            </CardTitle>
            <CardDescription>
              വസ്ത്രങ്ങൾ വാങ്ങാനും തയ്യൽ ബുക്ക് ചെയ്യാനും രജിസ്റ്റർ ചെയ്യുക
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="signup-name">മുഴുവൻ പേര് (Full Name)</Label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="signup-name"
                    type="text"
                    autoComplete="name"
                    placeholder="നിങ്ങളുടെ പേര്"
                    className="h-11 pl-10"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="signup-mobile">മൊബൈൽ നമ്പർ (Mobile Number)</Label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="signup-mobile"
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

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="signup-panchayath">പഞ്ചായത്ത് (Panchayath)</Label>
                  <Select
                    value={panchayathId}
                    onValueChange={handlePanchayathChange}
                    disabled={submitting || loadingLocations}
                  >
                    <SelectTrigger id="signup-panchayath" className="h-11">
                      <SelectValue
                        placeholder={loadingLocations ? "ലോഡ് ചെയ്യുന്നു..." : "തിരഞ്ഞെടുക്കുക"}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {panchayaths.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="signup-ward">വാർഡ് (Ward)</Label>
                  <Select
                    value={wardNumber}
                    onValueChange={setWardNumber}
                    disabled={submitting || !selectedPanchayath}
                  >
                    <SelectTrigger id="signup-ward" className="h-11">
                      <SelectValue placeholder="തിരഞ്ഞെടുക്കുക" />
                    </SelectTrigger>
                    <SelectContent>
                      {wards.map((num) => (
                        <SelectItem key={num} value={String(num)}>
                          വാർഡ് {num} (Ward {num})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="signup-password">പാസ്‌വേഡ് (Password)</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="signup-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="കുറഞ്ഞത് 6 അക്ഷരങ്ങൾ"
                    className="h-11 pl-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="signup-confirm">
                  പാസ്‌വേഡ് സ്ഥിരീകരിക്കുക (Confirm Password)
                </Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="signup-confirm"
                    type="password"
                    autoComplete="new-password"
                    placeholder="••••••••"
                    className="h-11 pl-10"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="h-11 w-full rounded-xl" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    രജിസ്റ്റർ ചെയ്യുന്നു... (Creating account...)
                  </>
                ) : (
                  <>
                    അക്കൗണ്ട് സൃഷ്ടിക്കുക (Create Account)
                    <ArrowRight className="ml-2 size-4" />
                  </>
                )}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-muted-foreground">
              ഇതിനകം അക്കൗണ്ട് ഉണ്ടോ? (Already have an account?){" "}
              <Link to="/customer/login" className="font-semibold text-primary hover:underline">
                ലോഗിൻ ചെയ്യുക (Sign In)
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
