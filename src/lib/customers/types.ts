export interface PanchayathOption {
  id: string;
  name: string;
  district: string;
  state: string;
  ward_count: number;
}

export interface CustomerRecord {
  id: string;
  full_name: string;
  phone: string;
  panchayath_id: string | null;
  ward_number: number | null;
  address_note: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerInput {
  full_name: string;
  phone: string;
  panchayath_id: string | null;
  ward_number: number | null;
  address_note: string | null;
}

/** Keeps digits only and strips optional +91 / leading 0 prefixes when pasted. */
export function normalizeCustomerPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits.slice(0, 10);
}

export function isValidCustomerPhone(raw: string): boolean {
  return /^[0-9]{10}$/.test(normalizeCustomerPhone(raw));
}

export function validateCustomerInput(
  input: CustomerInput,
  selectedPanchayath?: PanchayathOption | null,
): { ok: true; value: CustomerInput } | { ok: false; errorMl: string; errorEn: string } {
  const fullName = input.full_name.trim();
  if (!fullName) {
    return {
      ok: false,
      errorMl: "ഉപഭോക്താവിന്റെ പേര് നൽകുക",
      errorEn: "Enter the customer's full name",
    };
  }

  const phone = normalizeCustomerPhone(input.phone);
  if (!/^[0-9]{10}$/.test(phone)) {
    return {
      ok: false,
      errorMl: "ശരിയായ 10 അക്ക മൊബൈൽ നമ്പർ നൽകുക",
      errorEn: "Enter a valid 10-digit mobile number",
    };
  }

  if (input.ward_number !== null) {
    if (!input.panchayath_id || !selectedPanchayath) {
      return {
        ok: false,
        errorMl: "വാർഡ് തിരഞ്ഞെടുക്കുന്നതിന് മുമ്പ് പഞ്ചായത്ത് തിരഞ്ഞെടുക്കുക",
        errorEn: "Select a panchayath before selecting a ward",
      };
    }
    if (
      !Number.isInteger(input.ward_number) ||
      input.ward_number < 1 ||
      input.ward_number > selectedPanchayath.ward_count
    ) {
      return {
        ok: false,
        errorMl: `വാർഡ് നമ്പർ 1 മുതൽ ${selectedPanchayath.ward_count} വരെയായിരിക്കണം`,
        errorEn: `Ward number must be between 1 and ${selectedPanchayath.ward_count}`,
      };
    }
  }

  const note = input.address_note?.trim() || null;
  return {
    ok: true,
    value: {
      full_name: fullName,
      phone,
      panchayath_id: input.panchayath_id || null,
      ward_number: input.ward_number,
      address_note: note,
    },
  };
}

export function filterCustomers(
  customers: readonly CustomerRecord[],
  query: string,
): CustomerRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...customers];
  const digits = q.replace(/\D/g, "");
  return customers.filter((customer) => {
    if (customer.full_name.toLowerCase().includes(q)) return true;
    if (digits && customer.phone.includes(digits)) return true;
    return false;
  });
}
