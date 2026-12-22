import Link from "next/link";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/admin/reset-password-form";
import { adminRecoveryCode, isAdminAuthenticated } from "@/lib/admin/auth";
import { SITE_NAME } from "@/lib/site";

export const metadata = {
  title: "Reset password",
};

export default async function AdminForgotPasswordPage() {
  if (await isAdminAuthenticated()) redirect("/admin");

  const available = Boolean(adminRecoveryCode());
  const developmentCode =
    process.env.NODE_ENV !== "production" && !process.env.ADMIN_RECOVERY_CODE?.trim()
      ? adminRecoveryCode()
      : null;

  return (
    <main className="admin-login admin-login--single" id="main" tabIndex={-1}>
      <div className="admin-login__panel">
        <div className="admin-login__card">
          <Link href="/admin/login" className="admin-login__brand">
            <span className="admin-login__word">{SITE_NAME}</span>
            <span className="admin-login__tag">Master admin</span>
          </Link>
          <p className="admin-login__eyebrow">Account recovery</p>
          <h1 className="admin-login__title">Reset password</h1>
          <p className="admin-login__intro">
            Enter the recovery code configured on the server and choose a new admin password. The
            new password is stored as a salted hash in <code>data/admin-auth.json</code>.
          </p>

          {!available && (
            <p className="admin-alert admin-alert--error" role="alert">
              Password reset is not enabled. Set <code>ADMIN_RECOVERY_CODE</code> in the hosting
              environment, or update <code>ADMIN_PASSWORD</code> directly, then try again.
            </p>
          )}

          <ResetPasswordForm available={available} />

          <div className="admin-login__meta">
            <Link href="/admin/login" className="admin-text-link">
              ← Back to sign in
            </Link>
            <span>Contact the server owner if you do not have the recovery code.</span>
          </div>
        </div>

        {developmentCode && (
          <p className="admin-login__hint">
            Development recovery code: <code>{developmentCode}</code>
          </p>
        )}
        <details className="admin-login__setup">
          <summary>How recovery works</summary>
          <p>
            This panel has no email service. Recovery uses a server-held code, so no reset link is
            sent and no address is stored. Set a long random <code>ADMIN_RECOVERY_CODE</code> in
            production and keep it out of Git.
          </p>
        </details>
      </div>
      <div className="admin-login__aside" aria-hidden="true">
        <div className="admin-login__aside-inner">
          <span className="admin-login__aside-mark">SPINUP</span>
          <p>Recover access. Keep control.</p>
          <span>Server-held recovery · Hashed passwords · 12-hour sessions</span>
        </div>
      </div>
    </main>
  );
}
