import { redirect } from "next/navigation";
import { ClientLoginForm } from "@/components/client/login-form";
import { isClientAuthenticated } from "@/lib/client/auth";
import { SITE_NAME } from "@/lib/site";

export const metadata = { title: "Client sign in" };

export default async function ClientLoginPage() {
  if (await isClientAuthenticated()) redirect("/client");
  return (
    <main className="client-login-page" id="main" tabIndex={-1}>
      <section className="client-login-card">
        <p className="client-eyebrow">{SITE_NAME}</p>
        <h1>Client portal access</h1>
        <p className="client-login-intro">
          Sign in to preview your website design and check its launch progress.
        </p>
        <ClientLoginForm />
        <p className="client-login-note">Read-only access · Contact your account administrator for help.</p>
      </section>
    </main>
  );
}
