import Link from "next/link";
import { redirect } from "next/navigation";
import { EmployeeLoginForm } from "@/components/employee/employee-login-form";
import { isEmployeeAuthenticated } from "@/lib/employee/auth";
import { SITE_NAME } from "@/lib/site";

export const metadata = { title: "Employee sign in" };

export default async function EmployeeLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string | string[] }>;
}) {
  if (await isEmployeeAuthenticated()) redirect("/employee");
  const query = await searchParams;
  const reset = Array.isArray(query.reset) ? query.reset[0] : query.reset;

  return (
    <main className="employee-login-page">
      <section className="employee-login-card">
        <Link href="/" className="employee-brand employee-brand--login">
          <span className="employee-brand__mark" aria-hidden="true">S</span>
          <span>
            <strong>{SITE_NAME}</strong>
            <small>Employee workspace</small>
          </span>
        </Link>
        <p className="employee-eyebrow">Sales team</p>
        <h1>Employee sign in</h1>
        <p className="employee-login-intro">Access your demo catalog, client accounts and SEO audit tools.</p>
        {reset === "1" && (
          <p className="employee-status is-success" role="status">
            Your password has been updated. Sign in with your new password.
          </p>
        )}
        <EmployeeLoginForm />
        <div className="employee-login-meta">
          <Link href="/employee/forgot" className="employee-text-link">
            Forgot password?
          </Link>
          <span>Contact the Master Admin if you need help signing in.</span>
        </div>
      </section>
    </main>
  );
}
