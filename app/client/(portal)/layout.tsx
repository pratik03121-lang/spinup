import type { ReactNode } from "react";
import Link from "next/link";
import { logoutClientAction } from "@/app/client/actions";
import { ClientPortalNav } from "@/components/client/client-portal-nav";
import { requireClient } from "@/lib/client/auth";
import { SITE_NAME } from "@/lib/site";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { getNotificationSummary } from "@/lib/notifications/server";

export const dynamic = "force-dynamic";

export default async function ClientPortalLayout({ children }: { children: ReactNode }) {
  const account = await requireClient();
  const notifications = await getNotificationSummary("client");
  return (
    <div className="client-app-shell">
      <aside className="client-portal-sidebar">
        <Link href="/client" className="client-portal-brand">
          <span className="client-portal-brand__mark" aria-hidden="true">S</span>
          <span className="client-portal-brand__identity">
            <span>{SITE_NAME}</span>
            <small>Client workspace</small>
          </span>
        </Link>
        <ClientPortalNav />
        <div className="client-portal-sidebar__help">
          <strong>Need help?</strong>
          <span><Link href="/client/support" style={{ color: "inherit", textDecoration: "underline" }}>Open a support ticket</Link> and we’ll reply in your portal.</span>
        </div>
      </aside>
      <div className="client-portal-content">
        <header className="client-portal-header">
          <div className="client-portal-header__context">
            <span>Client portal</span>
            <span aria-hidden="true">/</span>
            <strong>Workspace</strong>
          </div>
          <Link href="/client" className="client-portal-mobile-brand">
            <span className="client-portal-brand__mark" aria-hidden="true">S</span>
            <span>{SITE_NAME}</span>
          </Link>
          <details className="client-mobile-menu">
            <summary>Menu</summary>
            <ClientPortalNav />
          </details>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <NotificationBell scope="client" initial={notifications} viewAllHref="/client" />
            <details className="client-portal-account">
              <summary className="client-portal-account__summary">
                <span className="client-portal-account__avatar" aria-hidden="true">
                  {account.email.slice(0, 1).toUpperCase()}
                </span>
                <span className="client-portal-account__email">{account.email}</span>
              </summary>
            <div className="client-portal-account__menu">
              <Link href="/client/profile">My profile</Link>
              <Link href="/client/settings">Settings</Link>
              <form action={logoutClientAction}>
                <button type="submit">Sign out</button>
              </form>
            </div>
            </details>
          </div>
        </header>
        <main className="client-portal-main" id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
