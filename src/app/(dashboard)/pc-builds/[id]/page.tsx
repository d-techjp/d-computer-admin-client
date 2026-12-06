import { PcBuildEditor } from "../_components/PcBuildEditor";

export default async function EditPcBuildPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // key: mở cấu hình khác (vd. bản sao) thì dựng lại editor từ đầu, không mang state cũ sang
  return <PcBuildEditor key={id} buildId={id} />;
}
