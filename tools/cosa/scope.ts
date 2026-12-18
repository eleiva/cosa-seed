// Capacidad: herramienta.comprobar_alcance — control "Alcance" de la sección 7.
import { parse } from "yaml";
import { PATHS, isFile, matchesAny, readYaml, type Package, type Policy, type Result } from "./model";
import { gitVcs, type Vcs } from "./vcs";

// ---- scope ---------------------------------------------------------------
export function scopePrincipal(
  root: string,
  baseRef: string,
  head = "HEAD",
  options: { governanceApproved?: boolean; vcs?: Vcs } = {},
): Result {
  const vcs = options.vcs ?? gitVcs(root);
  const lines: string[] = [];
  const base = vcs.resolve(baseRef);
  if (!base) return { ok: false, lines: [`FALLA  La revisión ${baseRef} no existe`] };
  const candidate = vcs.resolve(head);
  if (!candidate) return { ok: false, lines: [`FALLA  La revisión ${head} no existe`] };
  if (!vcs.revisionsAfter(base, candidate)) {
    return { ok: false, lines: [`FALLA  ${baseRef} no es ancestro de ${head}`] };
  }

  const policyText = vcs.readAt(base, PATHS.policy);
  const policy = policyText === undefined
    ? undefined
    : parse(policyText) as Policy & { principal?: { write?: string[]; ask?: string[] } };
  if (!policy?.principal?.write || !policy.principal.ask) {
    return { ok: false, lines: [`FALLA  La revisión ${baseRef} no tiene la sección principal de cosa/policy.yaml`] };
  }
  const changed = vcs.changedPaths(base, candidate);
  for (const path of changed) {
    if (matchesAny(policy.principal.write, path)) lines.push(`  ok   ${path}`);
    else if (matchesAny(policy.principal.ask, path)) {
      lines.push(options.governanceApproved
        ? `  gob  ${path}`
        : `FALLA  ${path}  (gobierno: requiere aprobación de la persona)`);
    } else lines.push(`FALLA  ${path}  (del implementador: va en un paquete)`);
  }
  const ok = !lines.some((line) => line.startsWith("FALLA"));
  lines.push(changed.length
    ? (ok ? "Alcance del agente principal conforme." : "Alcance del agente principal no conforme.")
    : "Sin cambios respecto de la base.");
  return { ok, lines };
}

export function scope(root: string, id: string | undefined, head = "HEAD", vcs: Vcs = gitVcs(root)): Result {
  if (!id) return { ok: false, lines: ["Uso: cosa scope <ID-de-paquete> [--head <ref>]"] };
  const pkgPath = `${PATHS.packages}/${id}.yaml`;
  if (!isFile(root, pkgPath)) return { ok: false, lines: [`No existe ${pkgPath}`] };
  const baseRef = readYaml<Package>(root, pkgPath).base_commit;
  const policy = readYaml<Policy>(root, PATHS.policy);
  const lines: string[] = [];
  const fail = (m: string): Result => ({ ok: false, lines: [...lines, `FALLA  ${m}`] });

  const base = vcs.resolve(baseRef);
  if (!base) return fail(`base_commit ${baseRef} no existe en este repositorio`);
  const candidate = vcs.resolve(head);
  if (!candidate) return fail(`La revisión ${head} no existe`);
  const revisions = vcs.revisionsAfter(base, candidate);
  if (!revisions) return fail(`${baseRef} no es ancestro de ${head}`);
  if (revisions.length === 0) return fail("No hay revisiones después de base_commit: el paquete no está congelado");

  // 1. Revisión de congelamiento: la primera después de la base.
  const freeze = revisions[0]!;
  const freezeFiles = vcs.changedPaths(base, freeze);
  lines.push(`base         ${base.slice(0, 10)}`, `congelamiento ${freeze.slice(0, 10)}  (${freezeFiles.length} rutas)`, `candidato    ${candidate.slice(0, 10)}`);
  if (!freezeFiles.includes(pkgPath)) return fail(`La primera revisión después de la base debe congelar ${pkgPath}`);
  const badFreeze = freezeFiles.filter((f) => !matchesAny(policy.freeze_allow, f));
  if (badFreeze.length) return fail(`La revisión de congelamiento toca rutas fuera de freeze_allow: ${badFreeze.join(", ")}`);

  // 2. El paquete que manda es el congelado, no el del árbol de trabajo.
  const frozenText = vcs.readAt(freeze, pkgPath);
  if (frozenText === undefined) return fail(`No se pudo leer ${pkgPath} en la revisión de congelamiento`);
  const frozen = parse(frozenText) as Package;
  if (vcs.resolve(frozen.base_commit) !== base) return fail("El paquete cambió su base_commit después de congelarse");

  // 3. Parche del implementador: todo lo posterior al congelamiento.
  const changed = vcs.changedPaths(freeze, candidate);
  const violations: string[] = [];
  for (const f of changed) {
    if (matchesAny(policy.protected, f)) violations.push(`${f}  (ruta protegida: oráculo, política o paquete)`);
    else if (!frozen.write_allowlist.includes(f)) violations.push(`${f}  (fuera de write_allowlist)`);
    else lines.push(`  ok   ${f}`);
  }
  if (violations.length) return { ok: false, lines: [...lines, ...violations.map((v) => `FALLA  ${v}`)] };
  lines.push(changed.length ? "Alcance conforme." : "Paquete congelado, sin parche de implementación todavía.");
  return { ok: true, lines };
}
