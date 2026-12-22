import { promises as fs } from "node:fs";
import path from "node:path";

const root = process.cwd();
const dataDir = path.join(root, "data");
const force = process.argv.includes("--force");
const stamp = new Date().toISOString();

const locationsRaw = JSON.parse(
  await fs.readFile(path.join(dataDir, "locations.json"), "utf8"),
);
const locations = locationsRaw.locations;

const themes = [
  {
    id: "grove-editorial",
    name: "Grove Editorial",
    description:
      "Warm bone, deep forest and burnt orange. Serif headlines, photography-led, classic hospitality.",
    tokens: {
      background: "#f4efe6",
      surface: "#fbf7ef",
      ink: "#14251c",
      muted: "#5d6b61",
      accent: "#b54a22",
      accentContrast: "#fff8f0",
      darkBackground: "#0b1913",
      darkInk: "#f4efe6",
      border: "#d9d0c0",
      radius: "0px",
      displayFont: "fraunces",
      bodyFont: "manrope",
      headingWeight: 500,
      letterSpacing: "-0.02em",
      layout: "editorial",
      buttonStyle: "solid",
      heroStyle: "full",
    },
    builtIn: true,
    createdAt: stamp,
    updatedAt: stamp,
  },
  {
    id: "midnight-brass",
    name: "Midnight Brass",
    description:
      "Near-black rooms, brass accents and cream type. A moody, confident look for cocktail bars.",
    tokens: {
      background: "#0e0e10",
      surface: "#17171a",
      ink: "#f3ede0",
      muted: "#b8ad99",
      accent: "#c9a227",
      accentContrast: "#15130a",
      darkBackground: "#08080a",
      darkInk: "#f3ede0",
      border: "#2a2a2e",
      radius: "2px",
      displayFont: "fraunces",
      bodyFont: "manrope",
      headingWeight: 400,
      letterSpacing: "0em",
      layout: "bold",
      buttonStyle: "solid",
      heroStyle: "full",
    },
    builtIn: true,
    createdAt: stamp,
    updatedAt: stamp,
  },
  {
    id: "paper-and-ink",
    name: "Paper & Ink",
    description:
      "White paper, black type and a single red accent. Minimal, editorial and fast to read.",
    tokens: {
      background: "#faf7f0",
      surface: "#ffffff",
      ink: "#141414",
      muted: "#5a5a5a",
      accent: "#b3261e",
      accentContrast: "#ffffff",
      darkBackground: "#141414",
      darkInk: "#faf7f0",
      border: "#dad3c6",
      radius: "0px",
      displayFont: "georgia",
      bodyFont: "manrope",
      headingWeight: 400,
      letterSpacing: "0em",
      layout: "minimal",
      buttonStyle: "outline",
      heroStyle: "minimal",
    },
    builtIn: true,
    createdAt: stamp,
    updatedAt: stamp,
  },
  {
    id: "coastal-studio",
    name: "Coastal Studio",
    description:
      "Sand, deep teal and soft geometry. Friendly, rounded and suited to cafés and all-day rooms.",
    tokens: {
      background: "#f2f0e8",
      surface: "#ffffff",
      ink: "#14302f",
      muted: "#5a6c6a",
      accent: "#0f6f6e",
      accentContrast: "#ffffff",
      darkBackground: "#0b2423",
      darkInk: "#f2f0e8",
      border: "#cbd8d4",
      radius: "18px",
      displayFont: "manrope",
      bodyFont: "manrope",
      headingWeight: 700,
      letterSpacing: "-0.01em",
      layout: "classic",
      buttonStyle: "pill",
      heroStyle: "split",
    },
    builtIn: true,
    createdAt: stamp,
    updatedAt: stamp,
  },
];

