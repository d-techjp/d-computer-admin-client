"use client";

import { useCallback, useRef, useState } from "react";
import { App } from "antd";
import type { Editor } from "@tiptap/react";

import { uploadImage, type UploadFolder } from "@/lib/api/uploads";
import {
  ACCEPTED_IMAGE_TYPES,
  isAcceptedImageType,
  isWithinImageSizeLimit,
  MAX_IMAGE_SIZE_MB,
} from "@/lib/imageUpload";

/**
 * Tải ảnh từ máy lên R2 rồi chèn thẳng vào editor — trước đây chỉ dán được URL,
 * nên muốn chèn ảnh chụp màn hình (trang hướng dẫn…) phải tự đi tìm chỗ host ảnh.
 *
 * Trả về `fileInput` (input ẩn, phải render trong cây) và `openPicker` để gắn
 * vào nút trên thanh công cụ.
 */
export function useRichTextImageUpload(editor: Editor, folder?: UploadFolder) {
  const { message } = App.useApp();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const upload = useCallback(
    async (file: File) => {
      if (!folder) return;
      if (!isAcceptedImageType(file)) {
        message.error(`${file.name}: chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF`);
        return;
      }
      if (!isWithinImageSizeLimit(file)) {
        message.error(`${file.name}: ảnh vượt quá ${MAX_IMAGE_SIZE_MB}MB`);
        return;
      }
      setUploading(true);
      try {
        const url = await uploadImage(file, folder);
        if (!url) throw new Error("Máy chủ không trả về đường dẫn ảnh");
        // alt lấy tên file (bỏ đuôi) để ảnh không trống alt; sửa lại được trong HTML
        const alt = file.name.replace(/\.[^.]+$/, "");
        editor.chain().focus().setImage({ src: url, alt }).run();
      } catch (error) {
        message.error(error instanceof Error ? error.message : "Không tải được ảnh lên");
      } finally {
        setUploading(false);
      }
    },
    [editor, folder, message],
  );

  const fileInput = folder ? (
    <input
      ref={inputRef}
      type="file"
      accept={ACCEPTED_IMAGE_TYPES.join(",")}
      hidden
      onChange={(event) => {
        const file = event.target.files?.[0];
        // Xoá giá trị để chọn lại đúng file đó lần sau vẫn bắn onChange
        event.target.value = "";
        if (file) void upload(file);
      }}
    />
  ) : null;

  const openPicker = useCallback(() => inputRef.current?.click(), []);

  return { fileInput, openPicker, uploading, enabled: Boolean(folder) };
}
