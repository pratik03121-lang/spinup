import { MediaCard, MediaUploader } from "@/components/admin/media-manager";
import { listMedia } from "@/lib/sites/store";

export const dynamic = "force-dynamic";

export const metadata = { title: "Media" };

export default async function AdminMediaPage() {
  const media = await listMedia();
  const uploads = media.filter((item) => item.group === "uploads");
  const stock = media.filter((item) => item.group === "images");

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Library</p>
          <h1 className="admin-title">Media</h1>
          <p className="admin-subtitle">
            Every image in <code>public/images</code> and <code>public/uploads</code> is
            available to every site. Paths are copied straight into image fields in the
            business and page editors.
          </p>
        </div>
      </header>

      <div className="admin-columns">
        <section className="admin-panel">
          <div className="admin-panel__head">
            <div>
              <h2>Uploads</h2>
              <p>{uploads.length} uploaded images</p>
            </div>
          </div>
          <MediaUploader />
        </section>

        <section className="admin-panel">
          <div className="admin-panel__head">
            <div>
              <h2>Publishing note</h2>
            </div>
          </div>
          <ul className="admin-checklist">
            <li>Upload WebP or AVIF where possible, then point the site at the new path.</li>
            <li>Keep files under 8 MB; the editor does not resize automatically.</li>
            <li>Always fill in alt text in the image fields — it is required for SEO and accessibility.</li>
            <li>Uploaded files live on the server disk. Use object storage for ephemeral hosts.</li>
          </ul>
        </section>
      </div>

      <section className="admin-panel">
        <div className="admin-panel__head">
          <div>
            <h2>Uploaded images</h2>
            <p>Safe to delete unused files. Sites referencing a deleted file will show a broken image.</p>
          </div>
        </div>
        {uploads.length === 0 ? (
          <p className="admin-empty">No uploads yet. Add an image above.</p>
        ) : (
          <div className="admin-media-grid">
            {uploads.map((item) => (
              <MediaCard key={item.src} item={item} deletable />
            ))}
          </div>
        )}
      </section>

      <section className="admin-panel">
        <div className="admin-panel__head">
          <div>
            <h2>Stock library</h2>
            <p>Bundled demonstration photography. Replace with verified client images before launch.</p>
          </div>
        </div>
        {stock.length === 0 ? (
          <p className="admin-empty">No images found in public/images.</p>
        ) : (
          <div className="admin-media-grid">
            {stock.map((item) => (
              <MediaCard key={item.src} item={item} deletable={false} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
