import type { useAppProps } from "antd/es/app/context";

type ModalApi = useAppProps["modal"];

/**
 * Hỏi lại trước khi lưu SKU mới. QR trên tem đã dán chứa SKU cũ, nên đổi SKU là
 * mọi tem đó quét ra "không tìm thấy" ở POS. Đơn hàng cũ thì không sao: SKU đã
 * được chép vào `order_items` lúc đặt.
 */
export function confirmSkuChange(modal: ModalApi, oldSkus: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    modal.confirm({
      title: "Đổi SKU?",
      content: `Tem QR đã in cho ${oldSkus.join(", ")} sẽ không quét được nữa — cần in và dán lại tem mới sau khi lưu.`,
      okText: "Vẫn đổi SKU",
      cancelText: "Huỷ",
      onOk: () => resolve(true),
      onCancel: () => resolve(false),
    });
  });
}
