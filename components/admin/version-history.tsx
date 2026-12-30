import { restoreVersionAction } from "@/app/admin/actions";
import { ConfirmSubmit } from "./confirm-submit";
import { diffSnapshot, type HistoryEntityType, type VersionRecord } from "@/lib/sites/history";
import type { Site, Theme } from "@/lib/sites/types";

/** Version timeline with field-level diff vs current and one-click restore. Admin-only surface. */
export function VersionHistory({
  entityType, entityId, current, versions, error,
}: {
  entityType: HistoryEntityType;
  entityId: string;
  current: Site | Theme;
  versions: VersionRecord[];
  error?: string;
}) {
  return (
    <section className="admin-panel">
      <div className="admin-panel__head">
        <div>
          <h2>Version history</h2>
          <p>Every save records a snapshot (up to 100 kept). Restoring first saves a pre-restore snapshot of the current state, so a restore can itself be undone.</p>
        </div>
      </div>
      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      {!versions.length ? (
        <p>No versions recorded yet. Versions are captured on the next save.</p>
      ) : (
        <ul className="admin-page-list">
          {versions.map((version) => (
            <li key={version.id} className="admin-page-row">
              <div>
                <strong>{version.createdAt.replace("T", " ").slice(0, 16)} UTC</strong>{" "}
                <span className="admin-pill admin-pill--draft">{version.source}</span>{" "}
                <small>{version.actorType} · {version.summary}</small>
                <ul>
                  {diffSnapshot(entityType, current, version.snapshot).map((line, i) => <li key={i}>{line}</li>)}
                </ul>
                <form action={restoreVersionAction} style={{ display: "inline" }}>
                  <input type="hidden" name="entityType" value={entityType} />
                  <input type="hidden" name="entityId" value={entityId} />
                  <input type="hidden" name="versionId" value={version.id} />
                  <ConfirmSubmit
                    className="admin-button admin-button--small"
                    message="Restore this version? The current state is saved first as a pre-restore snapshot."
                  >
                    Restore this version
                  </ConfirmSubmit>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
