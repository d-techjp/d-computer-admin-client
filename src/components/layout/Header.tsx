"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge, Breadcrumb, Button, Tooltip } from "antd";
import { Bell, ChevronRight, Home, Menu as MenuIcon, Moon, PanelLeft, Sun } from "lucide-react";

import { findActiveMenu } from "@/config/menuConfig";
import routes from "@/config/routes";
import { useBreadcrumbStore } from "@/store/useBreadcrumbStore";
import { useLayoutStore } from "@/store/useLayoutStore";
import { useThemeStore } from "@/store/useThemeStore";

/** Mục cuối (trang đang đứng): đậm hơn, dài thì cắt "…" để không đẩy vỡ thanh header */
function CurrentCrumb({ label }: { label: string }) {
  return (
    <span
      className="text-fg inline-block max-w-[32ch] truncate align-bottom font-medium"
      title={label}
    >
      {label}
    </span>
  );
}

/**
 * Breadcrumb DUY NHẤT của admin (PageHeader không vẽ breadcrumb nữa): dựng theo
 * menu, nhóm cha chỉ là nhãn (không có trang riêng), mục cuối lấy tên cụ thể do
 * trang con đặt qua PageHeader.
 */
function useBreadcrumbItems() {
  const pathname = usePathname();
  const active = findActiveMenu(pathname);
  const pageLabel = useBreadcrumbStore((state) => state.current);

  const items: { title: React.ReactNode }[] = [
    {
      title: (
        <Link href={routes.dashboard} aria-label="Trang chủ" className="inline-flex! items-center">
          <Home size={15} />
        </Link>
      ),
    },
  ];
  if (!active) return items;

  if (active.parentLabel) items.push({ title: active.parentLabel });

  if (pathname === active.path) {
    items.push({ title: <CurrentCrumb label={active.label} /> });
    return items;
  }

  // Route con (tạo mới / chi tiết) không nằm trong menu: tên lấy từ PageHeader
  items.push({ title: <Link href={active.path}>{active.label}</Link> });
  const fallback = pathname.endsWith("/new") ? "Tạo mới" : "Chi tiết";
  items.push({ title: <CurrentCrumb label={pageLabel ?? fallback} /> });
  return items;
}

export function Header() {
  const toggleCollapsed = useLayoutStore((state) => state.toggleCollapsed);
  const mode = useThemeStore((state) => state.mode);
  const toggleMode = useThemeStore((state) => state.toggleMode);
  const breadcrumbItems = useBreadcrumbItems();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 bg-header border-b border-line px-4 shadow-card">
      <Button
        type="text"
        aria-label="Thu gọn menu"
        className="hidden md:inline-flex"
        icon={<PanelLeft size={18} />}
        onClick={toggleCollapsed}
      />
      <Button
        type="text"
        aria-label="Mở menu"
        className="md:hidden"
        icon={<MenuIcon size={18} />}
      />

      <Breadcrumb
        items={breadcrumbItems}
        separator={<ChevronRight size={14} className="text-muted inline-block align-[-2px]" />}
        className="hidden min-w-0 sm:block"
      />

      {/* <div className="ml-auto flex items-center gap-1">
        <Tooltip title={mode === "light" ? "Chuyển nền tối" : "Chuyển nền sáng"}>
          <Button
            type="text"
            aria-label="Đổi giao diện sáng/tối"
            icon={mode === "light" ? <Moon size={18} /> : <Sun size={18} />}
            onClick={toggleMode}
          />
        </Tooltip>
        <Badge count={3} size="small">
          <Button type="text" aria-label="Thông báo" icon={<Bell size={18} />} />
        </Badge>
      </div> */}
    </header>
  );
}

export default Header;
