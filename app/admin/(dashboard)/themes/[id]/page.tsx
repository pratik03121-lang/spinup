import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { ThemeForm } from "@/components/admin/theme-form";
import { deleteThemeAction, duplicateThemeAction } from "@/app/admin/actions";
import { getTheme, listMedia, readSites } from "@/lib/sites/store";
import { listVersions } from "@/lib/sites/history";
import { VersionHistory } from "@/components/admin/version-history";

export const dynamic = "force-dynamic";

export const metadata = { title: "Theme editor" };

export default async function ThemeEditorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ historyError?: string | string[] }> }) {
  const { id } = await params;
  const query = await searchParams;
  const historyError = Array.isArray(query.historyError) ? query.historyError[0] : query.historyError;
  const theme = await getTheme(id);
  if (!theme) notFound();
  const sites = await readSites();
  const usedBy = sites.filter((site) => site.themeId === theme.id);

  return (
    <div className="admin-page">
      <div className="admin-crumbs">
        <Link href="/admin/themes">Themes</Link>
        <span>/</span>
        <span>{theme.name}</span>
      </div>
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">{theme.builtIn ? "Built-in theme" : "Custom theme"}</p>
          <h1 className="admin-title">{theme.name}</h1>
          <p className="admin-subtitle">{theme.description}</p>
        </div>
        <div className="admin-actions">
          <Link href={`/admin/sites/new?theme=${encodeURIComponent(theme.id)}`} className="admin-button admin-button--primary">
            Use design
          </Link>
          <form action={duplicateThemeAction}>
            <input type="hidden" name="themeId" value={theme.id} />
            <button type="submit" className="admin-button">
              Duplicate theme
            </button>
          </form>
          {!theme.builtIn && (
            <form action={deleteThemeAction}>
              <input type="hidden" name="themeId" value={theme.id} />
              <ConfirmSubmit
                message={
                  usedBy.length > 0
                    ? `${theme.name} is used by ${usedBy.length} site(s). Reassign them first or this will fail. Delete anyway?`
                    : `Delete ${theme.name}? This cannot be undone.`
                }
                className="admin-button admin-button--danger"
              >
                Delete theme
              </ConfirmSubmit>
            </form>
          )}
        </div>
      </header>

      {usedBy.length > 0 && (
        <div className="admin-panel">
          <div className="admin-panel__head">
            <h2>Used by</h2>
            <p>Every site below updates when this theme is saved.</p>
          </div>
          <ul className="admin-page-list">
            {usedBy.map((site) => (
              <li className="admin-page-row" key={site.id}>
                <div className="admin-page-row__main">
                  <Link href={`/admin/sites/${site.id}`}>{site.business.name}</Link>
                  <span className="admin-page-row__slug">/sites/{site.slug}</span>
                  <span className={`admin-pill admin-pill--${site.status}`}>{site.status}</span>
                </div>
                <div className="admin-row-actions">
                  <Link href={`/sites/${site.slug}`} className="admin-text-link" target="_blank" rel="noopener noreferrer">
                    Preview ↗
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ThemeForm key={theme.id} theme={theme} media={await listMedia()} />
      <div style={{ marginTop: "1rem" }}>
        <VersionHistory entityType="theme" entityId={theme.id} current={theme} versions={await listVersions("theme", theme.id)} error={historyError} />
      </div>
    </div>
  );
}
