"use client";

import { useEffect, useRef } from "react";
import { bulkSitesAction } from "@/app/admin/actions";

/**
 * Bulk toolbar for the sites table. Row checkboxes (server-rendered, class
 * "bulk-site-checkbox") are picked up via event delegation so the row forms
 * stay independent — nested forms / button formAction overrides are unreliable.
 */
export function BulkSitesBar() {
  const idsRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sync = () => {
      const selected = [...document.querySelectorAll<HTMLInputElement>(".bulk-site-checkbox:checked")].map((el) => el.value);
      if (idsRef.current) idsRef.current.value = selected.join(",");
    };
    document.addEventListener("change", sync);
    sync();
    return () => document.removeEventListener("change", sync);
  }, []);

  return (
    <form action={bulkSitesAction} className="admin-actions" style={{ marginBottom: "0.75rem" }}>
      <input ref={idsRef} type="hidden" name="ids" value="" />
      <span>Bulk:</span>
      <button type="submit" name="op" value="archive" className="admin-button">Archive selected</button>
      <button type="submit" name="op" value="duplicate" className="admin-button">Duplicate selected</button>
    </form>
  );
}
