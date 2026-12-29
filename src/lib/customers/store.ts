import { supabase } from "@/integrations/supabase/client";
import type { CustomerInput, CustomerRecord, PanchayathOption } from "./types";

const CUSTOMER_COLUMNS =
  "id, full_name, phone, panchayath_id, ward_number, address_note, created_by, created_at, updated_at";

export async function listCustomers(): Promise<CustomerRecord[]> {
  const { data, error } = await supabase
    .from("customers")
    .select(CUSTOMER_COLUMNS)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as CustomerRecord[];
}

export async function listPanchayathOptions(): Promise<PanchayathOption[]> {
  const { data, error } = await supabase
    .from("panchayaths")
    .select("id, name, district, state, ward_count")
    .order("name", { ascending: true });

  if (error) throw error;
  return (data ?? []) as PanchayathOption[];
}

export async function createCustomer(input: CustomerInput): Promise<CustomerRecord> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    throw new Error("ലോഗിൻ ചെയ്യുക (Please sign in)");
  }

  const { data, error } = await supabase
    .from("customers")
    .insert({
      full_name: input.full_name,
      phone: input.phone,
      panchayath_id: input.panchayath_id,
      ward_number: input.ward_number,
      address_note: input.address_note,
      created_by: userData.user.id,
    })
    .select(CUSTOMER_COLUMNS)
    .single();

  if (error) throw error;
  return data as CustomerRecord;
}

export async function updateCustomer(id: string, input: CustomerInput): Promise<CustomerRecord> {
  const { data, error } = await supabase
    .from("customers")
    .update({
      full_name: input.full_name,
      phone: input.phone,
      panchayath_id: input.panchayath_id,
      ward_number: input.ward_number,
      address_note: input.address_note,
    })
    .eq("id", id)
    .select(CUSTOMER_COLUMNS)
    .single();

  if (error) throw error;
  return data as CustomerRecord;
}
