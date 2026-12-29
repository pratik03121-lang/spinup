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
  } else {
    assert(get("style.css").includes("Theme Name:"));
    assert(get("functions.php").includes("update_field"));
    assert.equal(!!get("products.csv"),plan==="pro");
  }
  await writeFile(join(dir,plan+"-"+technology+".zip"),Buffer.concat([...zip(archive)]));
  site.pages[0].sections[0].title="Changed after approval";
  await assert.rejects(generate(site,theme,"source"));
  console.log(plan,technology,"OK");
}
