import { notFound } from "next/navigation";
import { readThemes } from "@/lib/sites/store";
import { PreviewWindow } from "@/components/admin/preview-window";

export const metadata = { title: "Theme preview" };

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const themes = await readThemes();
  const current=themes.find(t=>t.id===id);
  if (!current) notFound();
  return <>{themes.find(t => t.id === id)?.technology === "wordpress-acf" && <p>WordPress design simulation · No live installation</p>}<PreviewWindow id={id} themes={themes.filter(t=>(t.tier ?? "1.0")===(current.tier ?? "1.0") && (t.technology ?? "nextjs")===(current.technology ?? "nextjs") && (t.active!==false || t.id===id)).map(({ id, name }) => ({ id, name }))} /></>;
}
