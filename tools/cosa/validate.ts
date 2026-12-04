// Control "Estructura" (secciones 3 y 7): esquemas, referencias resolubles,
// cruces declarados, grafo acíclico entre hermanos, excepciones y paquetes.
import Ajv from "ajv";
import { dirname, join, normalize } from "node:path";
import {
  PATHS, capabilityIndex, exists, isFile, matchesAny, ownerOf, packageFiles, readJson,
  readText, readYaml, under, walk,
  type Check, type Exception, type Index, type Manifest, type Package, type Policy, type Profile,
} from "./model";

export interface Finding { level: "error" | "warning"; rule: string; where: string; message: string }

const CODE_EXT = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];
const IMPORT_RE = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)["']([^"']+)["']/g;

export function validate(root: string, today = new Date()): Finding[] {
  const out: Finding[] = [];
  const err = (rule: string, where: string, message: string) => out.push({ level: "error", rule, where, message });
  const warn = (rule: string, where: string, message: string) => out.push({ level: "warning", rule, where, message });

  // ---- 1. Esquemas -------------------------------------------------------
  const ajv = new Ajv({ allErrors: true, allowUnionTypes: true });
  const check = (schemaName: string, rel: string): unknown | undefined => {
    if (!isFile(root, rel)) { err("missing-file", rel, "El archivo no existe"); return undefined; }
    let data: unknown;
    try { data = readYaml(root, rel); } catch (e) { err("yaml", rel, String((e as Error).message)); return undefined; }
    const v = ajv.compile(readJson<object>(root, `${PATHS.schemas}/${schemaName}.schema.json`));
    if (!v(data)) {
      for (const e of v.errors ?? []) err("schema", rel, `${e.instancePath || "/"} ${e.message}`);
      return undefined;
    }
    return data;
  };

  const index = check("index", PATHS.index) as Index | undefined;
  if (!index) return out;

  const manifests: Manifest[] = [];
  const manifestPath = new Map<string, string>();
  for (const d of index.domains) {
    const m = check("manifest", d.manifest) as Manifest | undefined;
    if (!m) continue;
    if (m.id !== d.id) err("index-mismatch", d.manifest, `El índice dice "${d.id}" y el manifiesto dice "${m.id}"`);
    if (manifestPath.has(m.id)) err("duplicate-domain", d.manifest, `Dominio "${m.id}" repetido`);
    manifests.push(m);
    manifestPath.set(m.id, d.manifest);
  }
  if (out.some((f) => f.level === "error")) return out;

  const checks = (readYaml<{ checks: Record<string, Check> }>(root, PATHS.checks)).checks ?? {};
  const policy = readYaml<Policy>(root, PATHS.policy);
  const profiles = (readYaml<{ profiles: Record<string, Profile> }>(root, PATHS.budgets)).profiles ?? {};
  const exceptions = (readYaml<{ exceptions: Exception[] }>(root, PATHS.exceptions)).exceptions ?? [];
  const byId = new Map(manifests.map((m) => [m.id, m]));
  const caps = capabilityIndex(manifests);
  const outside = (index.perimeter?.outside ?? []).map((o) => o.path);

  // ---- 2. Árbol y referencias -------------------------------------------
  for (const m of manifests) {
    const where = manifestPath.get(m.id)!;
    if (m.parent) {
      if (!byId.has(m.parent)) err("unknown-parent", where, `El padre "${m.parent}" no existe`);
      else if (!m.id.startsWith(`${m.parent}.`)) err("id-prefix", where, `"${m.id}" debe empezar con "${m.parent}."`);
    } else if (m.id.includes(".")) {
      err("unknown-parent", where, `"${m.id}" tiene un identificador anidado y no declara padre`);
    }
    for (const r of m.roots) if (!exists(root, r)) err("unresolved-path", where, `La raíz "${r}" no existe`);
    for (const c of m.capabilities) {
      if (!c.id.startsWith(`${m.id}.`)) err("id-prefix", where, `La capacidad "${c.id}" debe empezar con "${m.id}."`);
      if (!isFile(root, c.entrypoint)) err("unresolved-path", where, `${c.id}: no existe el punto de entrada "${c.entrypoint}"`);
      else if (ownerOf(manifests, c.entrypoint)?.id !== m.id) err("foreign-entrypoint", where, `${c.id}: "${c.entrypoint}" pertenece a otro dominio`);
      if (!isFile(root, c.contract)) err("unresolved-path", where, `${c.id}: no existe el contrato "${c.contract}"`);
      for (const k of c.checks) {
        const def = checks[k];
        if (!def) { err("unresolved-check", where, `${c.id}: la comprobación "${k}" no está en ${PATHS.checks}`); continue; }
        for (const p of def.paths ?? []) if (!isFile(root, p)) err("unresolved-path", PATHS.checks, `${k}: no existe "${p}"`);
      }
      for (const d of c.dependencies) {
        const t = caps.get(d.target);
        if (!t) { err("unresolved-dependency", where, `${c.id}: el destino "${d.target}" no existe`); continue; }
        if (t.domain.id !== m.id && t.cap.visibility !== "public") {
          err("private-crossing", where, `${c.id}: "${d.target}" no es pública y pertenece a otro dominio`);
        }
      }
    }
  }
  const seenCap = new Set<string>();
  for (const m of manifests) for (const c of m.capabilities) {
    if (seenCap.has(c.id)) err("duplicate-capability", manifestPath.get(m.id)!, `Capacidad "${c.id}" repetida`);
    seenCap.add(c.id);
  }
  for (const f of walk(root, "manifests").filter((f) => f.endsWith(".yaml"))) {
    if (![...manifestPath.values()].includes(f)) err("unindexed-manifest", f, `No figura en ${PATHS.index}`);
  }

  // ---- 3. Excepciones ----------------------------------------------------
  for (const e of exceptions) {
    const exp = new Date(e.expires);
    if (Number.isNaN(exp.getTime())) err("exception", PATHS.exceptions, `${e.id}: vencimiento inválido`);
    else if (exp < today) err("expired-exception", PATHS.exceptions, `${e.id} venció el ${exp.toISOString().slice(0, 10)} (responsable: ${e.owner})`);
  }
  const waived = (rule: string, from: string, to: string) =>
    exceptions.some((e) => e.rule === rule && under(from, e.from) && under(to, e.to) && new Date(e.expires) >= today);

  // ---- 4. Dependencias observables contra el manifiesto ------------------
  const edges: { from: string; to: string; via: string }[] = [];
  for (const m of manifests) for (const c of m.capabilities) for (const d of c.dependencies) {
    const t = caps.get(d.target);
    if (t && t.domain.id !== m.id) edges.push({ from: m.id, to: t.domain.id, via: `${c.id} → ${d.target}` });
  }
  const observed = new Set<string>();
  const rootsAll = [...new Set(manifests.flatMap((m) => m.roots))];
  const files = [...new Set(rootsAll.flatMap((r) => walk(root, r)))].filter((f) => CODE_EXT.some((x) => f.endsWith(x)));
  for (const file of files) {
    const src = ownerOf(manifests, file)!;
    for (const match of readText(root, file).matchAll(IMPORT_RE)) {
      const spec = match[1]!;
      if (!spec.startsWith(".")) continue; // paquetes externos: fuera del alcance de este control
      const target = resolveImport(root, file, spec);
      if (!target) { warn("unresolved-import", file, `No se pudo resolver "${spec}"`); continue; }
      if (outside.some((o) => under(target, o))) continue;
      const dst = ownerOf(manifests, target);
      if (!dst) { err("unowned-import", file, `"${target}" no pertenece a ningún dominio ni al perímetro externo`); continue; }
      if (dst.id === src.id) continue;
      const exposing = dst.capabilities.filter((c) => c.entrypoint === target);
      if (!exposing.some((c) => c.visibility === "public")) {
        if (!waived("private-crossing", file, target)) {
          err("private-crossing", file, `Importa "${target}", que no es punto de entrada público de "${dst.id}"`);
        }
        continue;
      }
      const declared = src.capabilities.some((c) => c.dependencies.some((d) => exposing.some((x) => x.id === d.target)));
      if (declared) exposing.forEach((x) => observed.add(`${src.id}>${x.id}`));
      else if (!waived("undeclared-crossing", file, target)) {
        err("undeclared-crossing", file, `Usa ${exposing.map((x) => x.id).join(", ")} sin declararlo en ${manifestPath.get(src.id)}`);
      }
    }
  }
  for (const m of manifests) for (const c of m.capabilities) for (const d of c.dependencies) {
    const t = caps.get(d.target);
    if (t && t.domain.id !== m.id && ["call", "import"].includes(d.kind) && !observed.has(`${m.id}>${d.target}`)) {
      warn("stale-dependency", manifestPath.get(m.id)!, `${c.id} declara ${d.target} (${d.kind}) y no se observa en el código`);
    }
  }
  for (const f of walk(root, "src")) {
    if (!ownerOf(manifests, f) && !outside.some((o) => under(f, o))) warn("orphan-file", f, "No pertenece a ningún dominio");
  }

  // ---- 5. Grafo acíclico entre dominios hermanos -------------------------
  const ancestors = (id: string): string[] => {
    const chain = [id];
    for (let p = byId.get(id)?.parent; p; p = byId.get(p)?.parent) chain.unshift(p);
    return chain; // de la raíz hacia la hoja
  };
  const sibling = new Map<string, Map<string, string>>();
  for (const e of edges) {
    const a = ancestors(e.from), b = ancestors(e.to);
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    if (i >= a.length || i >= b.length) continue; // relación ancestro/descendiente: no son hermanos
    if (!sibling.has(a[i]!)) sibling.set(a[i]!, new Map());
    sibling.get(a[i]!)!.set(b[i]!, e.via);
  }
  const state = new Map<string, number>();
  const visit = (n: string, path: string[]) => {
    state.set(n, 1);
    for (const [next] of sibling.get(n) ?? []) {
      if (state.get(next) === 1) {
        const cycle = [...path.slice(path.indexOf(next)), next];
        err("cycle", PATHS.index, `Ciclo entre dominios hermanos: ${cycle.join(" → ")}`);
      } else if (!state.get(next)) visit(next, [...path, next]);
    }
    state.set(n, 2);
  };
  for (const n of sibling.keys()) if (!state.get(n)) visit(n, [n]);

  // ---- 6. Paquetes de trabajo --------------------------------------------
  for (const rel of packageFiles(root)) {
    const p = check("package", rel) as Package | undefined;
    if (!p) continue;
    if (!rel.endsWith(`/${p.id}.yaml`)) err("package", rel, `El archivo debe llamarse ${p.id}.yaml`);
    const cap = caps.get(p.capability);
    if (!byId.has(p.domain)) err("package", rel, `El dominio "${p.domain}" no existe`);
    const creating = (p.reuse as { decision?: string } | undefined)?.decision === "crear";
    if (!cap && !creating) err("package", rel, `La capacidad "${p.capability}" no existe`);
    else if (!cap && !p.capability.startsWith(`${p.domain}.`)) err("package", rel, `La capacidad nueva "${p.capability}" debe empezar con "${p.domain}."`);
    else if (cap && cap.domain.id !== p.domain) err("package", rel, `"${p.capability}" no pertenece a "${p.domain}"`);
    for (const f of p.read_first) if (!isFile(root, f)) err("unresolved-path", rel, `read_first: no existe "${f}"`);
    const [name, version] = p.budgets.split("@");
    const profile = profiles[name!];
    if (!profile) err("package", rel, `El perfil de presupuesto "${name}" no existe`);
    else {
      if (String(profile.version) !== version) err("package", rel, `El perfil "${name}" está en la versión ${profile.version}, no en la ${version}`);
      if (p.write_allowlist.length > profile.editable_paths_max) err("budget", rel, `${p.write_allowlist.length} rutas editables superan el máximo de ${profile.editable_paths_max}`);
    }
    for (const f of p.write_allowlist) {
      if (matchesAny(policy.protected, f)) err("package", rel, `write_allowlist incluye la ruta protegida "${f}"`);
    }
    for (const k of [...p.acceptance.ci_checks, p.acceptance.oracle.check]) {
      if (!checks[k]) err("unresolved-check", rel, `La comprobación "${k}" no está en ${PATHS.checks}`);
    }
  }
  return out;
}

function resolveImport(root: string, fromFile: string, spec: string): string | undefined {
  const base = normalize(join(dirname(fromFile), spec)).replaceAll("\\", "/");
  const candidates = [base, ...CODE_EXT.map((x) => base + x), ...CODE_EXT.map((x) => `${base}/index${x}`)];
  return candidates.find((c) => isFile(root, c));
}
