"use server";

import { revalidatePath } from "next/cache";
import { requireEmployee } from "@/lib/employee/auth";
import { getEmployeeAccount } from "@/lib/employee/store";
import { assertEmployeePermission } from "@/lib/employee/permissions";
import { clientsForSite } from "@/lib/client/store";
import { isLeadStatus } from "@/lib/sites/forms";
import { updateLead } from "@/lib/sites/store";
import { recordAudit } from "@/lib/sites/audit-log";

function field(data: FormData, name: string): string {
  return String(data.get(name) ?? "").trim();
}

/** Employees may act only on leads for sites assigned to their own clients. */
export async function updateEmployeeLeadAction(data: FormData) {
  const session = await requireEmployee();
  const account = await getEmployeeAccount(session.id);
  if (!account) throw new Error("Employee account not found. Sign in again.");
  assertEmployeePermission(account, "canViewInbox");
  const siteId = field(data, "siteId");
  const entry = field(data, "entry");
  const ownsSite = (await clientsForSite(siteId)).some((account) => account.employeeId === session.id);
  if (!ownsSite) throw new Error("That website is not assigned to you.");
  const status = field(data, "status");
  if (!isLeadStatus(status)) throw new Error("Invalid lead status.");
  const assignee = field(data, "assigneeEmployeeId");
  if (assignee && assignee !== session.id) throw new Error("You can only assign inquiries to yourself.");
  const note = field(data, "note");
  await updateLead(
    siteId, entry,
    { status, assigneeEmployeeId: data.has("assigneeEmployeeId") ? assignee || null : undefined },
    note ? { by: session.email, actor: "employee", text: note } : undefined,
  );
  await recordAudit({ actorType: "employee", actorId: session.id, action: "lead.updated", entityType: "site", entityId: siteId, summary: `Lead ${entry} set to ${status}${note ? " with note" : ""}` });
  revalidatePath("/employee/inbox");
}
