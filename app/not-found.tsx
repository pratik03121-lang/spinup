import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Page not found",
  description: "The page you are looking for is not on the map.",
  robots: {
    index: false,
    follow: true,
  },
};

export default function NotFound() {
  return (
    <>
      <SiteHeader />

      <main id="main">
        <section className="not-found">
          <div className="container not-found__inner">
            <p className="eyebrow">404 — Off the map</p>
            <h1 className="display not-found__title">
              This room is not{" "}
              <br />
              <em>on the map.</em>
            </h1>
            <p className="not-found__copy">
              The address may have changed, the page may have moved, or the link was
              never quite right. Start with the directory.
            </p>
            <div className="not-found__actions">
              <Link href="/locations" className="button button--primary">
                Browse locations
                <ArrowRight size={16} />
              </Link>
              <Link href="/" className="button button--outline">
                Back to SPINUP
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
