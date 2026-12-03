// Comandos de descubrimiento (sección 2), presupuesto (4), alcance y seguridad (7).
import { spawnSync } from "node:child_process";
import { parse } from "yaml";
import {
  PATHS, capabilityIndex, isFile, matchesAny, readText, readYaml, walk,
  type Check, type Index, type Manifest, type Package, type Policy, type Profile,
} from "./model";

export interface Result { ok: boolean; lines: string[] }

function loadManifests(root: string): { index: Index; manifests: Manifest[]; paths: Map<string, string> } {
  const index = readYaml<Index>(root, PATHS.index);
  const paths = new Map(index.domains.map((d) => [d.id, d.manifest]));
  return { index, manifests: index.domains.map((d) => readYaml<Manifest>(root, d.manifest)), paths };
}

// ---- tree ----------------------------------------------------------------
export function tree(root: string): Result {
  const { index, manifests } = loadManifests(root);
  const lines = [index.system];
  const render = (parent: string | null, prefix: string) => {
    const kids = manifests.filter((m) => (m.parent ?? null) === parent);
    kids.forEach((m, i) => {
      const last = i === kids.length - 1;
      lines.push(`${prefix}${last ? "└── " : "├── "}${m.id.split(".").pop()}  — ${m.purpose}`);
      const next = prefix + (last ? "    " : "│   ");
      const sub = manifests.filter((x) => x.parent === m.id).length;
      m.capabilities.forEach((c, j) => {
        const lastCap = j === m.capabilities.length - 1 && sub === 0;
        lines.push(`${next}${lastCap ? "└── " : "├── "}${c.id} [${c.visibility}]`);
      });
      render(m.id, next);
    });
  };
  render(null, "");
  return { ok: true, lines };
}

// ---- find ----------------------------------------------------------------
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function find(root: string, terms: string[]): Result {
  if (terms.length === 0) return { ok: false, lines: ["Uso: cosa find <término> [más términos]"] };
  const { manifests, paths } = loadManifests(root);
  const q = terms.map(norm);
  const hits: { score: number; text: string[] }[] = [];
  const excluded: string[] = [];
  for (const m of manifests) {
    for (const x of m.excludes) if (q.some((t) => norm(x).includes(t))) excluded.push(`${m.id} excluye explícitamente: ${x}`);
    for (const c of m.capabilities) {
      const strong = norm(`${c.id} ${c.summary}`);
      const weak = norm(m.purpose);
      const score = q.reduce((s, t) => s + (strong.includes(t) ? 2 : 0) + (weak.includes(t) ? 1 : 0), 0);
      if (score > 0) hits.push({ score, text: [
        `${c.id} [${c.visibility}]  (coincidencia ${score})`,
        `    ${c.summary}`,
        `    contrato: ${c.contract} · manifiesto: ${paths.get(m.id)}`,
      ] });
    }
  }
  hits.sort((a, b) => b.score - a.score);
  const lines = hits.length ? ["Candidatos a examinar antes de crear una capacidad:", ...hits.flatMap((h) => h.text)] : ["Sin candidatos en los manifiestos."];
  if (excluded.length) lines.push("", "Exclusiones que coinciden (no ubicar el comportamiento aquí):", ...excluded.map((e) => `    ${e}`));
  lines.push("", "Registro para el paquete (reuse.searched):",
    `    terms: [${terms.join(", ")}]`,
    `    domains: [${manifests.map((m) => m.id).join(", ")}]`,
    "", "El índice no reemplaza a la búsqueda textual o semántica: complementar con ella y leer contrato y pruebas de cada candidato.");
  return { ok: true, lines };
}

// ---- context -------------------------------------------------------------
const estimateTokens = (text: string) => Math.ceil(text.length / 4);

