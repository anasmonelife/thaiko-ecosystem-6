// Staff sign in with a mobile number. Supabase Auth needs an email, so each staff
// account gets a fixed login address derived from the number; it never receives mail.
const STAFF_LOGIN_DOMAIN = "staff.thaiko.local";
const CUSTOMER_LOGIN_DOMAIN = "customer.thaiko.local";

/** Returns the 10-digit Indian mobile number, or null when the input is not one. */
export function normalizeMobile(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export function mobileToLoginEmail(mobile: string): string {
  return `${mobile}@${STAFF_LOGIN_DOMAIN}`;
}

export function customerMobileToLoginEmail(mobile: string): string {
  return `${mobile}@${CUSTOMER_LOGIN_DOMAIN}`;
}

/** Turns what a person typed on the staff sign-in screen into the address Supabase Auth knows. */
export function loginIdentifierToEmail(input: string): string | null {
  const value = input.trim();
  if (value.includes("@")) return value.toLowerCase();
  const mobile = normalizeMobile(value);
  return mobile ? mobileToLoginEmail(mobile) : null;
}

export const MIN_PASSWORD_LENGTH = 6;
