// Capacidad: herramienta.detectar_secretos — control "Seguridad" mínimo de la sección 7.
import { isFile, readText, walk, type Result } from "./model";
import { gitVcs, type Vcs } from "./vcs";

// ---- secrets -------------------------------------------------------------
// Comprobación mínima. Un piloto real debe reemplazarla por un escáner dedicado.
const SECRET_PATTERNS: [string, RegExp][] = [
  ["clave de acceso AWS", /\bAKIA[0-9A-Z]{16}\b/],
  ["clave privada", /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/],
  ["token de GitHub", /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ["clave de API con prefijo sk-", /\bsk-[A-Za-z0-9_-]{24,}\b/],
  ["token de Slack", /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
];

export function secrets(root: string, vcs: Vcs = gitVcs(root)): Result {
  const files = vcs.trackedFiles() ?? walk(root, ".").map((f) => f.replace(/^\.\//, ""));
  const lines: string[] = [];
  for (const f of files) {
    if (!isFile(root, f) || f === "bun.lock") continue;
    const text = readText(root, f);
    for (const [name, re] of SECRET_PATTERNS) if (re.test(text)) lines.push(`FALLA  ${f}: posible ${name}`);
  }
  if (lines.length) return { ok: false, lines };
  return { ok: true, lines: [`Sin secretos detectados en ${files.length} archivos (patrones básicos).`] };
}
