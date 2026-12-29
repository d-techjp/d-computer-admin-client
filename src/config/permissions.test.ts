import { describe, expect, it } from "vitest";

import { APP_PERMISSIONS, type AppPermission } from "@/types/auth";

import { menuConfig, type MenuItemConfig } from "./menuConfig";
import { canAccessPath, requiredPermissionFor, ROUTE_PERMISSIONS } from "./permissions";
import routes from "./routes";

describe("requiredPermissionFor", () => {
  it.each<[string, AppPermission]>([
    [routes.dashboard, "dashboard.view"],
    [routes.products.index, "product.manage"],
    [routes.products.new, "product.manage"],
    [routes.products.detail("abc"), "product.manage"],
    [routes.orders.detail("abc"), "orders.manage"],
    [routes.pos, "orders.manage"],
    [routes.warehouse.stockIn, "inventory.manage"],
    [routes.users.admins.new, "user.admin.manage"],
    [routes.settings.apiKeys, "api_keys.manage"],
  ])("%s cần %s", (path, permission) => {
    expect(requiredPermissionFor(path)).toBe(permission);
  });

  it("route con có quyền riêng không bị rule của route cha ăn trước", () => {
    expect(requiredPermissionFor(routes.products.categories)).toBe("product.category.manage");
    expect(requiredPermissionFor(routes.products.brands)).toBe("product.brand.manage");
    expect(requiredPermissionFor(routes.campaigns.tiktok)).toBe("campaign.tiktok.manage");
    expect(requiredPermissionFor(routes.campaigns.siteInfo)).toBe("site.settings.manage");
    expect(requiredPermissionFor(routes.campaigns.pages.detail("x"))).toBe("site.pages.manage");
    expect(requiredPermissionFor(routes.campaigns.carousels)).toBe("product.carousel.manage");
  });

  it("chỉ khớp theo từng đoạn đường dẫn, không khớp tiền tố chữ", () => {
    expect(requiredPermissionFor("/products-archive")).toBeUndefined();
    expect(requiredPermissionFor("/postscript")).toBeUndefined();
  });

  it("trang không có rule thì không cần quyền riêng", () => {
    expect(requiredPermissionFor("/profile")).toBeUndefined();
    expect(requiredPermissionFor(routes.auth.login)).toBeUndefined();
  });
});

describe("canAccessPath", () => {
  it("nhân viên chỉ có quyền đơn hàng: vào được đơn và POS, không vào được phần khác", () => {
    const staff: AppPermission[] = ["orders.manage"];

    expect(canAccessPath(routes.orders.index, staff)).toBe(true);
    expect(canAccessPath(routes.pos, staff)).toBe(true);
    expect(canAccessPath(routes.products.index, staff)).toBe(false);
    expect(canAccessPath(routes.settings.payments, staff)).toBe(false);
    expect(canAccessPath(routes.users.roles.index, staff)).toBe(false);
  });

  it("quyền sản phẩm không mở được danh mục (quyền riêng)", () => {
    expect(canAccessPath(routes.products.categories, ["product.manage"])).toBe(false);
  });

  it("không có quyền nào thì chỉ vào được trang không cần quyền", () => {
    expect(canAccessPath(routes.dashboard, [])).toBe(false);
    expect(canAccessPath("/profile", [])).toBe(true);
  });
});

describe("bảng quyền nhất quán với menu", () => {
  const flatten = (items: MenuItemConfig[]): MenuItemConfig[] =>
    items.flatMap((item) => [item, ...flatten(item.children ?? [])]);
  const links = flatten(menuConfig).filter((item) => item.path);

  it("mọi rule dùng một quyền có thật", () => {
    for (const rule of ROUTE_PERMISSIONS) expect(APP_PERMISSIONS).toContain(rule.permission);
  });

  it("mọi mục menu có đường dẫn đều được một rule bảo vệ", () => {
    const unprotected = links
      .filter((item) => requiredPermissionFor(item.path as string) === undefined)
      .map((item) => item.path);

    expect(unprotected).toEqual([]);
  });

  it("quyền để thấy mục menu trùng với quyền để vào trang", () => {
    const mismatched = links
      .filter((item) => item.permission !== undefined)
      .filter((item) => item.permission !== requiredPermissionFor(item.path as string))
      .map((item) => item.path);

    expect(mismatched).toEqual([]);
  });
});
