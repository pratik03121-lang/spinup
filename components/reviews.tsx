import { ArrowUpRight, Check } from "@/components/icons";
import { TrackedLink } from "@/components/tracked-link";
import type { Location } from "@/lib/types";

export function Reviews({ location }: { location: Location }) {
  const hasTestimonials = location.reviews.testimonials.length > 0;

  return (
    <div className="reviews-layout">
      <div className="reviews-copy">
        <p className="reviews-mark" aria-hidden="true">“</p>
        <p className="reviews-lead">
          {hasTestimonials
            ? "Kind words from guests, published with permission."
            : "We don’t publish invented testimonials."}
        </p>
        <p className="reviews-body">
          {hasTestimonials
            ? "Every quote on this page is linked to a verified guest review. Ratings and review counts are never copied into structured data."
            : "Instead of writing quotes for a template, we link to the platforms where guests leave real feedback. Replace these links with the venue’s verified profiles before launch."}
        </p>
        <div className="reviews-checks">
          <span><Check size={15} /> No fabricated ratings</span>
          <span><Check size={15} /> No self-serving review schema</span>
          <span><Check size={15} /> Verified profiles only</span>
        </div>
      </div>

      <div className="reviews-links">
        {hasTestimonials ? (
          <div className="testimonial-list">
            {location.reviews.testimonials.map((testimonial) => (
              <blockquote key={`${testimonial.author}-${testimonial.quote}`} className="testimonial">
                <p>“{testimonial.quote}”</p>
                <footer>
                  <cite>{testimonial.author}</cite>
                  <span>{testimonial.source}</span>
                </footer>
              </blockquote>
            ))}
          </div>
        ) : null}

        <div className="review-platforms">
          {location.reviews.links.map((link) => (
            <TrackedLink
              key={link.platform}
              href={link.url}
              event="review_click"
              eventParams={{
                location_id: location.id,
                location_name: location.name,
                platform: link.platform,
              }}
              className="review-platform"
            >
              <span className="review-platform__name">{link.platform}</span>
              <span className="review-platform__label">{link.label}</span>
              <ArrowUpRight size={18} />
            </TrackedLink>
          ))}
        </div>

        <p className="reviews-disclaimer">
          Review links open in a new tab. {location.name} does not control the
          content or availability of third-party review platforms.
        </p>
      </div>
    </div>
  );
}
