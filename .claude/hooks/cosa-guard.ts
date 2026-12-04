#!/usr/bin/env bun
// Autorrestricción del agente principal en un repositorio COSA.
// Claude Code lo ejecuta como hook (ver .claude/settings.json):
//   bun cosa-guard.ts            PreToolUse: decide sobre una edición o un comando
//   bun cosa-guard.ts session    SessionStart: imprime el contexto de la fase
// Es una barrera contra el descuido, no un control de seguridad: quien puede ejecutar
// comandos puede saltearla. El control que cuenta sigue siendo `cosa verify` y CI.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
/** Lo fija la persona al lanzar Claude Code para tareas de mantenimiento: las rutas del
 *  implementador pasan de prohibidas a "preguntar". El agente no puede activarlo solo. */
const maintenance = process.env.COSA_MANTENIMIENTO === "1";

type Decision = "allow" | "ask" | "deny";
interface Principal { write: string[]; ask: string[] }

function decide(decision: Decision, reason: string): never {
  if (decision !== "allow") {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: decision, permissionDecisionReason: reason } }));
  }
  process.exit(0); // sin salida: sigue el flujo normal de permisos
}

async function loadPrincipal(): Promise<Principal> {
  try {
    const { parse } = await import("yaml");
    const policy = parse(readFileSync(join(root, "cosa/policy.yaml"), "utf8")) as { principal?: Principal };
    if (!policy.principal?.write || !policy.principal?.ask) throw new Error("cosa/policy.yaml no define principal.write y principal.ask");
    return policy.principal;
  } catch (e) {
    decide("deny", `No se pudo leer la política del agente principal (${(e as Error).message}). Corré "bun install" y revisá cosa/policy.yaml.`);
  }
}

const matches = (pattern: string, path: string) => (pattern.endsWith("/**") ? path.startsWith(pattern.slice(0, -2)) : pattern === path);

function classify(principal: Principal, path: string): Decision {
  if (path.startsWith(".cosa/")) return "deny"; // evidencia y presupuesto: solo la escribe la herramienta
  if (principal.write.some((p) => matches(p, path))) return "allow";
  if (principal.ask.some((p) => matches(p, path))) return "ask";
  return maintenance ? "ask" : "deny";
}

const IMPLEMENTER = "Esa ruta es del implementador. Como agente principal no la edites: prepará y congelá un paquete en cosa/packages/ con esa ruta en write_allowlist y lanzá `bun run cosa run <ID>`. Si es mantenimiento que no cabe en un paquete, pedile a la persona que relance Claude Code con COSA_MANTENIMIENTO=1.";
const GOVERNANCE = "Es un archivo de gobierno del proyecto (política, presupuestos, esquemas, roles, CI o configuración). Requiere aprobación explícita de la persona para esta edición.";

// ---- contexto de sesión ----------------------------------------------------
if (process.argv[2] === "session") {
  const git = (...args: string[]) => spawnSync("git", args, { cwd: root, encoding: "utf8" }).stdout?.trim() ?? "";
  const packagesDir = join(root, "cosa/packages");
  const packages = existsSync(packagesDir) ? readdirSync(packagesDir).filter((f) => f.endsWith(".yaml") && f !== "TEMPLATE.yaml").map((f) => f.replace(".yaml", "")) : [];
  const runs = (id: string) => { const d = join(root, ".cosa/runs", id); return existsSync(d) ? readdirSync(d).length : 0; };
  console.log([
    "Repositorio COSA. En esta sesión sos el AGENTE PRINCIPAL y PLANIFICADOR, no el implementador.",
    "Leé cosa/roles/principal.md (rol y límites) y docs/FASE-2.md (objetivo, pendientes y protocolo) antes de proponer nada.",
    `Rama actual: ${git("branch", "--show-current") || "(sin rama)"} · modo mantenimiento: ${maintenance ? "ACTIVO" : "no"}`,
    `Paquetes: ${packages.map((p) => `${p} (${runs(p)} registros de evidencia)`).join(", ") || "ninguno"}`,
    "Un hook revisa cada edición y cada commit contra cosa/policy.yaml (sección principal). Si te bloquea, no lo esquives con otro comando: es la señal de que el cambio va por un paquete o necesita aprobación.",
  ].join("\n"));
  process.exit(0);
}

// ---- decisión sobre una herramienta ---------------------------------------
let input: { tool_name?: string; tool_input?: Record<string, unknown> };
try { input = JSON.parse(readFileSync(0, "utf8")); } catch { decide("ask", "El hook de COSA no pudo leer la llamada."); }
const tool = input.tool_name ?? "";
const args = input.tool_input ?? {};
const principal = await loadPrincipal();
const toRelative = (p: string) => relative(root, isAbsolute(p) ? p : resolve(root, p)).replaceAll("\\", "/");

if (["Edit", "Write", "MultiEdit", "NotebookEdit"].includes(tool)) {
  const raw = (args.file_path ?? args.path ?? args.notebook_path) as string | undefined;
  if (!raw) decide("ask", "El hook de COSA no encontró la ruta del archivo a editar.");
  const path = toRelative(raw);
  if (path.startsWith("..")) decide("ask", `"${raw}" está fuera del repositorio.`);
  const decision = classify(principal, path);
  if (path.startsWith(".cosa/")) decide("deny", "La evidencia y el presupuesto de .cosa/ solo los escribe la herramienta. No se editan ni se borran para recuperar intentos.");
  decide(decision, decision === "deny" ? `${path}: ${IMPLEMENTER}` : decision === "ask" ? `${path}: ${GOVERNANCE}` : "");
}

if (tool === "Bash") {
  const command = String(args.command ?? "");
  if (/\.cosa\b/.test(command) && /\b(rm|mv|truncate|unlink|rmdir)\b|>\s*\S*\.cosa/.test(command)) {
    decide("deny", "No borres ni muevas .cosa/: ahí está la evidencia y el presupuesto consumido de cada paquete. Si un paquete agotó sus intentos, se escala a la persona.");
  }
  if (/\bgit\s+push\b.*(--force|-f\b|--force-with-lease)/.test(command)) decide("deny", "No reescribas historial publicado: el control de alcance depende de los commits base, congelamiento y candidato.");
  if (/\bgit\s+(rebase|reset\s+--hard|commit\s+.*--amend|filter-branch)\b/.test(command)) decide("ask", "Ese comando reescribe historial. En una rama de paquete rompe la cadena base → congelamiento → candidato. Requiere aprobación de la persona.");
  if (/\bgit\s+(push|merge)\b/.test(command) || /\bgh\s+pr\s+merge\b/.test(command)) decide("ask", "Publicar o integrar es decisión de la persona: confirmá rama y destino. Los pull requests de paquetes se integran con merge commit, nunca squash ni rebase.");
  if (/\bgit\s+commit\b/.test(command)) {
    const status = spawnSync("git", ["status", "--porcelain", "-uall"], { cwd: root, encoding: "utf8" }).stdout ?? "";
    const paths = status.split("\n").filter(Boolean).flatMap((row) => row.slice(3).split(" -> ")).map((p) => p.replace(/^"|"$/g, ""));
    const denied = paths.filter((p) => classify(principal, p) === "deny");
    if (denied.length) decide("deny", `El commit incluiría rutas del implementador modificadas fuera de un paquete: ${denied.join(", ")}. ${IMPLEMENTER}`);
    const governance = paths.filter((p) => classify(principal, p) === "ask");
    if (governance.length) decide("ask", `El commit incluye archivos de gobierno: ${governance.join(", ")}. Confirmá que la persona aprobó esos cambios.`);
  }
}
decide("allow", "");
