// Sirve apps/web/public en el primer puerto libre a partir de PORT (o 3000).
import { join, normalize } from "node:path";

const PUBLIC = join(import.meta.dir, "public");

async function respond(request: Request): Promise<Response> {
  const path = decodeURIComponent(new URL(request.url).pathname);
  const rel = normalize(path.endsWith("/") ? `${path}index.html` : path).replace(/^([/\\]|\.\.)+/, "");
  const file = Bun.file(join(PUBLIC, rel));
  if (!(await file.exists())) return new Response("No encontrado", { status: 404 });
  return new Response(file, { headers: { "cache-control": "no-store" } });
}

/** Levanta el servidor en `preferred` o, si está ocupado, en el siguiente puerto libre. */
export function serve(preferred = Number(process.env.PORT) || 3000, attempts = 50) {
  for (let port = preferred; port < preferred + attempts; port++) {
    try {
      return Bun.serve({ port, fetch: respond });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE") throw error;
    }
  }
  throw new Error(`No hay un puerto libre entre ${preferred} y ${preferred + attempts - 1}`);
}

if (import.meta.main) {
  const server = serve();
  console.log(`COSA explicada → http://localhost:${server.port}`);
}
