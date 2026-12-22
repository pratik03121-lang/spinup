export const industries = {
  retail: { name: "Retail", type: "Store", catalog: "Products", slug: "products", action: "Contact store", heading: "Featured products" },
  shops: { name: "Specialty shops", type: "ClothingStore", catalog: "Collections", slug: "collections", action: "Ask about availability", heading: "Explore the collections" },
  services: { name: "Business & services", type: "LocalBusiness", catalog: "Services", slug: "services", action: "Request information", heading: "How we can help" },
  restaurant: { name: "Restaurants", type: "Restaurant", catalog: "Menu", slug: "menu", action: "Contact restaurant", heading: "From the kitchen" },
  cafe: { name: "Cafés & bakeries", type: "CafeOrCoffeeShop", catalog: "Menu", slug: "menu", action: "Contact café", heading: "Coffee, drinks & food" },
  bar: { name: "Bars & pubs", type: "BarOrPub", catalog: "Drinks", slug: "drinks", action: "Contact bar", heading: "Behind the bar" },
} as const;
export type Industry = keyof typeof industries;
export const industryKeys = Object.keys(industries) as Industry[];

export const businessKinds = {
  Restaurant: ["restaurant", "Restaurant"], FastFoodRestaurant: ["restaurant", "Fast food restaurant"],
  CafeOrCoffeeShop: ["cafe", "Café or coffee shop"], Bakery: ["cafe", "Bakery"],
  BarOrPub: ["bar", "Bar or pub"], Brewery: ["bar", "Brewery"],
  Store: ["retail", "Retail store"], GroceryStore: ["retail", "Grocery store"],
  ConvenienceStore: ["retail", "Convenience store"], ElectronicsStore: ["retail", "Electronics store"],
  FurnitureStore: ["retail", "Furniture store"], HardwareStore: ["retail", "Hardware store"],
  ClothingStore: ["shops", "Clothing store"], ShoeStore: ["shops", "Shoe store"],
  BookStore: ["shops", "Bookstore"], JewelryStore: ["shops", "Jewelry store"],
  Florist: ["shops", "Florist"], PetStore: ["shops", "Pet store"],
  LocalBusiness: ["services", "Local business"], AccountingService: ["services", "Accounting service"],
  LegalService: ["services", "Legal service"], RealEstateAgent: ["services", "Real estate agent"],
  HairSalon: ["services", "Hair salon"], BeautySalon: ["services", "Beauty salon"],
  AutoRepair: ["services", "Auto repair"], Dentist: ["services", "Dentist"],
  HealthClub: ["services", "Health club"], HomeAndConstructionBusiness: ["services", "Home services"],
  Electrician: ["services", "Electrician"], Plumber: ["services", "Plumber"],
} as const satisfies Record<string, readonly [Industry, string]>;
export type BusinessKind = keyof typeof businessKinds;
export function catalogPage(site: import("./types").Site) {
  return site.pages.find(p => p.slug !== "home" && p.sections.some(s => s.type === "menu"));
}
export const kindKeys = Object.keys(businessKinds) as BusinessKind[];

export function industryFor(type: BusinessKind) {
  const [key, category] = businessKinds[type];
  return { ...industries[key], key, category, food: ["restaurant", "cafe", "bar"].includes(key) };
}
