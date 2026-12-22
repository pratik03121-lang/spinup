import { readFile } from "node:fs/promises";
import path from "node:path";

// Serve media added after next start took its snapshot of public files.
export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  const match = /^[a-z0-9-]+\.(webp|avif|jpg|png|svg)$/.exec(filename);
  if (!match) return new Response(null, { status: 404 });
  const ext = match[1];
  try {
    const bytes = await readFile(path.join(process.cwd(), "public", "uploads", filename));
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": `image/${ext === "svg" ? "svg+xml" : ext === "jpg" ? "jpeg" : ext}` },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Response(null, { status: 404 });
    throw error;
  }
}
