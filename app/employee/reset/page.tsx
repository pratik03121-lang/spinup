import Link from "next/link";
import { redirect } from "next/navigation";
import { EmployeeResetPasswordForm } from "@/components/employee/reset-password-form";
import { isEmployeeAuthenticated } from "@/lib/employee/auth";
import { SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "Choose new password" };

export default async function EmployeeResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  if (await isEmployeeAuthenticated()) redirect("/employee");
  const query = await searchParams;
  const token = (Array.isArray(query.token) ? query.token[0] : query.token)?.trim() ?? "";
  const hasToken = token.length >= 32 && token.length <= 128;

  return (
    <main className="employee-login-page">
      <section className="employee-login-card">
        <Link href="/employee/login" className="employee-brand employee-brand--login">
          <span className="employee-brand__mark" aria-hidden="true">S</span>
          <span>
            <strong>{SITE_NAME}</strong>
            <small>Employee workspace</small>
          </span>
        </Link>
        <p className="employee-eyebrow">Account recovery</p>
        <h1>Set a new password</h1>
        {hasToken ? (
          <>
            <p className="employee-login-intro">
              Choose a strong password of at least 12 characters. Any existing sessions will be signed out.
            </p>
            <EmployeeResetPasswordForm token={token} />
          </>
        ) : (
          <p className="employee-status is-error" role="alert">
            This password reset link is missing or invalid. Request a new link or contact the Master Admin.
          </p>
        )}
        <div className="employee-login-meta">
          <Link href="/employee/forgot" className="employee-text-link">
            Request a new reset link
          </Link>
          <Link href="/employee/login" className="employee-text-link">
            ← Back to sign in
          </Link>
        </div>
      </section>
    </main>
  );
}
