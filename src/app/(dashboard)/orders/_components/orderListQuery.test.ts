import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_SORT,
  initialOrderFilters,
  orderListQueryFromSearchParams,
  searchParamsFromOrderListQuery,
  type OrderListQuery,
} from "./orderListQuery";

const read = (query: string) => orderListQueryFromSearchParams(new URLSearchParams(query));

/** Ghi lên URL như `useUrlSearchParams.write`: bỏ key `undefined`, rồi đọc lại */
function roundTrip(query: OrderListQuery) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParamsFromOrderListQuery(query))) {
    if (value !== undefined) params.set(key, value);
  }
  return { url: params.toString(), query: orderListQueryFromSearchParams(params) };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 24, 10, 0, 0));
});
afterEach(() => vi.useRealTimers());

describe("đọc danh sách đơn từ URL", () => {
  it("URL trống là mặc định: 30 ngày qua, trang 1, mới nhất trước", () => {
    expect(read("")).toEqual({
      filters: {
        keyword: "",
        status: undefined,
        paymentStatus: undefined,
        paymentMethod: undefined,
        source: undefined,
        dateRange: { preset: "last30", from: "2026-11-25", to: "2026-12-24" },
      },
      sort: DEFAULT_SORT,
      page: 1,
      pageSize: 10,
    });
  });

  it("đọc đủ bộ lọc, sắp xếp và trang", () => {
    expect(
      read("q=DH2026&status=pending&pay=paid&method=stripe&source=facebook&date=all&sort=total&order=asc&page=3&pageSize=50"),
    ).toEqual({
      filters: {
        keyword: "DH2026",
        status: "pending",
        paymentStatus: "paid",
        paymentMethod: "stripe",
        source: "facebook",
        dateRange: { preset: "all" },
      },
      sort: { sortBy: "total", sortOrder: "ASC" },
      page: 3,
      pageSize: 50,
    });
  });

  it("giá trị lạ (sửa tay, link cũ) bị bỏ qua, không gửi xuống backend", () => {
    const query = read("status=on_hold&pay=maybe&method=crypto&source=x&date=nextYear&sort=password&page=-1&pageSize=abc");

    expect(query.filters).toMatchObject({
      status: undefined,
      paymentStatus: undefined,
      paymentMethod: undefined,
      source: undefined,
      dateRange: { preset: "last30" },
    });
    expect(query).toMatchObject({ sort: DEFAULT_SORT, page: 1, pageSize: 10 });
  });

  it("pageSize bị chặn ở 100", () => {
    expect(read("pageSize=100000").pageSize).toBe(100);
  });

  it("khoảng ngày tuỳ chọn mang ngày cụ thể; ngày sai định dạng bị bỏ", () => {
    expect(read("date=custom&from=2026-12-01&to=2026-12-10").filters.dateRange).toEqual({
      preset: "custom",
      from: "2026-12-01",
      to: "2026-12-10",
    });
    expect(read("date=custom&from=01/12/2026&to=x").filters.dateRange).toEqual({
      preset: "custom",
      from: undefined,
      to: undefined,
    });
  });

  it("link 'hôm nay' lưu từ hôm trước vẫn ra đơn của hôm nay", () => {
    expect(read("date=today").filters.dateRange).toMatchObject({ from: "2026-12-24", to: "2026-12-24" });

    vi.setSystemTime(new Date(2026, 11, 25, 9, 0, 0));
    expect(read("date=today").filters.dateRange).toMatchObject({ from: "2026-12-25", to: "2026-12-25" });
  });
});

describe("ghi danh sách đơn lên URL", () => {
  it("mặc định thì URL trống", () => {
    const { url } = roundTrip({
      filters: initialOrderFilters(),
      sort: DEFAULT_SORT,
      page: 1,
      pageSize: 10,
    });

    expect(url).toBe("");
  });

  it("ghi rồi đọc lại ra đúng trạng thái cũ", () => {
    const query: OrderListQuery = {
      filters: {
        keyword: "山田",
        status: "shipping",
        paymentStatus: "unpaid",
        paymentMethod: "cod",
        source: "website",
        dateRange: { preset: "custom", from: "2026-12-01", to: "2026-12-10" },
      },
      sort: { sortBy: "total", sortOrder: "DESC" },
      page: 4,
      pageSize: 20,
    };

    expect(roundTrip(query).query).toEqual(query);
  });

  it("'tất cả thời gian' được ghi rõ, vì bỏ trống nghĩa là 30 ngày qua", () => {
    const { url, query } = roundTrip({
      filters: { keyword: "", dateRange: { preset: "all" } },
      sort: DEFAULT_SORT,
      page: 1,
      pageSize: 10,
    });

    expect(url).toBe("date=all");
    expect(query.filters.dateRange).toEqual({ preset: "all" });
  });

  it("preset không ghi ngày cụ thể lên URL", () => {
    const params = searchParamsFromOrderListQuery({
      filters: { keyword: "", dateRange: { preset: "last7", from: "2026-12-18", to: "2026-12-24" } },
      sort: DEFAULT_SORT,
      page: 1,
      pageSize: 10,
    });

    expect(params).toMatchObject({ date: "last7", from: undefined, to: undefined });
  });

  it("từ khoá chỉ có khoảng trắng thì không ghi", () => {
    const params = searchParamsFromOrderListQuery({
      filters: { keyword: "   ", dateRange: { preset: "last30" } },
      sort: DEFAULT_SORT,
      page: 1,
      pageSize: 10,
    });

    expect(params.q).toBeUndefined();
  });
});
