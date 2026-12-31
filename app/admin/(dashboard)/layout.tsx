import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminNav } from "@/components/admin/admin-nav";
import { logoutAction } from "@/app/admin/actions";
import { isAdminAuthenticated } from "@/lib/admin/auth";
import { SITE_NAME } from "@/lib/site";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { getNotificationSummary } from "@/lib/notifications/server";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");
  const notifications = await getNotificationSummary("admin");

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-sidebar__top">
          <Link href="/admin" className="admin-brand">
            <span className="admin-brand__mark" aria-hidden="true">S</span>
            <span className="admin-brand__identity">
              <span className="admin-brand__word">{SITE_NAME}</span>
              <span className="admin-brand__tag">Platform admin</span>
            </span>
          </Link>
          <AdminNav />
        </div>
        <div className="admin-sidebar__bottom">
          <Link href="/" className="admin-side-link">
            View platform ↗
          </Link>
          <form action={logoutAction}>
            <button type="submit" className="admin-side-link admin-side-link--button">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="admin-content">
        <header className="admin-topbar">
          <div className="admin-topbar__context">
            <span>SPINUP</span>
            <span aria-hidden="true">/</span>
            <strong>Administration</strong>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <NotificationBell scope="admin" initial={notifications} viewAllHref="/admin" />
            <span className="admin-topbar__status">
              <span aria-hidden="true" />
              Protected workspace
            </span>
          </div>
        </header>
        <header className="admin-mobilebar">
          <Link href="/admin" className="admin-mobilebar__brand">
            <span className="admin-brand__mark" aria-hidden="true">S</span>
            <span className="admin-brand__word">{SITE_NAME}</span>
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <NotificationBell scope="admin" initial={notifications} viewAllHref="/admin" />
            <details className="admin-mobilemenu">
              <summary>Menu</summary>
            <div className="admin-mobilemenu__panel">
              <AdminNav />
              <div className="admin-mobilemenu__foot">
                <Link href="/" className="admin-side-link">
                  View platform ↗
                </Link>
                <form action={logoutAction}>
                  <button type="submit" className="admin-side-link admin-side-link--button">
                    Sign out
                  </button>
                </form>
              </div>
            </div>
            </details>
          </div>
        </header>
        <main className="admin-main" id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