export function context(root: string, id: string): Result {
  const { manifests, paths } = loadManifests(root);
  const caps = capabilityIndex(manifests);
  const checks = readYaml<{ checks: Record<string, Check> }>(root, PATHS.checks).checks;
  const steps: { why: string; path: string }[] = [];
  const add = (why: string, path: string) => { if (!steps.some((s) => s.path === path)) steps.push({ why, path }); };
  let profile: Profile | undefined;
  let title: string;

  const pkgPath = `${PATHS.packages}/${id}.yaml`;
  if (isFile(root, pkgPath)) {
    const p = readYaml<Package>(root, pkgPath);
    title = `Paquete ${p.id} r${p.revision} · perfil ${p.budgets}`;
    profile = readYaml<{ profiles: Record<string, Profile> }>(root, PATHS.budgets).profiles[p.budgets.split("@")[0]!];
    add("paquete congelado", pkgPath);
    p.read_first.forEach((f) => add("read_first", f));
    p.write_allowlist.forEach((f) => add("editable", f));
    (checks[p.acceptance.oracle.check]?.paths ?? []).forEach((f) => add("oráculo protegido", f));
  } else if (caps.has(id)) {
    const { cap, domain } = caps.get(id)!;
    title = `Capacidad ${id} · orden de descubrimiento progresivo`;
    add("1. índice raíz", PATHS.index);
    add("2. manifiesto del dominio", paths.get(domain.id)!);
    add("3. contrato", cap.contract);
    cap.checks.flatMap((k) => checks[k]?.paths ?? []).forEach((f) => add("3. pruebas", f));
    for (const d of cap.dependencies) {
      const t = caps.get(d.target);
      if (t) add(`3. contrato de dependencia directa (${d.target})`, t.cap.contract);
    }
    for (const m of manifests) for (const c of m.capabilities) {
      if (c.dependencies.some((d) => d.target === id)) add(`3. contrato de consumidor afectado (${c.id})`, c.contract);
    }
    add("4. implementación", cap.entrypoint);
  } else {
    return { ok: false, lines: [`"${id}" no es un paquete de ${PATHS.packages} ni una capacidad declarada.`] };
  }

  const lines = [title, ""];
  let total = 0;
  for (const s of steps) {
    const present = isFile(root, s.path);
    const tokens = present ? estimateTokens(readText(root, s.path)) : 0;
    total += tokens;
    lines.push(`${String(tokens).padStart(6)}  ${s.path}  (${s.why}${present ? "" : ", aún no existe"})`);
  }
  lines.push(`${String(total).padStart(6)}  total estimado (caracteres / 4; no es el conteo del modelo)`);
  let ok = true;
  if (profile) {
    const byWindow = profile.effective_window_tokens ? profile.effective_window_tokens * profile.window_fraction_max : Infinity;
    const limit = Math.min(profile.input_tokens_max, byWindow);
    ok = total <= limit;
    lines.push("", `Límite de entrada del perfil: ${limit} tokens → ${ok ? "cabe" : "NO CABE: dividir la tarea o escalar"}`);
    lines.push("Falta sumar instrucciones, historial y resultados de herramientas de la llamada real.");
  }
  return { ok, lines };
}

// ---- scope ---------------------------------------------------------------
function git(root: string, args: string[]): { ok: boolean; out: string } {
  const r = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  return { ok: r.status === 0, out: (r.stdout ?? "").trim() };
}

