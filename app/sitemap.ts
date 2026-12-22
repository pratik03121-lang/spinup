import type { MetadataRoute } from "next";
import { publishedLocations, databaseUpdatedAt } from "@/lib/locations";
import { absoluteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const databaseDate = new Date(`${databaseUpdatedAt}T12:00:00Z`);

  const routes: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl("/"),
      lastModified: databaseDate,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: absoluteUrl("/locations"),
      lastModified: databaseDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
  ];

  for (const location of publishedLocations) {
    routes.push({
      url: absoluteUrl(location.path),
      lastModified: new Date(`${location.lastVerifiedAt}T12:00:00Z`),
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  return routes;
}
