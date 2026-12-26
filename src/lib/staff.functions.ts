import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { MIN_PASSWORD_LENGTH, mobileToLoginEmail, normalizeMobile } from "./phone";
import { canCreateRole } from "./roles";

const createStaffSchema = z.object({
  fullName: z.string().trim().min(1).max(100),
  mobile: z.string().max(20),
  password: z.string().min(MIN_PASSWORD_LENGTH).max(72),
  role: z.enum(["admin", "fashion_designer", "measurement_expert", "tailor"]),
});

export type CreateStaffResult =
  { ok: true } | { ok: false; reason: "forbidden" | "invalid_mobile" | "mobile_taken" | "failed" };

export const createStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => createStaffSchema.parse(input))
  .handler(async ({ data, context }): Promise<CreateStaffResult> => {
    const mobile = normalizeMobile(data.mobile);
    if (!mobile) return { ok: false, reason: "invalid_mobile" };

    // Decide what the caller may create from their own roles, read as the caller.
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
      created_by: context.userId,
    });
    const { error: assignError } = profileError
      ? { error: profileError }
      : await supabaseAdmin.from("user_roles").insert({ user_id: newUserId, role: data.role });

    if (assignError) {
      // Never leave an account behind without a profile and role.
      console.error("[createStaff] could not save profile or role", assignError.message);
      await supabaseAdmin.auth.admin.deleteUser(newUserId);
      return { ok: false, reason: "failed" };
    }

    return { ok: true };
  });
