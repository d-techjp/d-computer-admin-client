"use client";

import { useEffect, useMemo, useState } from "react";
import { App, Select } from "antd";

import { listPosStaff, type PosStaff } from "@/lib/api/pos";
import { useAuthStore } from "@/store/useAuthStore";

interface SalesStaffSelectProps {
  /** `undefined` = nhân viên đang đăng nhập — backend cũng mặc định như vậy */
  value?: string;
  onChange: (id: string | undefined) => void;
  size?: "middle" | "large";
}

/**
 * Chọn nhân viên bán của đơn tại quầy (POS, Build PC). Mặc định là người đang
 * đăng nhập; đổi khi một người tư vấn bán mà người khác đứng máy.
 *
 * Chọn lại chính mình thì trả về `undefined` để payload bỏ trống field — không
 * phụ thuộc lúc nào store đăng nhập hydrate xong.
 */
export function SalesStaffSelect({ value, onChange, size }: SalesStaffSelectProps) {
  const { message } = App.useApp();
  const me = useAuthStore((state) => state.user);
  const [staff, setStaff] = useState<PosStaff[]>();

  useEffect(() => {
    let cancelled = false;
    listPosStaff()
      .then((list) => {
        if (!cancelled) setStaff(list);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStaff([]);
        message.error(
          error instanceof Error ? error.message : "Không tải được danh sách nhân viên",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [message]);

  const options = useMemo(() => {
    const list = staff ?? [];
    // Danh sách chưa về (hoặc lỗi) vẫn hiện đúng tên mình thay vì một chuỗi uuid
    const withMe =
      me && !list.some((item) => item.id === me.id)
        ? [{ id: me.id, fullName: me.fullName }, ...list]
        : list;
    return withMe.map((item) => ({
      value: item.id,
      label: item.id === me?.id ? `${item.fullName} (bạn)` : item.fullName,
    }));
  }, [staff, me]);

  return (
    <Select
      showSearch
      optionFilterProp="label"
      size={size}
      loading={!staff}
      value={value ?? me?.id}
      options={options}
      onChange={(id: string) => onChange(id === me?.id ? undefined : id)}
      style={{ width: "100%" }}
    />
  );
}
