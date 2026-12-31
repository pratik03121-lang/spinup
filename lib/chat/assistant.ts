import { formatOpeningDay, getOpenStatus } from "../hours";
import { chatTopics } from "./config";
import type { Site } from "../sites/types";

export type Topic = typeof chatTopics[number];
export type Answer = { text: string; title?:string; status?:"open"|"closed"|"temporary"; today?:string; faqs?:{question:string;answer:string}[]; schedule?: { day:string; hours:string }[]; menu?: { title:string; items:{name:string;price?:string}[] }[]; links?: { label:string; href:string }[] };
export const topicLabels:Record<Topic,string> = {
  hours:"Opening hours",location:"Directions",contact:"Contact",services:"Menu & services",
  booking:"Booking",faq:"FAQs",about:"About the business",
};

const keywords:Record<Topic,RegExp> = {
  hours:/\b(hours?|open(?:ing)?|clos(?:e[ds]?|ing)|schedule)\b/g,
  location:/\b(where|find|directions?|maps?|address|locat(?:ion|ed)|parking)\b/g,
  contact:/\b(contact|call|telephone|phone|e-?mail|talk|human|person|staff|support)\b/g,
  services:/\b(services?|menu|products?|catalog(?:ue)?|prices?|cost|collections?)\b/g,
  booking:/\b(book(?:ing)?|reserv(?:e|ation)|appointments?|table)\b/g,
  faq:/\b(faqs?|questions?)\b/g,
  about:/\b(about|history|business|company|who are you)\b/g,
};

export function matchQuestion(input:string, topics:Topic[]): Topic | "private" | null {
  if(/[^\s@]+@[^\s@]+\.[^\s@]+|(?:\+?\d[\d ().-]{6,}\d)|\b(?:my name is|my address is|i live at)\b/i.test(input)) return "private";
  const text=input.toLowerCase().normalize("NFKC").replace(/[^\w\s-]/g," ").replace(/\s+/g," ").trim();
  const ranked=topics.map(topic=>({topic,score:[...text.matchAll(keywords[topic])].length})).sort((a,b)=>b.score-a.score);
  if(!ranked[0]?.score || ranked[0].score===ranked[1]?.score) return null;
  return ranked[0].topic;
}

function link(value:string,label:string,base:string):{href:string;label:string}[] {
  if(/^\/(?![\\/])[^\\\s]*$/.test(value) || /^#[a-zA-Z][\w-]*$/.test(value)) return [{href:value.startsWith("#")?value:base+value,label}];
  try {
    const url=new URL(value);
    return url.protocol==="https:" && !url.username && !url.password ? [{href:url.href,label}] : [];
  } catch {return [];}
}

export function websiteAnswers(site:Site,base:string,now=new Date()):Partial<Record<Topic,Answer>> {
  if(site.status!=="published"||!site.chat?.enabled||!site.chat.botEnabled) return {};
  const {business:b,chat}=site;
  const where=[b.address.street,b.address.neighbourhood,b.address.city,b.address.region,b.address.postalCode,b.address.country].filter(Boolean);
  const contact=[b.contact.phoneDisplay||b.contact.phone,b.contact.email].filter(Boolean);
  const contactLinks=[
    ...( /^\+?[\d ()-]{5,30}$/.test(b.contact.phone) ? [{label:"Call",href:"tel:"+b.contact.phone.replace(/[^+\d]/g,"")}] : []),
    ...(/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(b.contact.email)?[{label:"Email",href:"mailto:"+b.contact.email}]:[]),
  ];
  const hours=getOpenStatus(b,now);
  const bookingLinks=chat.bookingEnabled&&chat.bookingMode==="external_link"?link(b.contact.reservationUrl,b.contact.reservationLabel||"Open booking",base):[];
  const missing="That information isn’t available on this website.";
  const menu=b.menu.sections.filter(section=>section.items.length).slice(0,8).map(section=>({
    title:section.title,items:section.items.slice(0,12).map(({name,price})=>({name,price})),
  }));
  const catalog=site.pages.find(page=>page.slug==="menu"||page.slug==="services")?.slug;
  const menuLinks=link(b.catalogUrl||(catalog?"/"+catalog:""),"View full menu or services",base);
  const answers:Record<Topic,Answer>={
    hours:{title:hours.label,status:hours.state,text:hours.detail,today:hours.todayHours!=="Closed today"?hours.todayHours:undefined,schedule:b.hours.days.map(day=>({day:day.day,hours:formatOpeningDay(day)}))},
    location:{title:"Find us",text:where.join(", ")||missing,links:[...link(b.contact.googleMapsUrl,"Google Maps",base),...link(b.contact.appleMapsUrl,"Apple Maps",base)]},
    contact:{title:"Contact",text:contact.join("\n")||missing,links:contactLinks},
    services:{title:"Menu & services",text:menu.length?"Here’s what’s listed on the website. Choose a category to see its items.":b.menu.intro||missing,menu,links:menuLinks},
    booking:{title:"Reservations",text:bookingLinks.length?"Use the website’s booking link to check availability.":"Online booking is unavailable here. Contact the business to ask about availability.",links:bookingLinks.length?bookingLinks:contactLinks},
    faq:{title:"Frequently asked questions",text:b.faqs.length?"":missing,faqs:b.faqs.slice(0,10)},
    about:{text:b.shortDescription||missing},
  };
  return Object.fromEntries(chatTopics.filter(topic=>chat.allowedTopics.includes(topic)).map(topic=>[topic,answers[topic]]));
}
