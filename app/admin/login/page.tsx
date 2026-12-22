import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { isAdminAuthenticated } from "@/lib/admin/auth";
import { IS_DEMO, SITE_NAME } from "@/lib/site";

export const metadata = {
  title: "Sign in",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string | string[] }>;
}) {
  if (await isAdminAuthenticated()) redirect("/admin");
  const query = await searchParams;
  const reset = Array.isArray(query.reset) ? query.reset[0] : query.reset;

  return (
    <main className="admin-login" id="main" tabIndex={-1}>
      <div className="admin-login__panel">
        <div className="admin-login__card">
          <Link href="/" className="admin-login__brand">
            <span className="admin-login__word">{SITE_NAME}</span>
            <span className="admin-login__tag">Master admin</span>
          </Link>
          <p className="admin-login__eyebrow">Control room</p>
          <h1 className="admin-login__title">Sign in</h1>
          <p className="admin-login__intro">
            Manage client sites, themes, page content, domains and publishing from one place.
          </p>
          {reset === "1" && (
            <p className="admin-alert admin-alert--success" role="status">
              Password updated. Sign in with your new password.
            </p>
          )}
          <LoginForm />
          <div className="admin-login__meta">
            <Link href="/admin/forgot" className="admin-text-link">
              Forgot password?
            </Link>
            <span>Protected area · sessions expire after 12 hours</span>
          </div>
        </div>
        <details className="admin-login__setup">
          <summary>Environment setup</summary>
          <p>
            Set <code>ADMIN_PASSWORD</code> and <code>ADMIN_SESSION_SECRET</code> in the
            environment. In development the fallback password is <code>spinup-admin</code> and the
            recovery code is <code>spinup-recover</code>.
          </p>
        </details>
        {IS_DEMO && (
          <p className="admin-login__demo">
            Demonstration environment. Replace sample venues and photography before a real launch.
          </p>
        )}
      </div>
      <div className="admin-login__aside" aria-hidden="true">
        <div className="admin-login__aside-inner">
          <span className="admin-login__aside-mark">SPINUP</span>
          <p>One template. Every client.</p>
          <span>Design system · Page editor · Domain routing · Publish</span>
        </div>
      </div>
    </main>
  );
}
