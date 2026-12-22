import { jsPDF } from "jspdf";
import type { Audit } from "./report";

export function auditPdf(a: Audit) {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const ink = "#161940", muted = "#546284", purple = "#5146e5", teal = "#098578";
  const colors = { Error: "#bf2446", Warning: "#a45400", Notice: purple };
  const levels = ["Error","Warning","Notice"] as const;
  const text = (value: string, x: number, y: number, size = 10, color = ink, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(color).text(value,x,y);
  };
  const box = (x:number,y:number,w:number,h:number,c:string) => {
    if (w > 0) doc.setFillColor(c).rect(x,y,w,h,"F");
  };
  const wrap = (s:string, width:number, size:number): string[] =>
    doc.setFont("helvetica","normal").setFontSize(size).splitTextToSize(s,width);
  function header(name: string) {
    box(0,0,595,82,ink);
    text("SPINUP    /    SITE INTELLIGENCE",38,27,9,"#bbbaff",true);
    text(name,38,59,23,"#ffffff",true);
    text(a.date.slice(0,16).replace("T"," ")+" UTC",445,28,9,"#ffffff");
    box(38,798,519,1,"#dbe1ed");
    text("SPINUP    /    SEO AUDIT",38,818,9,muted,true);
    text("PAGE  "+doc.getNumberOfPages(),498,818,9,muted);
  }
  header("Website SEO audit");
  const domain = new URL(a.start).hostname;
  text("AUDITED WEBSITE",38,117,10,purple,true);
  text(domain.length > 45 ? domain.slice(0,44)+"..." : domain,38,148,20,ink,true);
  const address = wrap(a.start,510,10);
  address.slice(0,4).forEach((line,i) => text(line+(i === 3 && address.length > 4 ? "..." : ""),38,174+i*13,10,muted));
  box(38,244,519,128,"#f0f2fc");
  text("SITE HEALTH",56,270,10,purple,true);
  text(a.score+" / 100",56,314,32,ink,true);
  box(56,334,205,10,"#d6dcef"); box(56,334,205*a.score/100,10,purple);
  text("AVAILABLE IMPROVEMENT",308,270,10,teal,true);
  text("+"+a.gain+" points",308,314,29,ink,true);
  text("If all flagged checks pass",308,343,11,muted);
  text(a.images+" images     /     "+a.html+(a.html === 1 ? " HTML page" : " HTML pages")+"     /     "+a.checks+" checks     /     "+a.issues.length+" issues",38,403,13,ink,true);
  let x = 38;
  levels.forEach((level,i) => {
    const count = a.issues.filter(v => v.level === level).length;
    const w = 519 * count / (a.issues.length || 1);
    box(x,425,w,10,colors[level]); x += w;
    text(count+" "+level+"s",38+i*175,459,12,colors[level],true);
  });
  text("Health by category",38,508,16,ink,true);
  a.categories.forEach((c,i) => {
    const y = 542+i*30;
    text(c.name,38,y,11);
    box(183,y-9,315,9,"#e4e8f5"); box(183,y-9,315*c.score/100,9,teal);
    text(c.score+"%",517,y,10,ink,true);
  });
  text("SCOPE AND SCORING",38,709,10,purple,true);
  text("Weighted pass rate across sampled responses. Error = 5, warning = 2, notice = 1.",38,731,10,muted);
  text("Available points measure audit headroom only. Traffic and rankings are not predicted.",38,748,10,muted);
  text("Public HTML and sitemaps. Queued URLs left untested: "+a.unscanned+".",38,765,10,muted);

  let yEnd = 0;
  for (const coverage of [false,true]) {
    const title = coverage ? "Scan coverage" : "Issue register";
    let y = 0;
    function next() { doc.addPage(); header(title); y = 113; }
    if (coverage && yEnd + 100 < 780 && a.pages.length <= 3) {
      y = yEnd + 30;
      text(title,38,y,16,ink,true);
      y += 32;
    } else next();
    const rows = coverage
      ? a.pages.map(p => ({ tag:"URL", color:teal, label:(p.sitemap ? "Sitemap   /   " : "")+p.status.replace("→","->"), url:p.url }))
      : a.issues.map(i => ({ tag:i.level, color:colors[i.level], label:i.category+"   /   "+i.label, url:i.url }));
    if (!rows.length) text("No issues found in the sampled checks.",38,y,12);
    for (const row of rows) {
      const lines = wrap(row.label,420,10), urls = wrap(row.url,420,9);
      if (y + lines.length*13 + urls.length*12 > 782) next();
      text(row.tag.toUpperCase(),38,y,9,row.color,true);
      for (const line of lines) { text(line,122,y); y += 13; }
      for (const line of urls) { text(line,122,y,9,muted); y += 12; }
      box(38,y+2,519,0.6,"#dbe1ed"); y += 21;
    }
    yEnd = y;
  }
  for (const [index,page] of a.details.entries()) {
    let y = 0;
    function sheet() {
      doc.addPage();
      header("Page details   /   "+(index+1)+" of "+a.html);
      y = 112;
    }
    function item(label:string, value:string) {
      // Use browser font fallback for scripts outside the built-in PDF font.
      const unicode = typeof document !== "undefined" && /[^\x00-\xff\u2010-\u2026]/.test(value);
      const canvas = unicode ? document.createElement("canvas") : null;
      if (canvas) { canvas.width=1080; canvas.height=50; }
      const ctx = canvas?.getContext("2d");
      const lines:string[] = [];
      if (ctx) {
        ctx.font="28px sans-serif";
        let line = "";
        for (const c of value) {
          if (ctx.measureText(line+c).width>1060 || c==="\n") {lines.push(line); line="";}
          if (c!=="\n") line+=c;
        }
        lines.push(line);
      } else lines.push(...wrap(value,357,9.5));
      if (y+Math.min(35,lines.length)*14 > 776) sheet();
      text(label.slice(0,27),38,y,9,muted,true);
      for (const line of lines) {
        if (y>772) sheet();
        if (ctx && canvas) {
          ctx.clearRect(0,0,1080,50); ctx.fillStyle=ink; ctx.fillText(line,0,33);
          doc.addImage(canvas.toDataURL("image/png"),"PNG",193,y-11,360,16);
        } else text(line,193,y,9.5,value==="Missing" ? colors.Warning : ink);
        y+=14;
      }
      box(38,y,519,0.5,"#e3e7f1"); y+=11;
    }
    function band(title:string) {
      if (y>710) sheet();
      box(38,y-12,519,23,"#eef1ff"); text(title,46,y+3,10,purple,true); y+=29;
    }
    sheet();
    item("Page URL",page.url);
    const findings = a.issues.filter(i=>i.url===page.url);
    for (const issue of findings) item(issue.level,issue.label);
    band("Metadata and headings   /   "+findings.length+" issues");
    for (const [key,value] of page.fields) item(key,value);
    if (!page.images.length) band("No image elements");
    page.images.forEach((img,i)=>{
      band("Image "+(i+1)+" of "+page.images.length);
      item("Source URL",img.src);
      item("Alt text",img.alt || "Empty");
      item("Image title",img.title || "Empty");
    });
  }
  return doc;
}
