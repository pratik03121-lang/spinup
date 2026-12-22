export type DayOfWeek =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export type SchemaBusinessType =
  | "Restaurant"
  | "BarOrPub"
  | "CafeOrCoffeeShop"
  | "LocalBusiness";

export type OpeningPeriod = {
  opens: string;
  closes: string;
};

export type OpeningDay = {
  day: DayOfWeek;
  closed: boolean;
  periods: OpeningPeriod[];
};

export type SpecialHour = {
  date: string;
  closed: boolean;
  periods: OpeningPeriod[];
  note: string;
};

export type TemporaryClosure = {
  start: string;
  end: string;
  reason: string;
} | null;

export type ImageCategory =
  | "exterior"
  | "interior"
  | "food"
  | "drinks"
  | "atmosphere"
  | "events";

export type LocationImage = {
  id: string;
  src: string;
  alt: string;
  caption: string;
  category: ImageCategory;
  credit: string;
};

export type MenuItem = {
  image?: string;
  imageAlt?: string;
  url?: string;
  name: string;
  description: string;
  price?: string;
  dietary: string[];
  signature: boolean;
};

export type MenuSection = {
  title: string;
  description: string;
  items: MenuItem[];
};

export type Menu = {
  intro: string;
  url: string;
  sections: MenuSection[];
};

export type ReviewLink = {
  platform: string;
  url: string;
  label: string;
};

export type Testimonial = {
  quote: string;
  author: string;
  source: string;
  sourceUrl: string | null;
  date: string | null;
  verified: boolean;
};

export type Faq = {
  question: string;
  answer: string;
};

export type Landmark = {
  name: string;
  distance: string;
  note: string;
};

export type TransportOption = {
  mode: string;
  detail: string;
};

export type SocialProfile = {
  platform: string;
  url: string;
  handle: string;
};

export type SeoSettings = {
  title: string;
  description: string;
  canonicalPath: string;
  ogImage: string;
  keywords: string[];
  robots: string;
};

export type LocationAddress = {
  street: string;
  neighbourhood: string;
  city: string;
  region: string;
  regionCode: string;
  postalCode: string;
  country: string;
  countryCode: string;
};

export type LocationContact = {
  phone: string;
  phoneDisplay: string;
  email: string;
  websiteUrl: string;
  reservationUrl: string;
  reservationLabel: string;
  menuUrl: string;
  googleMapsUrl: string;
  appleMapsUrl: string;
  googlePlaceId: string | null;
};

export type LocationHours = {
  timezone: string;
  note: string;
  days: OpeningDay[];
  specialHours: SpecialHour[];
  temporaryClosure: TemporaryClosure;
};

export type Location = {
  id: string;
  name: string;
  legalName: string;
  category: string;
  schemaType: SchemaBusinessType;
  tagline: string;
  shortDescription: string;
  description: string[];
  concept: string;
  atmosphere: string;
  experience: string;
  uniqueDetails: string[];
  slug: string;
  citySlug: string;
  neighbourhoodSlug: string;
  path: string;
  address: LocationAddress;
  geo: {
    latitude: number;
    longitude: number;
  };
  contact: LocationContact;
  hours: LocationHours;
  cuisine: string[];
  priceRange: string;
  acceptsReservations: boolean;
  dietaryNotes: string[];
  primaryImage: string;
  primaryImageAlt: string;
  images: LocationImage[];
  menu: Menu;
  reviews: {
    links: ReviewLink[];
    testimonials: Testimonial[];
  };
  faqs: Faq[];
  landmarks: Landmark[];
  transport: TransportOption[];
  neighbourhoodIntro: string;
  socialProfiles: SocialProfile[];
  seo: SeoSettings;
  status: "published" | "draft";
  featured: boolean;
  establishedYear: number;
  lastVerifiedAt: string;
};
