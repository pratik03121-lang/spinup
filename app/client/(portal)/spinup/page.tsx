import Link from "next/link";
import { notFound } from "next/navigation";
import { ClientLaunchForm } from "@/components/client/client-launch-form";
import { getClientAccount } from "@/lib/client/store";
import { requireClient } from "@/lib/client/auth";
import { getSite, getThemeOrFallback } from "@/lib/sites/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "SPINUP your website" };

export default async function ClientSpinupPage() {
  const session = await requireClient();
  const [account, site] = await Promise.all([
    getClientAccount(session.id),
    getSite(session.siteId),
  ]);
  if (!account || !site) notFound();

  const home = site.pages.find((page) => page.slug === "home");
  if (!home) notFound();
  const theme = await getThemeOrFallback(site.themeId);

  return (
    <div className="client-spinup-page">
      <Link href="/client" className="client-back-link">← Back to client dashboard</Link>
      <header className="client-spinup-heading">
        <p className="client-eyebrow">SPINUP · {theme.name} theme</p>
        <h1>Prepare {site.business.name} for launch</h1>
        <p>
          Add copy and images to the sections chosen for your website. Your administrator reviews everything before it goes live.
        </p>
      </header>
      <ClientLaunchForm sections={home.sections} submission={account.launchSubmission} />
    </div>
  );
}
