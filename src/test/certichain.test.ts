import { describe, expect, it } from "vitest";
import { hitungStatus } from "@/lib/certichain";

const all = { bentuk: true, warna: true, aroma: true, kadarAir: true };
describe("hitungStatus", () => {
  it("valid when local indicators pass and AI score high", () => {
    expect(hitungStatus({ indikator: all, ai: { kemurnian: 95, panjang: 92, kapur: 5 } })).toBe("valid");
  });
  it("palsu when most local indicators fail", () => {
    expect(hitungStatus({ indikator: { ...all, warna: false, aroma: false }, ai: { kemurnian: 95, panjang: 92, kapur: 5 } })).toBe("palsu");
  });
  it("menunggu when borderline", () => {
    expect(hitungStatus({ indikator: { ...all, aroma: false }, ai: { kemurnian: 75, panjang: 75, kapur: 20 } })).toBe("menunggu");
  });
});