// Extend the library without resetting any existing theme or client records.
const additions = [
  ["Velvet Lounge", "Wine and blush for an intimate dining room.", 1, "#210f1b", "#341428", "#fff4f0", "#d7b7c5", "#ffb2ab", "classic", "full", "pill", "georgia", "fade"],
  ["Citrus Market", "Bold citrus, charcoal type and a bright split cover.", 0, "#fff9df", "#fffef5", "#252919", "#55583e", "#8c3c00", "bold", "split", "solid", "manrope", "slide"],
  ["Kyoto Tea", "Soft sage, understated type and compact spacing.", 2, "#eaf0df", "#f9fcf3", "#182f25", "#465a47", "#285c40", "minimal", "minimal", "outline", "georgia", "fade"],
  ["Neon Diner", "Electric lime and oversized type for late-night venues.", 1, "#111519", "#202631", "#f7fafb", "#bcc7cf", "#cdff54", "bold", "full", "pill", "system", "zoom"],
  ["Riviera Blue", "Cobalt, white linen and a rounded photo layout.", 3, "#f1f6ff", "#ffffff", "#10285c", "#455775", "#1845be", "classic", "split", "pill", "fraunces", "rise"],
  ["Clay Oven", "Rust, sand and expressive headlines for artisan kitchens.", 0, "#f9e9db", "#fff5ee", "#391d19", "#69483b", "#973018", "editorial", "full", "solid", "fraunces", "reveal"],
  ["Nordic Roast", "Minimal type, cool grey and monochrome photography.", 2, "#edeeef", "#ffffff", "#181a20", "#464b55", "#293951", "minimal", "split", "solid", "mono", "none"],
  ["Orchid Room", "Plum, lilac buttons and a theatrical cover.", 1, "#1e1232", "#301e49", "#fcf7ff", "#d1bce7", "#deb1ff", "editorial", "full", "pill", "fraunces", "rise"],
];
additions.push(
  ["Union Supply", "High-contrast product grid for general retail and hardware stores.", 2, "#f3f5f7", "#ffffff", "#142033", "#475568", "#1149ad", "bold", "split", "solid", "manrope", "slide", "retail"],
  ["Market Basket", "Leaf green and warm ivory for groceries and neighborhood markets.", 3, "#f5f5e8", "#ffffff", "#16332a", "#455c50", "#276141", "classic", "full", "pill", "fraunces", "rise", "retail"],
  ["Soho Atelier", "Editorial lookbook for boutiques, fashion and jewelry.", 2, "#faf5f2", "#ffffff", "#311e26", "#655259", "#893058", "editorial", "split", "outline", "georgia", "fade", "shops"],
  ["Wildflower Lane", "Pastel galleries for florists, gifts and independent shops.", 3, "#fff2ec", "#fffaf8", "#362529", "#674f51", "#8b3739", "classic", "full", "pill", "fraunces", "reveal", "shops"],
  ["Civic Partners", "Navy service cards for advisors, agencies and local offices.", 2, "#f3f6fa", "#ffffff", "#112842", "#445972", "#174d88", "editorial", "split", "solid", "georgia", "fade", "services"],
  ["Field Works", "Industrial amber and graphite for trades and repair teams.", 1, "#141b21", "#202c36", "#f7f9fb", "#bcc9d0", "#ffbe50", "bold", "full", "solid", "manrope", "rise", "services"],
  ["Hudson Table", "Linen menus and Bordeaux accents for dinner service.", 0, "#faf3e6", "#fffdf7", "#331e25", "#705654", "#852a38", "editorial", "full", "solid", "fraunces", "fade", "restaurant"],
  ["Pacific Kitchen", "Fresh teal split photography for casual dining.", 3, "#eff9f7", "#ffffff", "#0e353c", "#435d60", "#006265", "classic", "split", "pill", "manrope", "rise", "restaurant"],
  ["Morning Press", "Editorial espresso and cream for coffee and pastry counters.", 0, "#fbf3e6", "#fffdf7", "#352419", "#675342", "#78401a", "editorial", "split", "solid", "georgia", "slide", "cafe"],
  ["Sunroom Bakery", "Cinnamon and peach for a photograph-led bakery.", 3, "#fff1db", "#fffbf4", "#46291e", "#704e41", "#943d18", "classic", "full", "pill", "fraunces", "fade", "cafe"],
  ["After Hours", "Ink blue, amber and full-width cocktail photography.", 1, "#091322", "#111f34", "#fff5e5", "#bcc6d4", "#f2be74", "editorial", "full", "pill", "fraunces", "zoom", "bar"],
  ["Tap District", "Copper and charcoal for pubs, taprooms and breweries.", 1, "#1a1817", "#2b2724", "#fff4da", "#cfc1af", "#ffaf66", "bold", "split", "solid", "manrope", "slide", "bar"],
);
for (const [name, description, base, background, surface, ink, muted, accent, layout, heroStyle, buttonStyle, displayFont, motion, industry] of additions) {
  const dark = base === 1;
  themes.push({
    id: name.toLowerCase().replaceAll(" ", "-"), name, description, industry,
    builtIn: true, createdAt: stamp, updatedAt: stamp,
    tokens: {
      ...themes[base].tokens, background, surface, ink, muted, accent, layout,
      heroStyle, buttonStyle, displayFont, accentContrast: dark ? background : "#ffffff",
      darkBackground: dark ? background : ink, darkInk: dark ? ink : background,
      border: dark ? muted : "#cec9bf", headingWeight: layout === "bold" ? 800 : 500,
      effects: { motion, saturation: displayFont === "mono" ? 0 : 100,
        spacing: layout === "minimal" ? 80 : 105, duration: dark ? 900 : 550 },
    },
  });
}

