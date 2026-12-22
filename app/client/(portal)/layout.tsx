import type { ReactNode } from "react";
import Link from "next/link";
import { logoutClientAction } from "@/app/client/actions";
import { requireClient } from "@/lib/client/auth";
import { SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function ClientPortalLayout({ children }: { children: ReactNode }) {
  const account = await requireClient();
  return (
    <div className="client-portal">
      <header className="client-portal-header">
        <Link href="/client" className="client-portal-brand">
          <span>{SITE_NAME}</span>
          <small>Client dashboard</small>
        </Link>
        <div className="client-portal-account">
          <span>{account.email}</span>
          <form action={logoutClientAction}>
            <button type="submit">Sign out</button>
          </form>
        </div>
      </header>
      <main className="client-portal-main" id="main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
