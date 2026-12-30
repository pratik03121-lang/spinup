import { prepareIndustrySite } from "./layouts";
import { createBlankSite } from "./factory";
import { industries, type Industry } from "./industry";
import type { Theme } from "./types";
import { themeTechnology } from "./plans";

// Unsplash image IDs; local WebP crops keep previews independent of third-party requests.
const stock = [
  ["1441986300917-64674bd600d8", "Folded shirts and jackets on display"],
  ["1542838132-92c53300491e", "Rows of fresh produce at the market"],
  ["1441984904996-e0b6ba687e04", "Clothing rails under pendant lamps"],
  ["1526047932273-341f2a7631f9", "Pink roses and yellow flowers"],
  ["1497366754035-f200968a6e72", "Glass-walled meeting rooms"],
  ["1504148455328-c376907d081c", "Cordless drill on a workbench"],
  ["1497215728101-856f4ea42174", "Light-filled workspace overlooking the city"],
  ["1528698827591-e19ccd7bc23d", "A bicycle outside a neighborhood storefront"],
  ["1483985988355-763728e1935b", "Shopper carrying bags in the afternoon sun"],
  ["1488459716781-31db52582fe9", "Seasonal vegetables arranged on a produce stand"],
  ["1490750967868-88aa4486c946", "Golden flowers against the blue sky"],
  ["1530124566582-a618bc2615dc", "Tools arranged on a workshop shelf"],
].map(([id, alt]) => ({ src: `/samples/${id}.webp`, alt }));

function venue(id: string, alt: string) {
  return { src: `/images/${id}.webp`, alt };
}

const photos = {
  restaurant: [venue("casa-naranja-hero", "Dining at Casa Naranja"), venue("casa-naranja-plate", "A plated main course"),
    venue("casa-naranja-terrace", "Outdoor dining terrace"), venue("casa-naranja-dessert", "A house dessert"), venue("casa-naranja-room", "Inside the dining room")],
  cafe: ["hero", "counter", "pastries", "latte", "cup"].map(key => venue(`palma-coffee-${key}`, `Coffee shop ${key}`)),
  bar: ["bar", "cocktail", "atmosphere", "hero", "table"].map(key => venue(`the-green-room-${key}`, `Cocktail lounge ${key}`)),
  retail: [stock[1], stock[9], stock[7]],
  shops: [stock[2], stock[0], stock[8]],
  services: [stock[4], stock[6]],
  flowers: [stock[3], stock[10]],
  repairs: [stock[5], stock[11]],
};

type Style = keyof typeof photos;
type Sample = [string, Style, number];
const examples: Record<string, Sample> = {
  "saffron-table": ["Saffron Table", "restaurant", 0],
  "forma-advisory": ["Forma Advisory", "services", 0],
  "maple-roast": ["Maple Roast", "cafe", 0],
  "linen-room": ["Linen Room", "shops", 0],
  "orchard-supply": ["Orchard Supply", "retail", 0],
  "afterglow-cellar": ["Afterglow Cellar", "bar", 0],
  "olive-terrace": ["Olive Terrace", "restaurant", 1],
  "meridian-works": ["Meridian Works", "services", 1],
  "daybreak-coffee": ["Daybreak Coffee", "cafe", 1],
  "thread-avenue": ["Thread Avenue", "shops", 1],
  "harvest-basket": ["Harvest Basket", "retail", 1],
  "copper-hour": ["Copper Hour", "bar", 1],
  "grove-editorial": ["Juniper Table", "restaurant", 2],
  "midnight-brass": ["Brass & Rye", "bar", 0],
  "paper-and-ink": ["Folio", "shops", 1],
  "coastal-studio": ["Shoreline", "restaurant", 2],
  "velvet-lounge": ["The Nightjar", "bar", 2],
  "citrus-market": ["Citrus & Co.", "retail", 1],
  "kyoto-tea": ["Stillwater", "cafe", 4],
  "neon-diner": ["Lucky Penny", "restaurant", 1],
  "riviera-blue": ["Blue Harbor", "restaurant", 0],
  "clay-oven": ["Ember House", "restaurant", 4],
  "nordic-roast": ["Northline", "cafe", 3],
  "orchid-room": ["Orchid Social", "bar", 1],
  "union-supply": ["Union Supply", "retail", 2],
  "market-basket": ["Maple Market", "retail", 0],
  "soho-atelier": ["Studio Vale", "shops", 0],
  "wildflower-lane": ["Bloom & Stem", "flowers", 0],
  "civic-partners": ["Oak & Ellis", "services", 0],
  "field-works": ["Westside Repair", "repairs", 0],
  "hudson-table": ["Hudson Table", "restaurant", 0],
  "pacific-kitchen": ["Salt & Olive", "restaurant", 1],
  "morning-press": ["Daybreak", "cafe", 1],
  "sunroom-bakery": ["Honey & Flour", "cafe", 2],
  "after-hours": ["The Lantern", "bar", 3],
  "tap-district": ["Copper Lane", "bar", 0],
};

