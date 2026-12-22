import { notFound, redirect } from "next/navigation";
import { completeClientWelcomeAction } from "@/app/client/actions";
import { requireClient } from "@/lib/client/auth";
import { getSite } from "@/lib/sites/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Welcome" };

export default async function ClientWelcomePage() {
  const account = await requireClient();
  if (account.welcomeCompletedAt) redirect("/client");
  const site = await getSite(account.siteId);
  if (!site) notFound();

  return (
    <section className="client-welcome client-report-panel">
      <p className="client-eyebrow">Welcome to your client portal</p>
      <h1>{site.business.name}</h1>
      <p>
        Your account is ready. Preview the design selected for {site.business.name}, track its launch,
        and submit content or image updates for administrator review.
      </p>
      <p className="client-welcome__note">
        Your login is linked only to this website. To request changes to the site, contact your account administrator.
      </p>
      <form action={completeClientWelcomeAction}>
        <button type="submit" className="client-welcome__continue">Continue to your design preview</button>
      </form>
    </section>
  );
}
