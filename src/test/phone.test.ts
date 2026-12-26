import { describe, expect, it } from "vitest";

import { loginIdentifierToEmail, normalizeMobile } from "@/lib/phone";

describe("sign-in identifier", () => {
  it("keeps an email as the login for the super admin", () => {
    expect(loginIdentifierToEmail(" ElifeThaiko@gmail.com ")).toBe("elifethaiko@gmail.com");
  });

  it("signs staff in by mobile number, however it is typed", () => {
    const login = loginIdentifierToEmail("9876543210");
    expect(login).not.toBeNull();
    expect(loginIdentifierToEmail("+91 98765 43210")).toBe(login);
    expect(loginIdentifierToEmail("098765-43210")).toBe(login);
  });

  it("rejects something that is neither an email nor a mobile number", () => {
    expect(loginIdentifierToEmail("12345")).toBeNull();
    expect(normalizeMobile("1234567890")).toBeNull();
  });
});
