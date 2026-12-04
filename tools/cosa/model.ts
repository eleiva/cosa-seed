// Carga del modelo COSA desde el repositorio. Sin efectos: solo lee archivos.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

export interface Dependency { target: string; kind: string; reason: string }
export interface Capability {
  id: string; summary: string; visibility: "public" | "internal";
  entrypoint: string; contract: string; checks: string[]; dependencies: Dependency[];
}
export interface Manifest {
  id: string; parent?: string | null; owner: string; purpose: string;
  excludes: string[]; roots: string[]; capabilities: Capability[];
}
export interface Index {
  cosa: string; system: string;
  perimeter?: { outside?: { path: string; note?: string }[] };
  domains: { id: string; responsibility: string; manifest: string }[];
}
export interface Check { kind: string; command: string; paths?: string[] }
export interface Policy { protected: string[]; freeze_allow: string[] }
export interface Profile {
  version: number; input_tokens_max: number; window_fraction_max: number;
  effective_window_tokens: number | null; editable_paths_max: number;
  attempts_max: number; minutes_max: number; usd_max: number;
}
export interface Exception {
  id: string; rule: string; from: string; to: string; owner: string; expires: string | Date; reason: string;
}
export interface Package {
  id: string; revision: number; base_commit: string; goal: string; domain: string; capability: string;
  read_first: string[]; write_allowlist: string[]; budgets: string;
  acceptance: { oracle: { check: string; note?: string }; ci_checks: string[]; commands: { local: string; ci: string } };
  [k: string]: unknown;
}

export const PATHS = {
  index: "cosa/index.yaml",
  checks: "cosa/checks.yaml",
  policy: "cosa/policy.yaml",
  budgets: "cosa/budgets.yaml",
  exceptions: "cosa/exceptions.yaml",
  packages: "cosa/packages",
  schemas: "cosa/schemas",
};

export const exists = (root: string, rel: string) => existsSync(join(root, rel));
export const isFile = (root: string, rel: string) => exists(root, rel) && statSync(join(root, rel)).isFile();
export const readText = (root: string, rel: string) => readFileSync(join(root, rel), "utf8");
export const readYaml = <T>(root: string, rel: string): T => parse(readText(root, rel)) as T;
export const readJson = <T>(root: string, rel: string): T => JSON.parse(readText(root, rel)) as T;

/** Lista recursiva de archivos bajo `rel`, como rutas relativas al repositorio. */
export function walk(root: string, rel: string): string[] {
  if (!exists(root, rel)) return [];
  if (isFile(root, rel)) return [rel];
  const out: string[] = [];
  for (const name of readdirSync(join(root, rel)).sort()) {
    if (name === "node_modules" || name === ".git") continue;
    out.push(...walk(root, `${rel}/${name}`));
  }
  return out;
}

/** Un patrón que termina en /** cubre el subárbol. El resto son rutas exactas. */
export function matches(pattern: string, path: string): boolean {
  if (pattern.endsWith("/**")) return path.startsWith(pattern.slice(0, -2));
  return pattern === path;
}
export const matchesAny = (patterns: string[], path: string) => patterns.some((p) => matches(p, path));

/** `a` es `b` o está dentro de `b`. */
export const under = (a: string, b: string) => a === b || a.startsWith(`${b}/`);

export function packageFiles(root: string): string[] {
  return walk(root, PATHS.packages).filter((f) => f.endsWith(".yaml") && !f.endsWith("TEMPLATE.yaml"));
}

/** Dominio propietario de una ruta: la raíz declarada más específica que la contiene. */
export function ownerOf(manifests: Manifest[], path: string): Manifest | undefined {
  let best: Manifest | undefined;
  let bestLen = -1;
  for (const m of manifests) {
    for (const r of m.roots) {
      if (under(path, r) && r.length > bestLen) { best = m; bestLen = r.length; }
    }
  }
  return best;
}

export function capabilityIndex(manifests: Manifest[]): Map<string, { cap: Capability; domain: Manifest }> {
  const map = new Map<string, { cap: Capability; domain: Manifest }>();
  for (const m of manifests) for (const c of m.capabilities) map.set(c.id, { cap: c, domain: m });
  return map;
}

/** Resultado de un comando: líneas para mostrar y si el control aprueba. */
export interface Result { ok: boolean; lines: string[] }

export function loadManifests(root: string): { index: Index; manifests: Manifest[]; paths: Map<string, string> } {
  const index = readYaml<Index>(root, PATHS.index);
  const paths = new Map(index.domains.map((d) => [d.id, d.manifest]));
  return { index, manifests: index.domains.map((d) => readYaml<Manifest>(root, d.manifest)), paths };
}
