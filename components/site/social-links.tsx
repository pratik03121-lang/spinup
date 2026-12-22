import {
  ArrowUpRight,
  Facebook,
  GoogleG,
  Instagram,
  LinkedIn,
  Pinterest,
  TikTok,
  WhatsApp,
  XSocial,
  Yelp,
  YouTube,
} from "@/components/icons";
import { TrackedLink } from "@/components/tracked-link";
import type { Site } from "@/lib/sites/types";

export function SocialIcon({ platform, size = 16 }: { platform: string; size?: number }) {
  const name = platform.toLowerCase();
  if (name.includes("instagram")) return <Instagram size={size} />;
  if (name.includes("facebook")) return <Facebook size={size} />;
  if (name.includes("linkedin")) return <LinkedIn size={size} />;
  if (name.includes("youtube")) return <YouTube size={size} />;
  if (name.includes("tiktok")) return <TikTok size={size} />;
  if (name === "x" || name.includes("twitter")) return <XSocial size={size} />;
  if (name.includes("pinterest")) return <Pinterest size={size} />;
  if (name.includes("yelp")) return <Yelp size={size} />;
  if (name.includes("google")) return <GoogleG size={size} />;
  if (name.includes("whatsapp")) return <WhatsApp size={size} />;
  return <ArrowUpRight size={size} />;
}

/**
 * Compact social row used in the required CTA band. The footer has its own
 * labelled variant, but both share the same icon mapping.
 */
export function SocialLinks({ site, className }: { site: Site; className?: string }) {
  const profiles = site.business.socials;
  if (!profiles.length) return null;
  return (
    <div className={className ?? "t-cta__socials"} aria-label={`${site.business.name} social profiles`}>
      {profiles.map((profile) => (
        <TrackedLink
          key={`${profile.platform}-${profile.url}`}
          href={profile.url}
          event="social_click"
          eventParams={{ location_name: site.business.name, platform: profile.platform, placement: "tenant_cta" }}
          className="t-social-link"
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${profile.platform}: ${profile.handle}`}
        >
          <SocialIcon platform={profile.platform} />
          <span className="sr-only">{profile.platform}</span>
        </TrackedLink>
      ))}
    </div>
  );
}
