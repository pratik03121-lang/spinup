export const defaultLabels = {
  visit: "Visit", explore: "Explore", plan: "Plan a visit",
  directions: "Get directions", official: "Official website",
  google: "Google Maps", apple: "Apple Maps", call: "Call",
  mobileDirections: "Directions", phone: "Telephone", email: "Email",
  website: "Website", reservations: "Reservations", signature: "Signature",
  closure: "Temporary closure", special: "Upcoming special hours",
  emptyMenu: "The menu is being added. Please check back soon or call the venue.",
  emptyFaq: "No questions have been added yet.",
  emptyReviews: "No review profiles are available yet.",
  reviewNote: "Review links open in a new tab. The venue does not control third-party platform content.",
};
export type SiteLabels = Partial<typeof defaultLabels>;
