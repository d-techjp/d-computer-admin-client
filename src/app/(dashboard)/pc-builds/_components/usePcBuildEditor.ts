"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { App } from "antd";

import routes from "@/config/routes";
import {
  createPcBuild,
  fetchPcBuild,
  fetchPcBuildSlots,
  updatePcBuild,
  type PcBuildPayload,
} from "@/lib/api/pcBuilds";
import type { PcBuild, PcBuildCustomerFields, PcBuildSlotInfo } from "@/types/pcBuild";

import {
  includedTaxOf,
  isShortage,
  lineFromItem,
  partsTotalOf,
  type EditorLine,
} from "./editorLines";

export interface EditorForm extends PcBuildCustomerFields {
  name: string;
  assemblyFee: number;
  note: string;
}

const EMPTY_FORM: EditorForm = {
  name: "",
  customerName: "",
  customerPhone: "",
  customerAddress: "",
  assemblyFee: 0,
  note: "",
};

function formFromBuild(build: PcBuild): EditorForm {
  return {
    name: build.name,
    customerId: build.customerId,
    customerName: build.customerName,
    customerPhone: build.customerPhone,
    customerAddress: build.customerAddress,
    assemblyFee: build.assemblyFee,
    note: build.note ?? "",
  };
}

/** State + tải/lưu của màn soạn cấu hình. `dirty` = có thay đổi chưa lưu (chặn in). */
export function usePcBuildEditor(buildId?: string) {
  const { message } = App.useApp();
  const router = useRouter();
  const [slots, setSlots] = useState<PcBuildSlotInfo[]>([]);
  const [build, setBuild] = useState<PcBuild>();
  const [form, setForm] = useState<EditorForm>(EMPTY_FORM);
  const [lines, setLines] = useState<EditorLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const applyBuild = useCallback((next: PcBuild) => {
    setBuild(next);
    setForm(formFromBuild(next));
    setLines(next.items.map(lineFromItem));
    setDirty(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(async () => {
      try {
        const [slotList, loaded] = await Promise.all([
          fetchPcBuildSlots(),
          buildId ? fetchPcBuild(buildId) : Promise.resolve(undefined),
        ]);
        if (cancelled) return;
        setSlots(slotList);
        if (loaded) applyBuild(loaded);
      } catch (error) {
        if (!cancelled) {
          message.error(error instanceof Error ? error.message : "Không tải được cấu hình");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [applyBuild, buildId, message]);

  const updateForm = (patch: Partial<EditorForm>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const changeLines = (updater: (prev: EditorLine[]) => EditorLine[]) => {
    setLines(updater);
    setDirty(true);
  };

  const save = async () => {
    if (!form.name.trim()) {
      message.warning("Nhập tên cấu hình trước khi lưu");
      return;
    }
    if (lines.some((line) => line.missing)) {
      message.warning("Có linh kiện đã bị xoá khỏi hệ thống — bỏ dòng đó rồi lưu lại");
      return;
    }
    const payload: PcBuildPayload = {
      name: form.name.trim(),
      customerId: form.customerId ?? null,
      customerName: form.customerName.trim(),
      customerPhone: form.customerPhone.trim(),
      customerAddress: form.customerAddress.trim(),
      assemblyFee: Math.max(0, Math.round(form.assemblyFee)),
      note: form.note,
      items: lines.map((line) => ({
        variantId: line.variantId,
        quantity: line.quantity,
      })),
    };

    setSaving(true);
    try {
      const saved = build ? await updatePcBuild(build.id, payload) : await createPcBuild(payload);
      applyBuild(saved);
      message.success(build ? "Đã lưu cấu hình" : `Đã tạo cấu hình ${saved.code}`);
      if (!build) router.replace(routes.pcBuilds.detail(saved.id));
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không lưu được cấu hình");
    } finally {
      setSaving(false);
    }
  };

  /** Tải lại sau khi tạo đơn: backend đã cập nhật đơn giá snapshot + liên kết đơn */
  const reload = useCallback(async () => {
    if (!build) return;
    try {
      applyBuild(await fetchPcBuild(build.id));
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không tải lại được cấu hình");
    }
  }, [applyBuild, build, message]);

  const totals = useMemo(() => {
    const partsTotal = partsTotalOf(lines);
    const total = partsTotal + Math.max(0, Math.round(form.assemblyFee || 0));
    return { partsTotal, total, includedTax: includedTaxOf(total) };
  }, [form.assemblyFee, lines]);

  return {
    slots,
    build,
    form,
    lines,
    loading,
    saving,
    dirty,
    totals,
    shortageCount: lines.filter(isShortage).length,
    updateForm,
    changeLines,
    save,
    reload,
  };
}

export type PcBuildEditorState = ReturnType<typeof usePcBuildEditor>;
