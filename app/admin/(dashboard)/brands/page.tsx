import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { listBrands } from "@/lib/sites/brands";
import { readSites, readThemes } from "@/lib/sites/store";
import { bulkAssignBrandAction, deleteBrandAction, saveBrandAction } from "@/app/admin/brand-actions";

export const dynamic = "force-dynamic";

export default async function BrandsPage() {
  await requireAdmin();
  const [brands, sites, themes] = await Promise.all([listBrands(), readSites(), readThemes()]);
  return (
    <div className="admin-page">
      <header className="admin-page__head"><div><p className="admin-eyebrow">Phase C</p><h1 className="admin-title">Brands & locations</h1><p className="admin-subtitle">Manage brands, assign location sites, and use a shared brand structure across many locations.</p></div><Link href="/admin/sites" className="admin-button">Sites</Link></header>

      <section className="admin-panel">
        <h2>Create / update brand</h2>
        <form action={saveBrandAction} className="admin-form-grid">
          <label className="admin-field"><span>Brand name</span><input name="name" required /></label>
          <label className="admin-field"><span>Slug</span><input name="slug" required placeholder="my-brand" /></label>
          <label className="admin-field"><span>Default theme</span><select name="defaultThemeId"><option value="">None</option>{themes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <label className="admin-field"><span>Default plan</span><select name="defaultPlan"><option value="">None</option><option value="starter">Starter</option><option value="growth">Growth</option><option value="pro">Pro</option><option value="custom">Custom</option></select></label>
          <label className="admin-field"><span>Default technology</span><select name="defaultTechnology"><option value="">None</option><option value="nextjs">Next.js</option><option value="wordpress-acf">WordPress + ACF</option></select></label>
          <label className="admin-field"><span>Finder enabled</span><input type="checkbox" name="finderEnabled" defaultChecked /></label>
          <label className="admin-field" style={{gridColumn:"1/-1"}}><span>Notes</span><textarea name="notes" rows={2} /></label>
          <div className="admin-actions"><button className="admin-button admin-button--primary" type="submit">Save brand</button></div>
        </form>
      </section>

      <section className="admin-panel">
        <h2>Existing brands</h2>
        <table className="admin-table"><thead><tr><th>Name</th><th>Slug</th><th>Defaults</th><th>Finder</th><th></th></tr></thead>
          <tbody>{brands.length ? brands.map((b) => <tr key={b.id}><td><strong>{b.name}</strong><div className="admin-table__sub">{b.id}</div></td><td>{b.slug}</td><td>{[b.defaultPlan,b.defaultTechnology,b.defaultThemeId].filter(Boolean).join(" ? ") || "?"}</td><td>{b.finderEnabled ? "On" : "Off"}</td><td><form action={deleteBrandAction}><input type="hidden" name="id" value={b.id} /><button className="admin-button admin-button--danger" type="submit">Delete</button></form></td></tr>) : <tr><td colSpan={5}>No brands yet.</td></tr>}</tbody></table>
      </section>

      <section className="admin-panel">
        <h2>Bulk assign sites to a brand (location sites)</h2>
        <form action={bulkAssignBrandAction}>
          <label className="admin-field"><span>Brand</span><select name="brandId"><option value="">Unassigned</option>{brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
          <div style={{display:"grid",gap:8,margin:"12px 0",maxHeight:320,overflow:"auto"}}>
            {sites.map((s) => <label key={s.id} style={{display:"flex",gap:8,alignItems:"center"}}><input type="checkbox" name="siteIds" value={s.id} /> <span>{s.business.name}</span> <span className="admin-table__sub">({s.status}{s.brandId ? `, brand: ${s.brandId}` : ""})</span></label>)}
          </div>
          <button className="admin-button admin-button--primary" type="submit">Apply brand to selected sites</button>
        </form>
      </section>
    </div>
  );
}
