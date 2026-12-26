import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import type { AppRole } from "./roles";

export type Me = { id: string; email: string; fullName: string; roles: AppRole[] };

export const meQuery = (userId: string, email: string) =>
  queryOptions({
    queryKey: ["me", userId],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Me> => {
      const [roles, profile] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", userId),
        supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
      ]);
      if (roles.error) throw roles.error;
      if (profile.error) throw profile.error;
      return {
        id: userId,
        email,
        fullName: profile.data?.full_name ?? "",
        roles: roles.data.map((row) => row.role),
      };
    },
  });

export type StaffMember = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  createdAt: string;
  roles: AppRole[];
};

export const staffQuery = queryOptions({
  queryKey: ["staff"],
  queryFn: async (): Promise<StaffMember[]> => {
    const [profiles, roles] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, phone, created_at")
        .order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    if (profiles.error) throw profiles.error;
    if (roles.error) throw roles.error;
    return profiles.data.map((profile) => ({
      id: profile.id,
      fullName: profile.full_name,
      email: profile.email,
      phone: profile.phone,
      createdAt: profile.created_at,
      roles: roles.data.filter((row) => row.user_id === profile.id).map((row) => row.role),
    }));
  },
});

export type Panchayath = {
  id: string;
  name: string;
  wardCount: number;
  state: string;
  district: string;
};

export const panchayathsQuery = queryOptions({
  queryKey: ["panchayaths"],
  queryFn: async (): Promise<Panchayath[]> => {
    const { data, error } = await supabase
      .from("panchayaths")
      .select("id, name, ward_count, state, district")
      .order("name");
    if (error) throw error;
    return data.map((row) => ({
      id: row.id,
      name: row.name,
      wardCount: row.ward_count,
      state: row.state,
      district: row.district,
    }));
  },
});
