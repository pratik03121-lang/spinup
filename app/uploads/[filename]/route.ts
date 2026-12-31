import { readFile } from "node:fs/promises";
import path from "node:path";

const TYPES: Record<string, string> = {
  webp: "image/webp",
  avif: "image/avif",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  svg: "image/svg+xml",
  pdf: "application/pdf",
};

// Serve media added after next start took its snapshot of public files.
export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  const match = /^[a-z0-9-]+\.(webp|avif|jpe?g|png|gif|svg|pdf)$/.exec(filename);
  if (!match) return new Response(null, { status: 404 });
  const ext = match[1].toLowerCase();
  const type = TYPES[ext];
  if (!type) return new Response(null, { status: 404 });
  try {
    const bytes = await readFile(path.join(process.cwd(), "public", "uploads", filename));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": type,
        "Content-Disposition": ext === "pdf" ? `inline; filename="${filename}"` : "inline",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Response(null, { status: 404 });
    throw error;
  }
}
