import assert from "node:assert/strict";
import {readFile,writeFile,mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {siteSchema,themeSchema} from "../lib/sites/schema.ts";
import {compatible,technologyFor} from "../lib/sites/plans.ts";
import {generate} from "../lib/export/service.ts";
import {checks} from "../lib/sites/deployment.ts";
import {revision,blockers} from "../lib/export/content.ts";
import {zip} from "../lib/export/zip.ts";

const dir=await mkdtemp(join(tmpdir(),"spinup-exports-"));
console.log(dir);
const sample=JSON.parse(await readFile("data/sites.json","utf8")).sites[0];
const designs=JSON.parse(await readFile("data/themes.json","utf8")).themes;
const original=designs.find(t=>t.id===sample.themeId);
assert.throws(()=>[...zip({"../x":"bad"})]);
assert.equal(technologyFor("growth",null),undefined);
assert.equal(technologyFor("pro","other"),undefined);
assert.equal(compatible("growth",{tier:"2.0"},"wordpress-acf"),false);
assert.equal(compatible("growth",{tier:"2.0",active:false},"nextjs"),false);
assert.equal(compatible("starter",{}),true);
assert.equal(compatible("growth",{tier:"2.0"}),false);
assert.equal(compatible("pro",{tier:"2.0",technology:"nextjs"},"nextjs"),false);
assert.equal(compatible("pro",{tier:"3.0",technology:"wordpress-acf"},"nextjs"),false);
assert.equal(compatible("invalid",{}),false);
for (const [plan,tier,technology] of [["starter","1.0","nextjs"],["growth","2.0","nextjs"],["growth","2.0","wordpress-acf"],["pro","3.0","nextjs"],["pro","3.0","wordpress-acf"]]) {
  const theme=themeSchema.parse({...original,tier,technology});
  const site=siteSchema.parse({...sample,technology,plan,notes:"PRIVATE_TEST_NOTE",deployment:{
    checks,website:"",dashboard:"",provider:"",preview:"",notes:"PRIVATE_TEST_NOTE",completed:[],clientDownload:false
  }});
  site.pages[0].sections[0].title="Latest title";
  assert.equal(site.technology,technology);
  assert.equal(theme.technology,technology);
  assert.deepEqual(blockers(site,theme),[]);
  await assert.rejects(generate(site,theme,"source"));
  site.deployment.readyRevision=revision(site,theme);
  const {archive}=await generate(site,theme,"source");
  const get=name=>archive[site.slug+"/"+name];
  assert(!get("content.json").includes("PRIVATE_TEST_NOTE"));
  assert(get("content.json").includes("Latest title"));
  assert(get((technology==="nextjs"?"public":"assets")+site.business.primaryImage));
  if(technology==="nextjs"){
    assert(get("package.json"));
    assert.equal(!!get("app/online-shop/store.tsx"),plan==="pro");
    assert.equal(!!get("app/cms/page.tsx"),plan!=="starter");
    assert(get("components/site/hero-carousel.tsx").includes("5000"));
    assert(get("app/sites/tenant.css").includes("t-hero__controls"));
    if(plan!=="starter") assert(get("app/cms/fields.tsx").includes("Rotating banner photos"));
  } else {
    assert(get("style.css").includes("Theme Name:"));
    assert(get("functions.php").includes("update_field"));
    assert(get("functions.php").includes("portable_page_blocks($page)"));
    assert(get("functions.php").includes("'post_content'=>wp_slash(portable_page_blocks($page))"));
    assert(get("functions.php").includes("isset($_POST['portable_migrate'])"));
    assert(get("functions.php").includes("assets/hero-carousel.js"));
    assert(!get("functions.php").includes("field_portable_sections"));
    assert(get("page.php").includes("the_content()"));
    assert(get("page.php").includes("do_blocks($legacy)"));
    assert(get("style.css").includes("portable-hero-carousel"));
    assert(get("assets/hero-carousel.js").includes("5000"));
    const acf=JSON.parse(get("acf-json/group_portable_page.json"));
    assert.deepEqual(acf.fields.map(field=>field.name),["portable_title","portable_description","portable_noindex"]);
    assert.equal(!!get("products.csv"),plan==="pro");
    const wordPressContent=JSON.parse(get("content.json"));
    assert(wordPressContent.site.pages[0].sections.find(section=>section.type==="hero").items.length>=2);
  }
  if(plan!=="starter" && technology==="nextjs"){
    const cmsEditor=get("app/cms/fields.tsx");
    assert(cmsEditor.includes("Duplicate page"));
    assert(cmsEditor.includes("Move down"));
    assert(cmsEditor.includes("Add section"));
    assert(cmsEditor.includes("Section type"));
    assert(cmsEditor.includes("Rotating banner photos"));
  }
  await writeFile(join(dir,plan+"-"+technology+".zip"),Buffer.concat([...zip(archive)]));
  site.pages[0].sections[0].title="Changed after approval";
  await assert.rejects(generate(site,theme,"source"));
  console.log(plan,technology,"OK");
}
