import { Suspense } from "react";
import { Skeleton } from "antd";

import { LabelPrintScreen } from "./_components/LabelPrintScreen";

export default function LabelPrintPage() {
  // Màn in đọc `?sku=&qty=` qua `useSearchParams`, nên cần Suspense khi prerender
  return (
    <Suspense fallback={<Skeleton active paragraph={{ rows: 6 }} />}>
      <LabelPrintScreen />
    </Suspense>
  );
}
