import type { ReactNode } from "react";
import Link from "next/link";
import { logoutEmployeeAction } from "@/app/employee/actions";
import { EmployeeNav } from "@/components/employee/employee-nav";
import { requireEmployee } from "@/lib/employee/auth";
import { SITE_NAME } from "@/lib/site";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { getNotificationSummary } from "@/lib/notifications/server";

export const dynamic = "force-dynamic";

export default async function EmployeeWorkspaceLayout({ children }: { children: ReactNode }) {
  const employee = await requireEmployee();
  const notifications = await getNotificationSummary("employee");
  return (
    <div className="employee-shell">
      <aside className="employee-sidebar">
        <Link href="/employee" className="employee-brand">
          <span className="employee-brand__mark" aria-hidden="true">S</span>
          <span>
            <strong>{SITE_NAME}</strong>
            <small>Employee workspace</small>
          </span>
        </Link>
        <EmployeeNav />
        <div className="employee-sidebar__help">
          <strong>Need access?</strong>
          <span>Contact the Master Admin to update your account.</span>
        </div>
      </aside>
      <div className="employee-content">
        <header className="employee-header">
          <div className="employee-header__context">
            <span>SPINUP</span>
            <span aria-hidden="true">/</span>
            <strong>Employee sales workspace</strong>
          </div>
          <Link href="/employee" className="employee-mobile-brand">{SITE_NAME}</Link>
          <details className="employee-mobile-menu">
            <summary>Menu</summary>
            <div className="employee-mobile-menu__panel"><EmployeeNav /></div>
          </details>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <NotificationBell scope="employee" initial={notifications} viewAllHref="/employee" />
            <details className="employee-account">
              <summary className="employee-account__summary">
                <span className="employee-account__avatar" aria-hidden="true">
                  {employee.email.slice(0, 1).toUpperCase()}
                </span>
                <span className="employee-account__email">{employee.email}</span>
              </summary>
            <div className="employee-account__menu">
              <Link href="/employee/profile">My profile</Link>
              <Link href="/employee/settings">Settings</Link>
              <form action={logoutEmployeeAction}>
                <button type="submit">Sign out</button>
              </form>
            </div>
            </details>
          </div>
        </header>
        <main className="employee-main" id="main" tabIndex={-1}>{children}</main>
      </div>
    </div>
  );
}
