// Run only on an isolated PostgreSQL database with tsx and server-only installed.
// NODE_OPTIONS=--conditions=react-server tsx scripts/test-client-postgres.mjs
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClientAccount, getClientAccount, updateClientAccount, deleteClientAccount,
  readClientAccounts, findClientAccountByEmail } from "../lib/client/store.ts";

assert.ok(process.env.DATABASE_URL?.startsWith("postgres://postgres:") && new URL(process.env.DATABASE_URL).hostname === "127.0.0.1");
const id = "client_" + randomUUID();
const email = randomUUID() + "@example.com";
const now = new Date().toISOString();
const entry = { id, email, siteId: "sample", passwordHash: "scrypt$1$"+"a".repeat(32)+"$"+"b".repeat(128),
  sessionVersion: randomUUID(), isActive: false, credentialsSentAt: null, createdAt: now, updatedAt: now };
await createClientAccount(entry);
try {
  assert.equal((await getClientAccount(id)).email, email);
  assert.equal((await findClientAccountByEmail(email.toUpperCase())).id, id);
  await assert.rejects(createClientAccount({...entry,id:"client_"+randomUUID(),email:email.toUpperCase()}),/already uses/);
  await Promise.all([updateClientAccount(id, a=>({...a,isActive:true})),updateClientAccount(id,a=>({...a,siteId:"changed"}))]);
  const saved = (await readClientAccounts()).find(a=>a.id===id);
  assert.ok(saved.isActive);
  assert.equal(saved.siteId,"changed");
  await assert.rejects(updateClientAccount(id,()=>{throw Error("rollback");}),/rollback/);
  assert.deepEqual(await getClientAccount(id),saved);
} finally { await deleteClientAccount(id); }
assert.equal(await getClientAccount(id),undefined);
console.log("PostgreSQL client lifecycle checks passed");
