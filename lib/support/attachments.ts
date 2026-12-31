import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { SupportAttachment } from "./types";

const MAX_SIZE = 8 * 1024 * 1024;
const MAX_FILES = 5;

const EXTENSIONS: Record<string, string> = {
  "image/webp": "webp",
  "image/avif": "avif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "application/pdf": "pdf",
};

function safeName(name: string): string {
  const base = name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return base.slice(0, 80) || "attachment";
}

export async function saveSupportAttachments(formData: FormData, field = "attachments"): Promise<SupportAttachment[]> {
  const values = formData.getAll(field).filter((value): value is File => value instanceof File && value.size > 0);
  if (values.length === 0) return [];
  if (values.length > MAX_FILES) throw new Error(`You can upload up to ${MAX_FILES} attachments.`);

  const directory = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(directory, { recursive: true });
  const saved: SupportAttachment[] = [];

  for (const file of values) {
    if (file.size > MAX_SIZE) throw new Error(`"${file.name || "Attachment"}" is too large. Max size is 8 MB.`);
    const ext = EXTENSIONS[file.type];
    if (!ext) throw new Error(`"${file.name || "Attachment"}" is not supported. Use an image (PNG/JPG/WebP/GIF/SVG) or PDF.`);
    const id = randomUUID();
    const filename = `support-${id}.${ext}`;
    await fs.writeFile(path.join(directory, filename), Buffer.from(await file.arrayBuffer()));
    saved.push({
      id,
      name: safeName(file.name || `attachment.${ext}`),
      url: `/uploads/${filename}`,
      contentType: file.type,
      size: file.size,
    });
  }

  return saved;
}
