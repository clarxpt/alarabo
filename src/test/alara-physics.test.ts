import { describe, expect, it } from "vitest";
import { angulationFactor, computeDose, riskLevel, type DoseInput } from "@/lib/alara/physics";

const base: DoseInput = {
  procedure: "ortho",
  minutes: 1,
  distance: 1,
  apron: "none",
  thyroidGlasses: false,
};

describe("Illustrative dose model", () => {
  it("scales with time and inverse square distance", () => {
    expect(computeDose(base).dose).toBe(8);
    expect(computeDose({ ...base, minutes: 2 }).dose).toBe(16);
    expect(computeDose({ ...base, distance: 2 }).dose).toBe(2);
  });
  it("applies illustrative apron transmission", () => {
    expect(computeDose({ ...base, apron: "pb025" }).dose).toBeCloseTo(8 * Math.exp(-2));
    expect(computeDose({ ...base, apron: "pb05" }).dose).toBeCloseTo(8 * Math.exp(-4));
  });
  it("does not assign a whole-body reduction to local PPE", () => {
    expect(computeDose({ ...base, thyroidGlasses: true }).dose).toBe(computeDose(base).dose);
  });
  it("uses a minimum distance and rejects invalid inputs", () => {
    expect(computeDose({ ...base, distance: 0 }).dose).toBe(32);
    expect(() => computeDose({ ...base, minutes: -1 })).toThrow();
    expect(() => computeDose({ ...base, distance: NaN })).toThrow();
    expect(() => computeDose({ ...base, patientSide: NaN })).toThrow();
  });
  it("keeps illustrative display thresholds", () => {
    expect(riskLevel(4.99)).toBe("safe");
    expect(riskLevel(5)).toBe("warn");
    expect(riskLevel(20)).toBe("warn");
    expect(riskLevel(20.01)).toBe("danger");
  });
});

describe("C-arm angulation (Kuon 2004)", () => {
  const RIGHT = 1;
  const LEFT = -1;
  it("gives both sides of the table the same factor in PA", () => {
    for (const side of [RIGHT, LEFT, 0, 0.3]) expect(angulationFactor(0, 0, side)).toBe(1);
  });
  it("matches the published endpoints on the patient's right (operator position)", () => {
    expect(angulationFactor(100, 0, RIGHT)).toBeCloseTo(10.6);
    expect(angulationFactor(-100, 0, RIGHT)).toBeCloseTo(2.4);
  });
  it("never goes below or above PA between PA and RAO 20", () => {
    expect(angulationFactor(-10, 0, RIGHT)).toBe(1);
    expect(angulationFactor(-20, 0, RIGHT)).toBe(1);
    expect(angulationFactor(-30, 0, RIGHT)).toBeGreaterThan(1);
  });
  it("mirrors the curve for the other side of the table", () => {
    expect(angulationFactor(100, 0, LEFT)).toBeCloseTo(2.4);
    expect(angulationFactor(-100, 0, LEFT)).toBeCloseTo(10.6);
  });
  it("applies 2.5x at 30 degrees cranial or caudal", () => {
    expect(angulationFactor(0, 30)).toBeCloseTo(2.5);
    expect(angulationFactor(0, -30)).toBeCloseTo(2.5);
  });
});