export function scope(root: string, id: string | undefined, head = "HEAD"): Result {
  if (!id) return { ok: false, lines: ["Uso: cosa scope <ID-de-paquete> [--head <ref>]"] };
  const pkgPath = `${PATHS.packages}/${id}.yaml`;
  if (!isFile(root, pkgPath)) return { ok: false, lines: [`No existe ${pkgPath}`] };
  const base = readYaml<Package>(root, pkgPath).base_commit;
  const policy = readYaml<Policy>(root, PATHS.policy);
  const lines: string[] = [];
  const fail = (m: string): Result => ({ ok: false, lines: [...lines, `FALLA  ${m}`] });

  if (!git(root, ["cat-file", "-e", `${base}^{commit}`]).ok) return fail(`base_commit ${base} no existe en este repositorio`);
  if (!git(root, ["merge-base", "--is-ancestor", base, head]).ok) return fail(`${base} no es ancestro de ${head}`);
  const commits = git(root, ["rev-list", "--reverse", "--ancestry-path", `${base}..${head}`]).out.split("\n").filter(Boolean);
  if (commits.length === 0) return fail("No hay commits después de base_commit: el paquete no está congelado");

  // 1. Commit de congelamiento: el primero después de la base.
  const freeze = commits[0]!;
  const freezeFiles = git(root, ["diff", "--name-only", base, freeze]).out.split("\n").filter(Boolean);
  lines.push(`base         ${base.slice(0, 10)}`, `congelamiento ${freeze.slice(0, 10)}  (${freezeFiles.length} rutas)`, `candidato    ${git(root, ["rev-parse", head]).out.slice(0, 10)}`);
  if (!freezeFiles.includes(pkgPath)) return fail(`El primer commit después de la base debe congelar ${pkgPath}`);
  const badFreeze = freezeFiles.filter((f) => !matchesAny(policy.freeze_allow, f));
  if (badFreeze.length) return fail(`El commit de congelamiento toca rutas fuera de freeze_allow: ${badFreeze.join(", ")}`);

  // 2. El paquete que manda es el congelado, no el del árbol de trabajo.
  const frozen = parse(git(root, ["show", `${freeze}:${pkgPath}`]).out) as Package;
  if (frozen.base_commit !== base) return fail("El paquete cambió su base_commit después de congelarse");

  // 3. Parche del implementador: todo lo posterior al congelamiento.
  const changed = new Set<string>();
  for (const row of git(root, ["diff", "--name-status", "-M", freeze, head]).out.split("\n").filter(Boolean)) {
    row.split("\t").slice(1).forEach((p) => changed.add(p)); // en renombres cuentan origen y destino
  }
  const violations: string[] = [];
  for (const f of [...changed].sort()) {
    if (matchesAny(policy.protected, f)) violations.push(`${f}  (ruta protegida: oráculo, política o paquete)`);
    else if (!frozen.write_allowlist.includes(f)) violations.push(`${f}  (fuera de write_allowlist)`);
    else lines.push(`  ok   ${f}`);
  }
  if (violations.length) return { ok: false, lines: [...lines, ...violations.map((v) => `FALLA  ${v}`)] };
  lines.push(changed.size ? "Alcance conforme." : "Paquete congelado, sin parche de implementación todavía.");
  return { ok: true, lines };
}

// ---- secrets -------------------------------------------------------------
// Comprobación mínima. Un piloto real debe reemplazarla por un escáner dedicado.
const SECRET_PATTERNS: [string, RegExp][] = [
  ["clave de acceso AWS", /\bAKIA[0-9A-Z]{16}\b/],
  ["clave privada", /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/],
  ["token de GitHub", /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ["clave de API con prefijo sk-", /\bsk-[A-Za-z0-9_-]{24,}\b/],
  ["token de Slack", /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
];

export function secrets(root: string): Result {
  const listed = git(root, ["ls-files"]);
  const files = listed.ok && listed.out ? listed.out.split("\n") : walk(root, ".").map((f) => f.replace(/^\.\//, ""));
  const lines: string[] = [];
  for (const f of files) {
    if (!isFile(root, f) || f === "bun.lock") continue;
    const text = readText(root, f);
    for (const [name, re] of SECRET_PATTERNS) if (re.test(text)) lines.push(`FALLA  ${f}: posible ${name}`);
  }
  if (lines.length) return { ok: false, lines };
  return { ok: true, lines: [`Sin secretos detectados en ${files.length} archivos (patrones básicos).`] };
}