if (process.argv.includes("--add-themes")) {
  const file = path.join(dataDir, "themes.json");
  const db = JSON.parse(await fs.readFile(file, "utf8"));
  const missing = themes.filter(t => !db.themes.some(existing => existing.id === t.id));
  if (missing.length) {
    await backup(file);
    db.themes.push(...missing);
    db.updated_at = stamp;
    await fs.writeFile(`${file}.tmp`, `${JSON.stringify(db, null, 2)}\n`);
    await fs.rename(`${file}.tmp`, file);
  }
  console.log(`Added ${missing.length} themes; ${db.themes.length} available.`);
  process.exit(0);
}

const image = (entry) => ({
  id: entry.image_id,
  src: entry.src,
  alt: entry.alt,
  caption: entry.caption,
});

const section = (id, type, data) => ({ id, type, ...data });

function business(location) {
  return {
    name: location.business_name,
    legalName: location.legal_name,
    category: location.business_category,
    schemaType: location.schema_type,
    tagline: location.tagline,
    shortDescription: location.short_description,
    description: location.description,
    address: {
      street: location.street_address,
      neighbourhood: location.neighbourhood,
      city: location.city,
      region: location.state_region,
      postalCode: location.postal_code,
      country: location.country,
    },
    geo: {
      latitude: location.latitude,
      longitude: location.longitude,
    },
    contact: {
      phone: location.telephone,
      phoneDisplay: location.telephone_display,
      email: location.email,
      websiteUrl: location.website_url,
      reservationUrl: location.reservation_url,
      reservationLabel: location.reservation_label,
      googleMapsUrl: location.google_maps_url,
      appleMapsUrl: location.apple_maps_url,
    },
    hours: {
      timezone: location.timezone,
      note: location.opening_hours_note,
      days: location.opening_hours,
      specialHours: location.special_hours,
      temporaryClosure: location.temporary_closure,
    },
    primaryImage: location.primary_image,
    primaryImageAlt: location.primary_image_alt,
    images: location.images.map(image),
    menu: {
      intro: location.menu.intro,
      sections: location.menu.sections,
    },
    faqs: location.faqs,
    socials: location.social_profiles,
    reviews: location.reviews.links,
    cuisine: location.cuisine,
    priceRange: location.price_range,
    acceptsReservations: location.accepts_reservations,
  };
}

const heroCopy = {
  "the-green-room": {
    title: "A greenhouse",
    emphasis: "for the night.",
  },
  "palma-coffee": {
    title: "First light,",
    emphasis: "every day.",
  },
  "casa-naranja": {
    title: "The long table",
    emphasis: "under the orange tree.",
  },
};

const siteMeta = [
  {
    slug: "the-green-room",
    locationSlug: "the-green-room",
    themeId: "grove-editorial",
    domain: "greenroom.localhost",
    homeTitle: "The Green Room — Cocktail Bar & Restaurant in Wynwood, Miami",
    homeDescription:
      "A cocktail bar and seasonal kitchen in a converted 1940s warehouse in Wynwood. Wood-fired plates, inventive drinks and a plant-filled courtyard.",
  },
  {
    slug: "palma-coffee",
    locationSlug: "palma-coffee",
    themeId: "paper-and-ink",
    domain: "palma.localhost",
    homeTitle: "Palma Coffee — Café & Bakery in Little Havana, Miami",
    homeDescription:
      "A family-run Cuban café and bakery on Calle Ocho. House-roasted coffee, pastries baked every morning and a standing counter for quick cafecitos.",
  },
  {
    slug: "casa-naranja",
    locationSlug: "casa-naranja",
    themeId: "coastal-studio",
    domain: "casa.localhost",
    homeTitle: "Casa Naranja — Spanish Restaurant & Wine Bar in Coconut Grove",
    homeDescription:
      "A Spanish restaurant and wine bar in a 1920s Coconut Grove cottage, built around a courtyard, a wood oven and a very long lunch.",
  },
];

