import { industryFor, type Industry } from "./industry";
import type { Site, SectionType } from "./types";

type Layout = { label:string; action:string; order:SectionType[] };
export const layouts:Record<Industry,Layout> = {
  restaurant:{label:"Dining & reservations",action:"Ask about a table",order:["menu","gallery","hours","reviews","text","location","faq","contact"]},
  services:{label:"Services & consultations",action:"Request a quote",order:["text","menu","reviews","faq","gallery","contact","hours","location"]},
  cafe:{label:"Café & bakery",action:"Contact the café",order:["hours","gallery","menu","text","location","reviews","faq","contact"]},
  shops:{label:"Boutique lookbook",action:"Check availability",order:["gallery","menu","reviews","text","faq","location","hours","contact"]},
  retail:{label:"Product catalog",action:"Ask about pickup",order:["menu","faq","gallery","reviews","location","hours","text","contact"]},
  bar:{label:"Drinks & nightlife",action:"Ask about bookings",order:["gallery","hours","menu","location","text","faq","reviews","contact"]},
};

export function orderHome(site:Site,key:Industry) {
  const order:SectionType[]=["hero",...layouts[key].order,"cta"];
  site.pages.find(p=>p.slug==="home")?.sections.sort((a,b)=>order.indexOf(a.type)-order.indexOf(b.type));
}

// Only called for fresh drafts and synthetic previews. Existing copy is never regenerated.
export function prepareIndustrySite(site:Site,preview=false) {
  const b=site.business;
  const {key,catalog}=industryFor(b.schemaType);
  const {action}=layouts[key];
  const city=[b.address.neighbourhood,b.address.city].filter(s=>s && !["City","Neighbourhood"].includes(s)).join(", ");
  const where=city?" in "+city:"";
  const browse="Explore "+catalog.toLowerCase();
  orderHome(site,key);
  site.cta={...site.cta,title:action,primaryLabel:action,primaryHref:"@contact",secondaryLabel:browse,secondaryHref:"@catalog"};
  b.contact.reservationLabel=action;
  for(const page of site.pages){
    const home=page.slug==="home";
    const topic=home?b.category:page.title;
    const question=home?"What does "+b.name+" offer"+where+"?":page.slug==="visit"?"Where is "+b.name+" located?":
      "How can I find out about "+topic.toLowerCase()+" at "+b.name+"?";
    const answer=home?b.shortDescription:page.slug==="visit"?[b.address.street,city,b.address.region,b.address.postalCode].filter(Boolean).join(", "):
      "Contact "+b.name+where+" at "+b.contact.email+" for information about "+topic.toLowerCase()+".";
    page.seo={focus:(topic+where).slice(0,120),answerHeading:question.slice(0,160),answer:answer.slice(0,700),
      showAnswer:preview,socialTitle:page.seoTitle,socialDescription:page.seoDescription,
      pageType:page.slug==="about"?"AboutPage":["visit","contact"].includes(page.slug)?"ContactPage":
        page.sections.some(s=>s.type==="menu")?"CollectionPage":"WebPage"};
    if (!home) continue;
    const hero=page.sections.find(s=>s.type==="hero");
    if(hero) {
      const catalogFirst=["retail","shops","restaurant","bar"].includes(key);
      hero.primaryHref=catalogFirst?"@catalog":"@contact";
      hero.primaryLabel=catalogFirst?browse:action;
      hero.secondaryHref=catalogFirst?"@contact":"@directions";
      hero.secondaryLabel=catalogFirst?action:"Get directions";
    }
    // Use the editable global CTA instead of a second independent home-page band.
    page.sections=page.sections.filter(s=>s.id!=="home-cta");
  }
}
