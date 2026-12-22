import Link from "next/link";
import { ThemeCreateForm } from "@/components/admin/theme-create-form";
import { readThemes } from "@/lib/sites/store";

export const dynamic = "force-dynamic";

export const metadata = { title: "New theme" };

export default async function NewThemePage() {
  const themes = await readThemes();

  return (
    <div className="admin-page">
      <div className="admin-crumbs">
        <Link href="/admin/themes">Themes</Link>
        <span>/</span>
        <span>New</span>
      </div>
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Design system</p>
          <h1 className="admin-title">New theme</h1>
          <p className="admin-subtitle">
            Copy an existing theme to preserve a working design, or start from the neutral
            palette and build your own.
          </p>
        </div>
      </header>

      <ThemeCreateForm themes={themes} />
    </div>
  );
}