const copy = {
  retail: {
    category: "Neighborhood market", intro: "Fresh produce, small-batch pantry goods and a rotating shelf of local favorites.",
    story: "Our first stall held six crates of apples. Today the market fills an entire corner, with a chalkboard at the door listing what came in this morning.",
    items: [["Market box", "A changing selection of fruit and vegetables for two.", "$24"], ["Pantry pair", "Cold-pressed olive oil and aged balsamic vinegar.", "$32"], ["Citrus marmalade", "A bright, bittersweet preserve with strips of orange peel.", "$9"]],
  },
  shops: {
    category: "Independent boutique", intro: "Easy layers, natural fabrics and thoughtful accessories for everyday wear.",
    story: "We start each collection with a small palette and a handful of fabrics. Bring in a favorite piece and our team will help you find something that works with it.",
    items: [["Linen overshirt", "Washed flax with a relaxed fit and deep patch pockets.", "$98"], ["Canvas carryall", "Heavy cotton canvas with an inside pocket and wide straps.", "$54"], ["Everyday knit", "Soft ribbed cotton in oat, moss or charcoal.", "$78"]],
  },
  flowers: {
    category: "Flower shop", intro: "Seasonal bouquets, loose stems and custom arrangements made at our neighborhood flower counter.",
    story: "The day starts at the flower market. Back in the studio we build each arrangement around the colors, shapes and textures that caught our eye.",
    items: [["Hand-tied bunch", "A mix of fresh blooms wrapped in kraft paper.", "$38"], ["Garden vase", "A low, loose centerpiece in a reusable glass vase.", "$75"], ["Event flowers", "A custom palette for the tables and the welcome desk.", "By quote"]],
  },
  services: {
    category: "Business consulting", intro: "Practical planning and hands-on operations support for independent businesses and growing teams.",
    story: "We sit down with your team, map out a typical week and identify where work slows down. Each engagement ends with a clear plan and a named owner for each next step.",
    items: [["Discovery session", "A 60-minute conversation about your goals and priorities.", "$150"], ["Operations review", "A walkthrough of everyday processes and a written action plan.", "$850"], ["Team workshop", "A working session for managers and their teams.", "By quote"]],
  },
  repairs: {
    category: "Home repair", intro: "Small repairs, custom shelving and scheduled maintenance for homes and local storefronts.",
    story: "Our work starts with a walkthrough and an itemized estimate. From the first measurement to the final cleanup, you know who is on the job and what comes next.",
    items: [["Service visit", "Troubleshooting and minor repairs for doors and hardware.", "From $95"], ["Shelf installation", "Measured, leveled and anchored to suit your wall.", "From $140"], ["Maintenance plan", "Scheduled seasonal checks and a written repair list.", "By quote"]],
  },
  restaurant: {
    category: "Seasonal restaurant", intro: "A neighborhood dining room for flame-grilled plates, shared starters and leisurely dinners.",
    story: "Our open kitchen is built around a wood fire. Sit at the counter to watch the cooks, or settle in at a long table with a few small plates to pass around.",
    items: [["Burrata & citrus", "Blood orange, torn basil and toasted sourdough.", "$15"], ["Grilled sea bass", "Charred lemon, fennel and crushed potatoes.", "$32"], ["Olive oil cake", "Vanilla cream, roasted pears and toasted almonds.", "$11"]],
  },
  cafe: {
    category: "Café & bakery", intro: "Freshly ground coffee, warm pastries and a sunny spot to start your morning.",
    story: "The first trays come out of the oven just before we open. We dial in the espresso as the neighborhood wakes up, then set out the day's bakes on the counter.",
    items: [["House latte", "Double espresso, silky milk and a hint of caramel.", "$5.50"], ["Butter croissant", "Golden layers with a crisp shell and soft center.", "$4.75"], ["Iced matcha", "Stone-ground green tea whisked over ice with oat milk.", "$6"]],
  },
  bar: {
    category: "Cocktail bar", intro: "House cocktails, local drafts and a late-night soundtrack in a low-lit neighborhood bar.",
    story: "Behind the bar, we press citrus and prepare syrups in small batches. Pull up a stool and tell us what you like, or choose a house favorite from the list.",
    items: [["Golden hour", "Bourbon, honey, lemon and orange bitters.", "$16"], ["Local lager", "Crisp, lightly hopped and poured from the tap.", "$8"], ["Ginger fizz", "Fresh lime, ginger and sparkling water. Alcohol-free.", "$9"]],
  },
};

