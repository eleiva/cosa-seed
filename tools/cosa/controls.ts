// Ejecución de los controles de un paquete (acceptance.ci_checks) y registro de evidencia.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse, stringify } from "yaml";
import { PATHS, readText, readYaml, type Check, type Package } from "./model";

export interface ControlResult {
  id: string;
  command: string;
  result: "aprobado" | "fallido" | "infraestructura";
  /** Final de la salida, como evidencia para una reparación. */
  tail: string;
}

export interface ControlOptions {
  /** Checkout confiable (revisión de congelamiento). Si se indica, los controles de tipo
   *  `control` usan la herramienta de ahí y no la del candidato que se está evaluando. */
  trustedRoot?: string;
  timeoutMs?: number;
}

const TOOL = "tools/cosa/";

/** Corre cada control del paquete sobre `root`. Un fallo de infraestructura se repite una vez. */
export function runControls(root: string, pkg: Package, opts: ControlOptions = {}): ControlResult[] {
  // Con un checkout confiable, el registro de comprobaciones también sale de ahí.
  const checks = readYaml<{ checks: Record<string, Check> }>(opts.trustedRoot ?? root, PATHS.checks).checks;
  return pkg.acceptance.ci_checks.map((id) => {
    const def = checks[id];
    if (!def) return { id, command: "", result: "fallido" as const, tail: `"${id}" no está en ${PATHS.checks}` };
    const command = opts.trustedRoot && def.kind === "control"
      ? def.command.replaceAll(TOOL, join(opts.trustedRoot, TOOL))
      : def.command;
    const once = (): ControlResult => {
      const r = spawnSync("sh", ["-c", command], {
        cwd: root, encoding: "utf8", timeout: opts.timeoutMs ?? 10 * 60_000, maxBuffer: 64 * 1024 * 1024,
        env: { ...process.env, COSA_PACKAGE: pkg.id, COSA_ROOT: root },
      });
      const tail = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split("\n").slice(-40).join("\n");
      if (r.error || r.status === null) return { id, command, result: "infraestructura", tail: tail || String(r.error?.message ?? "sin salida") };
      return { id, command, result: r.status === 0 ? "aprobado" : "fallido", tail };
    };
    const first = once();
    return first.result === "infraestructura" ? once() : first;
  });
}

// ---- evidencia -----------------------------------------------------------
/** Los registros quedan fuera del control de versiones, como artefacto de la ejecución. */
export const runsDir = (root: string, id: string) => join(root, ".cosa", "runs", id);

export interface Evidence { attempt: number; role: string; revision: number; duration_minutes: number; [k: string]: unknown }

export function readEvidence(root: string, id: string): Evidence[] {
  const dir = runsDir(root, id);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".yaml")).sort().map((f) => parse(readText(dir, f)) as Evidence);
}

export function writeEvidence(root: string, record: Evidence & { package: string }): string {
  const dir = runsDir(root, record.package);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `r${record.revision}-${record.role}-${String(record.attempt).padStart(2, "0")}.yaml`);
  writeFileSync(file, stringify(record));
  return file;
}

export const environment = () => `bun ${Bun.version} · ${process.platform}-${process.arch}`;

export const controlsSummary = (results: ControlResult[]) =>
  Object.fromEntries(results.map((c) => [c.id, { result: c.result }]));
