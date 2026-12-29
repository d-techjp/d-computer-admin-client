import { describe, expect, it } from "vitest";

import {
  asArray,
  asBoolean,
  asEnum,
  asIsoDate,
  asNumber,
  asOptionalEnum,
  asOptionalNumber,
  asOptionalString,
  asRecord,
  asString,
  asStringArray,
} from "./parse";

describe("asNumber", () => {
  it("đọc cột numeric của Postgres (về dưới dạng chuỗi)", () => {
    expect(asNumber("15990000.00")).toBe(15_990_000);
    expect(asNumber("0")).toBe(0);
    expect(asNumber(12800)).toBe(12800);
  });

  it.each([undefined, null, "", "  ", "abc", "12abc", NaN, Infinity, {}, [], true])(
    "%j không phải số: trả giá trị mặc định",
    (value) => {
      expect(asNumber(value)).toBe(0);
      expect(asNumber(value, 7)).toBe(7);
      expect(asOptionalNumber(value)).toBeUndefined();
    },
  );

  it("asOptionalNumber phân biệt được 0 với thiếu giá trị", () => {
    expect(asOptionalNumber("0")).toBe(0);
    expect(asOptionalNumber(0)).toBe(0);
  });
});

describe("chuỗi", () => {
  it("asString chỉ nhận chuỗi", () => {
    expect(asString("abc")).toBe("abc");
    expect(asString(123)).toBe("");
    expect(asString(null, "mặc định")).toBe("mặc định");
  });

  it("asOptionalString coi chuỗi rỗng là không có", () => {
    expect(asOptionalString("")).toBeUndefined();
    expect(asOptionalString(null)).toBeUndefined();
    expect(asOptionalString("x")).toBe("x");
  });

  it("asIsoDate thiếu thì trả epoch để cột ngày vẫn sắp xếp được", () => {
    expect(asIsoDate("2026-12-24T00:00:00.000Z")).toBe("2026-12-24T00:00:00.000Z");
    expect(asIsoDate(undefined)).toBe("1970-01-01T00:00:00.000Z");
  });
});

describe("asBoolean", () => {
  it('nhận cả chuỗi "true" / "false" (response qua multipart)', () => {
    expect(asBoolean(true)).toBe(true);
    expect(asBoolean("true")).toBe(true);
    expect(asBoolean("false", true)).toBe(false);
  });

  it("giá trị khác thì trả mặc định, không ép kiểu truthy", () => {
    expect(asBoolean(1)).toBe(false);
    expect(asBoolean("yes")).toBe(false);
    expect(asBoolean(undefined, true)).toBe(true);
  });
});

describe("asEnum", () => {
  const STATUSES = ["pending", "completed"] as const;

  it("giá trị ngoài tập cho phép thì trả mặc định", () => {
    expect(asEnum("completed", STATUSES, "pending")).toBe("completed");
    expect(asEnum("shipped", STATUSES, "pending")).toBe("pending");
    expect(asEnum(undefined, STATUSES, "pending")).toBe("pending");
  });

  it("asOptionalEnum trả undefined thay vì mặc định", () => {
    expect(asOptionalEnum("shipped", STATUSES)).toBeUndefined();
    expect(asOptionalEnum("pending", STATUSES)).toBe("pending");
  });
});

describe("cấu trúc", () => {
  it("asRecord trả object rỗng cho mọi thứ không phải object", () => {
    expect(asRecord({ a: 1 })).toEqual({ a: 1 });
    for (const value of [null, undefined, "x", 1, [1, 2]]) expect(asRecord(value)).toEqual({});
  });

  it("asArray và asStringArray", () => {
    expect(asArray("x")).toEqual([]);
    expect(asArray([1])).toEqual([1]);
    expect(asStringArray(["a", 1, null, "b"])).toEqual(["a", "b"]);
  });
});