export function sampleFor(theme: Pick<Theme,"id"|"industry">) {
  const preset = Object.hasOwn(examples, theme.id) ? examples[theme.id] : undefined;
  const [name, style, index] = preset ?? ["Linden & Co.", theme.industry ?? "restaurant", 0];
  const industry: Industry = style === "flowers" ? "shops" : style === "repairs" ? "services" : style;
  const kind = theme.industry ?? industry;
  const key = industry === kind ? style : kind;
  const images = photos[key];
  return { name, kind, key, images, cover: images[index % images.length], ...copy[key] };
}

export function sampleSite(theme: Theme) {
  const sample = sampleFor(theme);
  const { name, kind, category, images, cover, intro, story, items } = sample;
  const profile = industries[kind];
  const site = createBlankSite({ clientName: name, slug: "sample", themeId: theme.id, plan: theme.tier==="3.0"?"pro":theme.tier==="2.0"?"growth":"starter", existingSlugs: [],
    schemaType: profile.type, category, city: "Portland", neighbourhood: "Pearl District", region: "OR",
    street: "125 Example Avenue", postalCode: "97209", timezone: "America/Los_Angeles", phone: "(503) 555-0142" });
  site.hideCredit = true;
  site.footerText = `© ${name} · Fictional business for design preview`;
  const b = site.business;
  b.shortDescription = intro;
  b.description = [story];
  b.primaryImage = cover.src;
  b.primaryImageAlt = cover.alt;
  b.images = images.map((image, i) => ({ ...image, id: `photo-${i}`, caption: "" }));
  b.contact.reservationUrl = "/visit#contact";
  b.contact.reservationLabel = kind === "restaurant" || kind === "bar" ? "Reservations" : kind === "services" ? "Get a quote" : "Plan a visit";
  b.contact.email = "hello@example.com";
  b.contact.websiteUrl = "https://example.com";
  const [opens, closes] = kind === "bar" ? ["16:00", "23:30"] : kind === "cafe" ? ["07:00", "16:00"] :
    kind === "restaurant" ? ["11:30", "22:00"] : ["09:00", "18:00"];
  b.hours.days = b.hours.days.map(day => ({ ...day, periods: day.closed ? [] : [{ opens, closes }] }));
  b.menu.intro = intro;
  b.menu.sections = [{ title: "Highlights", description: "", items: items.map(([title, description, price], i) => ({
    name: title, description, price, dietary: [], signature: i === 0,
  })) }];
  b.faqs = [
    { question: "Where can I find you?", answer: "Our entrance is on Example Avenue in Portland’s Pearl District, just past the corner." },
    { question: "Are you open on weekends?", answer: "Yes, we keep our regular hours on Saturday and Sunday. We close on Mondays." },
    { question: "How can I get in touch?", answer: "Use the Visit page for our phone number, email and directions." },
  ];
  const home = site.pages[0];
  home.sections[0].eyebrow = "Pearl District · Portland, OR";
  home.sections[0].emphasis = category;
  for (const page of site.pages) {
    const storyBlock = page.sections.find(s => s.id === "story");
    if (storyBlock) Object.assign(storyBlock, { image: images[1].src, imageAlt: images[1].alt, layout: "image-right" });
    const cta = page.sections.find(s => s.type === "cta");
    if (cta) Object.assign(cta, { image: images.at(-1)?.src, imageAlt: images.at(-1)?.alt });
  }
  site.technology=themeTechnology(theme);
  if (site.plan!=="starter") prepareIndustrySite(site,true);
  return site;
}
