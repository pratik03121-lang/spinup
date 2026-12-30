import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";

export const brandSchema = z.object({
  id: z.string().min(1),
  organizationId: z.string().min(1).optional(),
  name: z.string().min(1).max(120),
  slug: z.string().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  defaultThemeId: z.string().optional(),
  defaultPlan: z.enum(["starter","growth","pro","custom"]).optional(),
  defaultTechnology: z.enum(["nextjs","wordpress-acf"]).optional(),
  finderEnabled: z.boolean().default(true),
  notes: z.string().max(2000).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Brand = z.infer<typeof brandSchema>;
type Db = { updated_at: string; brands: Brand[] };
const FILE = path.join(process.cwd(), "data", "brands.json");
let queue: Promise<unknown> = Promise.resolve();
const exclusive = <T>(work: () => Promise<T>): Promise<T> => { const run = queue.then(work, work); queue = run.then(()=>undefined,()=>undefined); return run; };
async function readDb(): Promise<Db> {
  try { return JSON.parse(await fs.readFile(FILE, "utf8")) as Db; }
  catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return { updated_at: new Date().toISOString(), brands: [] }; throw e; }
}
async function writeDb(db: Db) { const tmp = `${FILE}.${randomUUID()}.tmp`; await fs.mkdir(path.dirname(FILE), { recursive: true }); await fs.writeFile(tmp, JSON.stringify(db, null, 2) + "\n", "utf8"); await fs.rename(tmp, FILE); }

export async function listBrands() { return (await readDb()).brands; }
export async function getBrand(id: string) { return (await readDb()).brands.find((b) => b.id === id); }
export async function upsertBrand(input: Partial<Brand> & Pick<Brand, "name"|"slug">) {
  return exclusive(async () => {
    const db = await readDb();
    const now = new Date().toISOString();
    const existing = input.id ? db.brands.find((b) => b.id === input.id) : undefined;
    const brand = brandSchema.parse({ ...existing, ...input, id: existing?.id ?? input.id ?? `brand_${randomUUID().slice(0,8)}`, createdAt: existing?.createdAt ?? now, updatedAt: now, finderEnabled: input.finderEnabled ?? existing?.finderEnabled ?? true });
    const idx = db.brands.findIndex((b) => b.id === brand.id);
    if (idx === -1) db.brands.push(brand); else db.brands[idx] = brand;
    db.updated_at = now; await writeDb(db); return brand;
  });
}
export async function deleteBrand(id: string) {
  return exclusive(async () => { const db = await readDb(); db.brands = db.brands.filter((b) => b.id !== id); db.updated_at = new Date().toISOString(); await writeDb(db); });
}
