import { createServerFn } from "@tanstack/react-start";
import { normalizeMobile } from "@/lib/phone";
import {
  hashPassword,
  verifyPassword,
  generateSessionToken,
  sha256,
  setCustomerSessionCookie,
  clearCustomerSessionCookie,
  getCustomerSessionToken,
} from "./customer-auth.server";

export interface PublicPanchayathOption {
  id: string;
  name: string;
  district: string;
  wardCount: number;
}

export const listPublicPanchayaths = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublicPanchayathOption[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("panchayaths")
      .select("id, name, district, ward_count")
      .order("name", { ascending: true })
      .limit(500);

    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id,
      name: row.name,
      district: row.district,
      wardCount: row.ward_count,
    }));
  },
);

export interface CustomerAuthResult {
  ok: boolean;
  error?: string;
  customer?: {
    id: string;
    fullName: string;
    phone: string;
    panchayathId: string | null;
    wardNumber: number | null;
  };
}

export const customerSignup = createServerFn({ method: "POST" })
  .inputValidator(
    (input: {
      fullName: string;
      mobile: string;
      panchayathId: string;
      wardNumber: number;
      password: string;
    }) => input
  )
  .handler(async ({ data }): Promise<CustomerAuthResult> => {
    const mobile = normalizeMobile(data.mobile);
    if (!mobile) {
      return { ok: false, error: "സാധുവായ 10 അക്ക മൊബൈൽ നമ്പർ നൽകുക (Invalid 10-digit mobile number)" };
    }
    if (data.password.length < 6) {
      return { ok: false, error: "പാസ്‌വേഡിന് കുറഞ്ഞത് 6 അക്ഷരങ്ങൾ വേണം (Password must be at least 6 characters)" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Check duplicate mobile in customers
    const { data: existing } = await supabaseAdmin
      .from("customers")
      .select("id")
      .eq("phone", mobile)
      .maybeSingle();

    if (existing) {
      return { ok: false, error: "ഈ മൊബൈൽ നമ്പറിൽ ഇതിനകം അക്കൗണ്ട് ഉണ്ട് (An account already exists with this mobile number)" };
    }

    // Hash password
    const { hash, salt } = await hashPassword(data.password);

    // Create customer record
    const { data: customer, error: custErr } = await supabaseAdmin
      .from("customers")
      .insert({
        full_name: data.fullName.trim(),
        phone: mobile,
        panchayath_id: data.panchayathId || null,
        ward_number: data.wardNumber || null,
      })
      .select("id, full_name, phone, panchayath_id, ward_number")
      .single();

    if (custErr || !customer) {
      return { ok: false, error: "രജിസ്ട്രേഷൻ പരാജയപ്പെട്ടു (Registration failed)" };
    }

    // Save credentials in secured table
    await supabaseAdmin.from("customer_credentials").insert({
      customer_id: customer.id,
      password_hash: hash,
      password_salt: salt,
    });

    // Create session
    const rawToken = generateSessionToken();
    const tokenHash = await sha256(rawToken);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString();

    await supabaseAdmin.from("customer_sessions").insert({
      token_hash: tokenHash,
      customer_id: customer.id,
      expires_at: expiresAt,
    });

    setCustomerSessionCookie(rawToken);

    return {
      ok: true,
      customer: {
        id: customer.id,
        fullName: customer.full_name,
        phone: customer.phone,
        panchayathId: customer.panchayath_id,
        wardNumber: customer.ward_number,
      },
    };
  });

export const customerLogin = createServerFn({ method: "POST" })
  .inputValidator((input: { mobile: string; password: string }) => input)
  .handler(async ({ data }): Promise<CustomerAuthResult> => {
    const mobile = normalizeMobile(data.mobile);
    if (!mobile) {
      return { ok: false, error: "സാധുവായ 10 അക്ക മൊബൈൽ നമ്പർ നൽകുക (Invalid mobile number)" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Fetch customer by normalized mobile
    const { data: customer } = await supabaseAdmin
      .from("customers")
      .select("id, full_name, phone, panchayath_id, ward_number")
      .eq("phone", mobile)
      .maybeSingle();

    if (!customer) {
      return { ok: false, error: "മൊബൈൽ നമ്പറോ പാസ്‌വേഡോ തെറ്റാണ് (Invalid mobile or password)" };
    }

    // Fetch credentials
    const { data: creds } = await supabaseAdmin
      .from("customer_credentials")
      .select("password_hash, password_salt")
      .eq("customer_id", customer.id)
      .maybeSingle();

    if (!creds) {
      return { ok: false, error: "ഈ അക്കൗണ്ടിന് പാസ്‌വേഡ് സജ്ജമാക്കിയിട്ടില്ല (No password set for this account)" };
    }

    const valid = await verifyPassword(data.password, creds.password_hash, creds.password_salt);
    if (!valid) {
      return { ok: false, error: "മൊബൈൽ നമ്പറോ പാസ്‌വേഡോ തെറ്റാണ് (Invalid mobile or password)" };
    }

    // Create session
    const rawToken = generateSessionToken();
    const tokenHash = await sha256(rawToken);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString();

    await supabaseAdmin.from("customer_sessions").insert({
      token_hash: tokenHash,
      customer_id: customer.id,
      expires_at: expiresAt,
    });

    setCustomerSessionCookie(rawToken);

    return {
      ok: true,
      customer: {
        id: customer.id,
        fullName: customer.full_name,
        phone: customer.phone,
        panchayathId: customer.panchayath_id,
        wardNumber: customer.ward_number,
      },
    };
  });

export const getCustomerSession = createServerFn({ method: "GET" }).handler(
  async (): Promise<CustomerAuthResult> => {
    const rawToken = getCustomerSessionToken();
    if (!rawToken) return { ok: false };

    const tokenHash = await sha256(rawToken);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: session } = await supabaseAdmin
      .from("customer_sessions")
      .select("customer_id, expires_at")
      .eq("token_hash", tokenHash)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();

    if (!session) {
      clearCustomerSessionCookie();
      return { ok: false };
    }

    const { data: customer } = await supabaseAdmin
      .from("customers")
      .select("id, full_name, phone, panchayath_id, ward_number")
      .eq("id", session.customer_id)
      .maybeSingle();

    if (!customer) {
      clearCustomerSessionCookie();
      return { ok: false };
    }

    return {
      ok: true,
      customer: {
        id: customer.id,
        fullName: customer.full_name,
        phone: customer.phone,
        panchayathId: customer.panchayath_id,
        wardNumber: customer.ward_number,
      },
    };
  }
);

export const customerLogout = createServerFn({ method: "POST" }).handler(async () => {
  const rawToken = getCustomerSessionToken();
  if (rawToken) {
    const tokenHash = await sha256(rawToken);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("customer_sessions").delete().eq("token_hash", tokenHash);
  }
  clearCustomerSessionCookie();
  return { ok: true };
});
