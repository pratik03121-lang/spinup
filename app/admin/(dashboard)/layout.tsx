import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminNav } from "@/components/admin/admin-nav";
import { logoutAction } from "@/app/admin/actions";
import { isAdminAuthenticated } from "@/lib/admin/auth";
import { SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-sidebar__top">
          <Link href="/admin" className="admin-brand">
            <span className="admin-brand__word">{SITE_NAME}</span>
            <span className="admin-brand__tag">Master admin</span>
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
        <header className="admin-mobilebar">
          <Link href="/admin" className="admin-brand__word">
            {SITE_NAME}
          </Link>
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
        </header>
        <main className="admin-main" id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
