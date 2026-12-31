import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { MIN_PASSWORD_LENGTH, mobileToLoginEmail, normalizeMobile } from "./phone";
import { canCreateRole, isAdminRole } from "./roles";

const createStaffSchema = z
  .object({
    fullName: z.string().trim().min(1).max(100),
    mobile: z.string().max(20),
    password: z.string().min(MIN_PASSWORD_LENGTH).max(72),
    role: z.enum(["admin", "fashion_designer", "measurement_expert", "tailor"]),
    panchayathId: z.string().uuid().nullable().optional(),
  })
  .superRefine((val, ctx) => {
    if (
      (val.role === "measurement_expert" || val.role === "tailor") &&
      !val.panchayathId
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["panchayathId"],
        message: "പഞ്ചായത്ത് തിരഞ്ഞെടുക്കുക (Panchayath is required for this role)",
      });
    }
  });

export type CreateStaffResult =
  | { ok: true }
  | { ok: false; reason: "forbidden" | "invalid_mobile" | "mobile_taken" | "panchayath_required" | "failed" };

export const createStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => createStaffSchema.parse(input))
  .handler(async ({ data, context }): Promise<CreateStaffResult> => {
    const mobile = normalizeMobile(data.mobile);
    if (!mobile) return { ok: false, reason: "invalid_mobile" };

    if (
      (data.role === "measurement_expert" || data.role === "tailor") &&
      !data.panchayathId
    ) {
      return { ok: false, reason: "panchayath_required" };
    }

    const { data: roleRows, error: roleError } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    if (roleError) {
      console.error("[createStaff] could not read caller roles", roleError.message);
      return { ok: false, reason: "failed" };
    }
    const callerRoles = roleRows.map((row) => row.role);
    if (!canCreateRole(callerRoles, data.role)) {
      return { ok: false, reason: "forbidden" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: mobileToLoginEmail(mobile),
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName, mobile },
    });
    if (createError || !created.user) {
      const taken =
        createError?.code === "email_exists" || /already/i.test(createError?.message ?? "");
      if (!taken) console.error("[createStaff] could not create account", createError?.message);
      return { ok: false, reason: taken ? "mobile_taken" : "failed" };
    }
    const newUserId = created.user.id;

    const { error: profileError } = await supabaseAdmin.from("profiles").insert({
      id: newUserId,
      full_name: data.fullName,
      phone: mobile,
      panchayath_id: data.panchayathId ?? null,
      created_by: context.userId,
    } as never);
    const { error: assignError } = profileError
      ? { error: profileError }
      : await supabaseAdmin.from("user_roles").insert({ user_id: newUserId, role: data.role });

    if (assignError) {
      console.error("[createStaff] could not save profile or role", assignError.message);
      await supabaseAdmin.auth.admin.deleteUser(newUserId);
      return { ok: false, reason: "failed" };
    }

    return { ok: true };
  });

const updateStaffPanchayathSchema = z.object({
  staffId: z.string().uuid(),
  panchayathId: z.string().uuid().nullable(),
});

export const updateStaffPanchayath = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => updateStaffPanchayathSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const { data: roleRows, error: roleError } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    if (roleError) return { ok: false, error: "റോൾ പരിശോധിക്കാൻ കഴിഞ്ഞില്ല" };

    const callerRoles = roleRows.map((row) => row.role);
    if (!isAdminRole(callerRoles)) {
      return { ok: false, error: "അനുമതിയില്ല (Admin access required)" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ panchayath_id: data.panchayathId } as never)
      .eq("id", data.staffId);

    if (error) return { ok: false, error: "പഞ്ചായത്ത് അപ്ഡേറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല" };
    return { ok: true };
  });
