import { notFound } from "next/navigation";
import { readThemes } from "@/lib/sites/store";
import { PreviewWindow } from "@/components/admin/preview-window";

export const metadata = { title: "Theme preview" };

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const themes = await readThemes();
  if (!themes.some(t => t.id === id)) notFound();
  return <PreviewWindow id={id} themes={themes.map(({ id, name }) => ({ id, name }))} />;
}