function buildPages(location, meta) {
  const copy = heroCopy[meta.locationSlug];
  const b = business(location);
  const menuPath = "/menu";
  const aboutPath = "/about";
  const visitPath = "/visit";
  const gallery = b.images.slice(1, 5);
  const aboutImage = b.images[3] ?? b.images[0];
  const locationBody = [
    location.neighbourhood_intro,
    `${b.address.street}, ${b.address.neighbourhood}, ${b.address.city} ${b.address.postalCode}.`,
  ];

  return [
    {
      id: "home",
      title: "Home",
      slug: "home",
      seoTitle: meta.homeTitle,
      seoDescription: meta.homeDescription,
      showInNav: false,
      sections: [
        section("home-hero", "hero", {
          eyebrow: `${b.category} · ${b.address.neighbourhood}, ${b.address.city}`,
          title: copy.title,
          emphasis: copy.emphasis,
          body: [b.shortDescription],
          image: b.primaryImage,
          imageAlt: b.primaryImageAlt,
          primaryLabel: b.contact.reservationLabel,
          primaryHref: b.contact.reservationUrl,
          secondaryLabel: "See the menu",
          secondaryHref: menuPath,
        }),
        section("home-about", "text", {
          eyebrow: "The room",
          title: "A room with a point of view.",
          body: [location.description[0], location.description[1] ?? location.concept],
          image: aboutImage.src,
          imageAlt: aboutImage.alt,
          layout: "image-right",
        }),
        section("home-menu", "menu", {
          eyebrow: "The menu",
          title: "What the kitchen is known for.",
          body: [b.menu.intro],
          note: "Menus change with the season. Ask the team about allergens.",
        }),
        section("home-gallery", "gallery", {
          eyebrow: "The room, the plates, the light",
          title: "A look inside.",
          items: gallery,
        }),
        section("home-hours", "hours", {
          eyebrow: "Opening hours",
          title: "When to come by.",
          body: [b.hours.note],
        }),
        section("home-location", "location", {
          eyebrow: "Find the door",
          title: `${b.address.street}, ${b.address.neighbourhood}.`,
          body: locationBody,
        }),
        section("home-faq", "faq", {
          eyebrow: "Good to know",
          title: "Questions, answered.",
        }),
        section("home-cta", "cta", {
          title: "Save a table.",
          emphasis: b.name,
          body: [b.shortDescription],
          primaryLabel: b.contact.reservationLabel,
          primaryHref: b.contact.reservationUrl,
          secondaryLabel: "Directions",
          secondaryHref: b.contact.googleMapsUrl,
        }),
      ],
    },
    {
      id: "menu",
      title: "Menu",
      slug: "menu",
      seoTitle: `${b.name} menu — ${b.address.neighbourhood}, ${b.address.city}`,
      seoDescription: b.menu.intro.slice(0, 175),
      showInNav: true,
      sections: [
        section("menu-hero", "hero", {
          eyebrow: "Menu",
          title: "The menu,",
          emphasis: "in full.",
          body: [b.menu.intro],
          image: b.images[1]?.src ?? b.primaryImage,
          imageAlt: b.images[1]?.alt ?? b.primaryImageAlt,
          primaryLabel: b.contact.reservationLabel,
          primaryHref: b.contact.reservationUrl,
        }),
        section("menu-list", "menu", {
          eyebrow: "Kitchen & bar",
          title: "What we are serving.",
          note: "Prices include locally applicable tax unless stated otherwise.",
        }),
        section("menu-cta", "cta", {
          title: "Hungry yet?",
          emphasis: b.name,
          body: ["The quickest route to a table is the booking link below."],
          primaryLabel: b.contact.reservationLabel,
          primaryHref: b.contact.reservationUrl,
        }),
      ],
    },
    {
      id: "about",
      title: "About",
      slug: "about",
      seoTitle: `About ${b.name} — ${b.address.neighbourhood}, ${b.address.city}`,
      seoDescription: `${b.name} is ${location.concept.toLowerCase()} ${b.shortDescription}`.slice(0, 175),
      showInNav: true,
      sections: [
        section("about-hero", "hero", {
          eyebrow: "About",
          title: b.name,
          emphasis: "in its own words.",
          body: [b.tagline],
          image: b.images[4]?.src ?? b.primaryImage,
          imageAlt: b.images[4]?.alt ?? b.primaryImageAlt,
          layout: "centered",
        }),
        section("about-story", "text", {
          eyebrow: "The story",
          title: location.atmosphere,
          body: b.description,
          image: aboutImage.src,
          imageAlt: aboutImage.alt,
          layout: "image-left",
        }),
        section("about-gallery", "gallery", {
          eyebrow: "In pictures",
          title: "The room, the plates, the light.",
          items: b.images.slice(0, 5),
        }),
        section("about-cta", "cta", {
          title: "Come see it",
          emphasis: "for yourself.",
          body: [b.address.street + ", " + b.address.neighbourhood],
          primaryLabel: b.contact.reservationLabel,
          primaryHref: b.contact.reservationUrl,
          secondaryLabel: "Directions",
          secondaryHref: b.contact.googleMapsUrl,
        }),
      ],
    },
    {
      id: "visit",
      title: "Visit",
      slug: "visit",
      seoTitle: `Visit ${b.name} — address, hours and directions`,
      seoDescription: `${b.name}, ${b.address.street}, ${b.address.neighbourhood}, ${b.address.city}. Opening hours, directions, phone and booking details.`.slice(
        0,
        175,
      ),
      showInNav: true,
      sections: [
        section("visit-hero", "hero", {
          eyebrow: "Visit",
          title: "Find us",
          emphasis: `in ${b.address.neighbourhood}.`,
          body: [b.shortDescription],
          image: b.images[2]?.src ?? b.primaryImage,
          imageAlt: b.images[2]?.alt ?? b.primaryImageAlt,
          primaryLabel: "Get directions",
          primaryHref: b.contact.googleMapsUrl,
        }),
        section("visit-location", "location", {
          eyebrow: "Address",
          title: `${b.address.street}, ${b.address.neighbourhood}.`,
          body: [b.address.city + ", " + b.address.region + " " + b.address.postalCode],
        }),
        section("visit-hours", "hours", {
          eyebrow: "Hours",
          title: "When the door is open.",
          body: [b.hours.note],
        }),
        section("visit-contact", "contact", {
          eyebrow: "Contact",
          title: "Talk to a person.",
          body: ["For tables of six or more, events and press, contact the team directly."],
        }),
        section("visit-faq", "faq", {
          eyebrow: "Good to know",
          title: "Before you arrive.",
        }),
      ],
    },
  ];
}

