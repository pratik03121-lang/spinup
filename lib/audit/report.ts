export type Severity = "Error" | "Warning" | "Notice";
export const weights = { Error: 5, Warning: 2, Notice: 1 };
export type Issue = { url: string; category: string; level: Severity; label: string };
export type Task = { url: string; sitemap?: boolean };
export type Detail = {
  url: string; title: string; description: string;
  fields: [string, string][];
  images: { src: string; alt: string; title: string }[];
};
export type Batch = {
  origin: string; start: string; delay: number;
  issues: Issue[]; links: Task[]; details: Detail[];
  pages: {url:string; status:string; sitemap:boolean}[];
  groups: [string, { checks:number; possible:number; lost:number }][];
};
export type Audit = ReturnType<typeof summarize>;

function percent(lost:number, possible:number) {
  return lost ? Math.min(99.9, Math.round(1000 * (1 - lost / possible)) / 10) : 100;
}

export function summarize(batches: Batch[], unscanned: number) {
  const groups = new Map<string, {checks:number; possible:number; lost:number}>();
  const issues = batches.flatMap(b => b.issues);
  const details = batches.flatMap(b => b.details);
  const pages = batches.flatMap(b => b.pages);
  for (const b of batches) for (const [name,g] of b.groups) {
    const sum = groups.get(name) ?? {checks:0, possible:0, lost:0};
    sum.checks += g.checks; sum.possible += g.possible; sum.lost += g.lost;
    groups.set(name,sum);
  }
  const metadata = groups.get("Metadata");
  if (metadata && details.length > 1) for (const key of ["title","description"] as const) {
    const values = new Map<string,string[]>();
    for (const d of details) {
      const value = d[key].trim().toLowerCase().replace(/\s+/g," ");
      if (!value) continue;
      if (!values.has(value)) values.set(value, []);
      values.get(value)!.push(d.url);
    }
    for (const urls of values.values()) for (const url of urls) {
      metadata.checks++;
      metadata.possible += weights.Warning;
      if (urls.length > 1) {
        metadata.lost += weights.Warning;
        issues.push({url,category:"Metadata",level:"Warning",label:
          "Duplicate " + (key === "title" ? key : "meta description") + " across " + urls.length + " pages"});
      }
    }
  }
  let checks = 0, possible = 0, lost = 0;
  const categories = Array.from(groups, ([name,g]) => {
    checks += g.checks; possible += g.possible; lost += g.lost;
    return {name, score:percent(g.lost,g.possible)};
  });
  issues.sort((a,b) => weights[b.level]-weights[a.level] || a.label.localeCompare(b.label));
  const score = percent(lost,possible);
  return {start:batches[0].start, date:new Date().toISOString(), details, html:details.length,
    issues, pages, unscanned, score, gain:Math.round((100-score)*10)/10, checks, categories,
    images:details.reduce((sum,d)=>sum+d.images.length,0)};
}

// Each request has a bounded lifetime. Keep the frontier in the signed-in browser.
export async function crawl(input:string, fetchBatch:(tasks:Task[],first:boolean)=>Promise<Batch>,
  progress:(done:number,total:number)=>void = ()=>{}, stopped:()=>boolean = ()=>false) {
  const batches: Batch[] = [];
  const queue: Task[] = [{url:input}];
  const seen = new Set<string>();
  let cursor = 0, delay = 0;
  while (cursor < queue.length && (!cursor || !stopped())) {
    if (delay) {
      await new Promise(resolve=>setTimeout(resolve,delay*1000));
      if (stopped()) break;
    }
    const tasks = queue.slice(cursor,cursor + (!cursor || delay || queue[cursor].sitemap ? 1 : 5));
    const result = await fetchBatch(tasks,!cursor);
    cursor += result.pages.length;
    if (!result.pages.length) throw new Error("No crawl progress.");
    delay = result.delay;
    seen.add(result.start);
    for (const d of result.details) seen.add(d.url);
    for (const task of result.links) {
      if (seen.has(task.url)) continue;
      seen.add(task.url);
      queue.push(task);
    }
    batches.push({...result,links:[]});
    progress(cursor,queue.length);
    if (cursor >= 500 && cursor < queue.length && typeof window !== "undefined" &&
        Math.floor((cursor-result.pages.length)/500) < Math.floor(cursor/500) &&
        !window.confirm(cursor+" URLs processed. Continue scanning the remaining "+(queue.length-cursor)+" URLs?")) break;
  }
  return summarize(batches,queue.length-cursor);
}
