import { create } from "zustand";

/**
 * Nhãn mắt xích cuối của breadcrumb trên thanh header, do trang con đặt qua
 * `PageHeader` (VD mã đơn "DC-20261206-0005", "Chỉnh sửa"). Route con không nằm
 * trong menu nên header không tự biết tên — thiếu nhãn thì header hiện "Chi tiết".
 */
interface BreadcrumbState {
  current?: string;
  setCurrent: (label?: string) => void;
}

export const useBreadcrumbStore = create<BreadcrumbState>((set) => ({
  current: undefined,
  setCurrent: (current) => set({ current }),
}));
