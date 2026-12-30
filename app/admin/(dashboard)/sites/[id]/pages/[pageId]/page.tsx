import Link from "next/link";
import { notFound } from "next/navigation";
import { PageEditor } from "@/components/admin/page-editor";
import { getSite, getThemeOrFallback, listMedia, siteBaseUrl } from "@/lib/sites/store";

export const dynamic = "force-dynamic";

export const metadata = { title: "Page editor" };

export default async function PageEditorPage({
  params,
}: {
  params: Promise<{ id: string; pageId: string }>;
}) {
  const { id, pageId } = await params;
  const site = await getSite(id);
  if (!site) notFound();
  const page = site.pages.find((entry) => entry.id === pageId);
  if (!page) notFound();
  const media = await listMedia();

  const previewHref = `/sites/${site.slug}${page.slug === "home" ? "" : `/${page.slug}`}`;

  return (
    <div className="admin-page">
      <div className="admin-crumbs">
        <Link href="/admin/sites">Sites</Link>
        <span>/</span>
        <Link href={`/admin/sites/${site.id}?tab=pages`}>{site.business.name}</Link>
        <span>/</span>
        <span>{page.title}</span>
      </div>
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Page editor</p>
          <h1 className="admin-title">{page.title}</h1>
          <p className="admin-subtitle">
            Edit the page heading, metadata and section blocks. Business-driven blocks
            (menu, hours, location, FAQ, contact, reviews) pull their content from the
            Business tab.
          </p>
        </div>
        <div className="admin-actions">
          <Link href={`/admin/sites/${site.id}/pages/${page.id}`} className="admin-button">
            Refresh
          </Link>
          <Link href={`/admin/sites/${site.id}?tab=pages`} className="admin-button">
            Back to pages
          </Link>
        </div>
      </header>

      <PageEditor key={page.id} siteId={site.id} page={page} media={media} previewHref={previewHref} siteUpdatedAt={site.updatedAt}
        context={{ site, tokens: (await getThemeOrFallback(site.themeId)).tokens,
          base: siteBaseUrl(site), ai: !!process.env.OPENAI_API_KEY?.trim() }} />
    </div>
  );
}
