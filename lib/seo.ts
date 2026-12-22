import type { Metadata } from "next";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import type { Location } from "@/lib/types";

type RobotsSetting = {
  index: boolean;
  follow: boolean;
};

function parseRobots(value: string): RobotsSetting {
  const [indexDirective, followDirective] = value.split(",");
  return {
    index: indexDirective?.trim() === "index",
    follow: followDirective?.trim() === "follow",
  };
}

export function buildPageMetadata({
  title,
  description,
  path,
  image,
  robots = "index,follow",
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  path: string;
  image: string;
  robots?: string;
  absoluteTitle?: boolean;
}): Metadata {
  const url = absoluteUrl(path);
  const imageUrl = absoluteUrl(image);
  const parsedRobots = parseRobots(robots);

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: {
      canonical: url,
    },
    robots: {
      index: parsedRobots.index,
      follow: parsedRobots.follow,
      googleBot: {
        index: parsedRobots.index,
        follow: parsedRobots.follow,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: SITE_NAME,
      url,
      title,
      description,
      images: [
        {
          url: imageUrl,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export function buildLocationMetadata(location: Location): Metadata {
  return buildPageMetadata({
    title: location.seo.title,
    description: location.seo.description,
    path: location.path,
    image: location.seo.ogImage,
    robots: location.seo.robots,
    absoluteTitle: true,
  });
}
