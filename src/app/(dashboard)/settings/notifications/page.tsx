"use client";

import { useEffect, useState } from "react";
import { App, Button, Skeleton } from "antd";
import { Save } from "lucide-react";
import { useForm } from "react-hook-form";

import { PageHeader } from "@/components/common/PageHeader";
import {
  fetchNotificationSettings,
  MAX_CONTACT_NOTIFY_EMAILS,
  MAX_ORDER_NOTIFY_EMAILS,
  updateNotificationSettings,
  type NotificationSettings,
} from "@/lib/api/notificationSettings";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";

import {
  EmailListSection,
  type NotificationFormValues,
} from "./_components/EmailListSection";

const toRows = (emails: string[]) => emails.map((value) => ({ value }));

function toFormValues(settings: NotificationSettings): NotificationFormValues {
  return {
    orderNotifyEmails: toRows(settings.orderNotifyEmails),
    contactNotifyEmails: toRows(settings.contactNotifyEmails),
  };
}

/** Chuẩn hoá như backend; trả `null` khi có email trùng trong cùng một danh sách */
function toEmails(rows: { value: string }[]): string[] | null {
  const emails = rows
    .map((row) => row.value.trim().toLowerCase())
    .filter(Boolean);
  return new Set(emails).size === emails.length ? emails : null;
}

/**
 * Cài đặt → Thông báo: hai danh sách hộp thư nội bộ (mỗi loại tối đa 3) — báo đơn
 * mới, và nhận tin nhắn từ form Liên hệ của trang bán hàng.
 */
export default function NotificationSettingsPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const { control, handleSubmit, reset, formState } =
    useForm<NotificationFormValues>({
      defaultValues: { orderNotifyEmails: [], contactNotifyEmails: [] },
    });

  // Rời trang khi còn thay đổi chưa lưu thì hỏi lại (bấm menu, đóng tab, tải lại)
  useUnsavedChangesGuard(formState.isDirty && !submitting);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      void fetchNotificationSettings()
        .then((settings) => {
          if (!cancelled) reset(toFormValues(settings));
        })
        .catch((error) => {
          if (!cancelled) {
            message.error(
              error instanceof Error
                ? error.message
                : "Không tải được cài đặt thông báo",
            );
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = handleSubmit(async (values) => {
    const orderNotifyEmails = toEmails(values.orderNotifyEmails);
    const contactNotifyEmails = toEmails(values.contactNotifyEmails);
    if (!orderNotifyEmails || !contactNotifyEmails) {
      message.error("Danh sách email bị trùng");
      return;
    }

    setSubmitting(true);
    try {
      const updated = await updateNotificationSettings({
        orderNotifyEmails,
        contactNotifyEmails,
      });
      reset(toFormValues(updated));
      message.success("Đã lưu cài đặt thông báo");
    } catch (error) {
      message.error(
        error instanceof Error
          ? error.message
          : "Không lưu được cài đặt thông báo",
      );
    } finally {
      setSubmitting(false);
    }
  });

  if (loading) {
    return (
      <div className="bg-card border-line shadow-card max-w-3xl rounded-lg border p-6">
        <Skeleton active paragraph={{ rows: 3 }} />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Thông báo"
        description="Hộp thư nhận email báo đơn mới và tin nhắn liên hệ của khách"
        extra={
          <Button
            type="primary"
            icon={<Save size={16} />}
            loading={submitting}
            disabled={!formState.isDirty}
            onClick={() => void onSubmit()}
          >
            Lưu thay đổi
          </Button>
        }
      />

      <form onSubmit={onSubmit} className="max-w-3xl space-y-6">
        <EmailListSection
          control={control}
          name="orderNotifyEmails"
          title="Email báo đơn mới"
          max={MAX_ORDER_NOTIFY_EMAILS}
          placeholder="order@d-techjp.com"
          emptyText="Chưa có email nào — sẽ không gửi thông báo."
          note="Gửi mỗi khi khách đặt đơn online, kèm link mở đơn trong admin. Đơn bán tại quầy không gửi."
          disabled={submitting}
        />

        <EmailListSection
          control={control}
          name="contactNotifyEmails"
          title="Email nhận tin nhắn liên hệ"
          max={MAX_CONTACT_NOTIFY_EMAILS}
          placeholder="support@d-techjp.com"
          emptyText="Chưa có email nào — tin nhắn sẽ gửi về email hỗ trợ trong Thông tin cửa hàng."
          note="Nhận tin nhắn khách gửi từ trang Liên hệ (お問い合わせ) của trang bán hàng. Bấm Trả lời trong hộp thư là gửi thẳng tới khách; nếu khách chọn một đơn hàng thì thư có kèm mã đơn."
          disabled={submitting}
        />
      </form>
    </>
  );
}
