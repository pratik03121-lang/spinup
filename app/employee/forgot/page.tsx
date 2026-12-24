import Link from "next/link";
import { redirect } from "next/navigation";
import { EmployeeForgotPasswordForm } from "@/components/employee/forgot-password-form";
import { isSmtpConfigured } from "@/lib/client/email";
import { isEmployeeAuthenticated } from "@/lib/employee/auth";
import { SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reset employee password" };

export default async function EmployeeForgotPasswordPage() {
  if (await isEmployeeAuthenticated()) redirect("/employee");
  const available = isSmtpConfigured();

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
        <h1>Reset password</h1>
        <p className="employee-login-intro">
          Enter your employee email address. We will send a single-use reset link valid for 1 hour.
        </p>
        {!available && (
          <p className="employee-status is-error" role="alert">
            Email delivery is not configured on this server. Ask the Master Admin to reset your password from{" "}
            <strong>Admin → Employees</strong>.
          </p>
        )}
        <EmployeeForgotPasswordForm available={available} />
        <div className="employee-login-meta">
          <Link href="/employee/login" className="employee-text-link">
            ← Back to sign in
          </Link>
          <span>If you do not receive an email, contact the Master Admin.</span>
        </div>
      </section>
    </main>
  );
}
