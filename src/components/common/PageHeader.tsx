"use client";

import { useEffect } from "react";

import { useBreadcrumbStore } from "@/store/useBreadcrumbStore";

export interface PageHeaderBreadcrumbItem {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  title: string;
  description?: string;
  /**
   * Breadcrumb chỉ hiển thị một chỗ: thanh header (luôn dính trên cùng, tự dựng
   * theo menu). Ở đây chỉ lấy nhãn mục cuối để header thay chữ "Chi tiết" chung
   * chung bằng tên cụ thể của trang con.
   */
  breadcrumb?: PageHeaderBreadcrumbItem[];
  /** Slot phải cho nút hành động — giữ đúng API `extra` của bản gốc */
  extra?: React.ReactNode;
}

export function PageHeader({ title, description, breadcrumb, extra }: PageHeaderProps) {
  const setCurrent = useBreadcrumbStore((state) => state.setCurrent);
  const current = breadcrumb?.at(-1)?.label;

  useEffect(() => {
    setCurrent(current);
    return () => setCurrent(undefined);
  }, [current, setCurrent]);

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h1 className="text-fg truncate text-xl leading-tight font-semibold">{title}</h1>
        {description && <p className="text-muted mt-0.5 text-sm">{description}</p>}
      </div>
      {extra && <div className="flex flex-wrap items-center gap-2">{extra}</div>}
    </div>
  );
}

export default PageHeader;
