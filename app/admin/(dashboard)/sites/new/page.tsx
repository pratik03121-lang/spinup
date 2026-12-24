import Link from "next/link";
import { SiteCreateForm } from "@/components/admin/site-create-form";
import { readThemes } from "@/lib/sites/store";

export const dynamic = "force-dynamic";

export const metadata = { title: "New site" };

export default async function NewSitePage({ searchParams }: { searchParams: Promise<{ theme?: string }> }) {
  const [themes, params] = await Promise.all([readThemes(), searchParams]);
  const initialTheme = params.theme;

  return (
    <div className="admin-page">
      <div className="admin-crumbs">
        <Link href="/admin/sites">Sites</Link>
        <span>/</span>
        <span>New</span>
      </div>
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Create</p>
          <h1 className="admin-title">New client site</h1>
          <p className="admin-subtitle">
            Start with a location, industry and design. Draft previews are available by link and marked noindex.
          </p>
        </div>
      </header>

      <SiteCreateForm key={initialTheme ?? "default"} themes={themes} initialTheme={initialTheme} />
    </div>
  );
}
