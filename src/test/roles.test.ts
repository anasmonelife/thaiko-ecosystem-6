import { describe, expect, it } from "vitest";

import { canCreateRole, creatableRoles, wardNumbers } from "@/lib/roles";

describe("who can create which staff role", () => {
  it("lets a super admin create admins, fashion designers, measurement experts and tailors", () => {
    expect(creatableRoles(["super_admin"])).toEqual([
      "admin",
      "fashion_designer",
      "measurement_expert",
      "tailor",
    ]);
  });

  it("lets an admin create fashion designers, measurement experts and tailors, but not admins", () => {
    expect(canCreateRole(["admin"], "fashion_designer")).toBe(true);
    expect(canCreateRole(["admin"], "measurement_expert")).toBe(true);
    expect(canCreateRole(["admin"], "tailor")).toBe(true);
    expect(canCreateRole(["admin"], "admin")).toBe(false);
  });

  it("lets nobody create a super admin", () => {
    expect(canCreateRole(["super_admin"], "super_admin")).toBe(false);
    expect(canCreateRole(["admin"], "super_admin")).toBe(false);
  });

  it("lets designers, experts and tailors create no one", () => {
    expect(creatableRoles(["fashion_designer"])).toEqual([]);
    expect(creatableRoles(["measurement_expert"])).toEqual([]);
    expect(creatableRoles(["tailor"])).toEqual([]);
    expect(creatableRoles([])).toEqual([]);
  });
});

describe("panchayath wards", () => {
  it("gives wards 1 to 25 for a ward count of 25", () => {
    const wards = wardNumbers(25);
    expect(wards).toHaveLength(25);
    expect(wards[0]).toBe(1);
    expect(wards[24]).toBe(25);
  });

  it("gives no wards for an invalid count", () => {
    expect(wardNumbers(0)).toEqual([]);
    expect(wardNumbers(2.5)).toEqual([]);
  });
});