const sites = siteMeta.map((meta, index) => {
  const location = locations.find((entry) => entry.slug === meta.locationSlug);
  if (!location) throw new Error(`Missing location for ${meta.locationSlug}`);
  const b = business(location);
  return {
    id: `site_${meta.locationSlug.replaceAll("-", "_")}`,
    slug: meta.slug,
    clientName: location.legal_name,
    status: "published",
    themeId: meta.themeId,
    domains: [meta.domain],
    business: b,
    pages: buildPages(location, meta),
    seo: {
      title: meta.homeTitle,
      description: meta.homeDescription,
      ogImage: location.seo.og_image,
    },
    notes:
      index === 0
        ? "Demo multi-tenant site. Replace the domain, photography and copy before launch."
        : "Demo multi-tenant site generated from the sample location database.",
    createdAt: stamp,
    updatedAt: stamp,
    publishedAt: stamp,
  };
});

async function backup(file) {
  try {
    const dir = path.join(dataDir, ".backups");
    await fs.mkdir(dir, { recursive: true });
    const name = path.basename(file, ".json");
    await fs.copyFile(
      file,
      path.join(dir, `${name}-${stamp.replace(/[:.]/g, "-")}.json`),
    );
  } catch {}
}

for (const [name, data] of [
  ["themes.json", { updated_at: stamp, themes }],
  ["sites.json", { updated_at: stamp, sites }],
]) {
  const file = path.join(dataDir, name);
  if (!force) {
    try {
      await fs.access(file);
      console.log(`skip ${name} (exists; use --force to overwrite)`);
      continue;
    } catch {}
  }
  await backup(file);
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  console.log(`wrote ${name}`);
}
