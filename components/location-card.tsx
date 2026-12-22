import Image from "next/image";
import { ArrowUpRight } from "@/components/icons";
import { TrackedLink } from "@/components/tracked-link";
import type { Location } from "@/lib/types";

export function LocationCard({
  location,
  priority = false,
}: {
  location: Location;
  priority?: boolean;
}) {
  return (
    <article className="location-card">
      <TrackedLink
        href={location.path}
        event="location_card_click"
        eventParams={{
          location_id: location.id,
          location_name: location.name,
          placement: "location_card",
        }}
        className="location-card__link"
      >
        <div className="location-card__media">
          <Image
            src={location.primaryImage}
            alt={location.primaryImageAlt}
            fill
            sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
            priority={priority}
          />
          <span className="location-card__tag">{location.category}</span>
          <span className="location-card__arrow" aria-hidden="true">
            <ArrowUpRight size={18} />
          </span>
        </div>
        <div className="location-card__body">
          <p className="location-card__place">
            {location.address.neighbourhood}, {location.address.city}
          </p>
          <h3 className="location-card__name">{location.name}</h3>
          <p className="location-card__note">{location.shortDescription}</p>
          <p className="location-card__meta">
            {location.cuisine.slice(0, 2).join(" · ")} <span>{location.priceRange}</span>
          </p>
        </div>
      </TrackedLink>
    </article>
  );
}
