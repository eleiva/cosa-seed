// ORÁCULO PROTEGIDO del hook de autorrestricción del agente principal (.claude/hooks/cosa-guard.ts).
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const REPO = join(import.meta.dir, "../../..");
const GUARD = join(REPO, ".claude/hooks/cosa-guard.ts");
const temps: string[] = [];
afterAll(() => temps.forEach((t) => rmSync(t, { recursive: true, force: true })));

/** Proyecto git mínimo con la política real de la semilla. */
function project(): string {
  const root = mkdtempSync(join(tmpdir(), "cosa-guard-"));
  temps.push(root);
  mkdirSync(join(root, "cosa"));
  cpSync(join(REPO, "cosa/policy.yaml"), join(root, "cosa/policy.yaml"));
  const git = (...a: string[]) => spawnSync("git", a, { cwd: root });
  git("init", "-q"); git("config", "user.name", "p"); git("config", "user.email", "p@cosa.invalid");
  git("add", "-A"); git("commit", "-q", "-m", "base");
  return root;
}
const touch = (root: string, rel: string) => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), "x"); };

function guard(root: string, tool_name: string, tool_input: object, env: Record<string, string> = {}) {
  const r = spawnSync("bun", [GUARD], { cwd: root, input: JSON.stringify({ tool_name, tool_input }), encoding: "utf8", env: { ...process.env, COSA_MANTENIMIENTO: "", CLAUDE_PROJECT_DIR: root, ...env } });
  expect(r.status).toBe(0);
  if (!r.stdout.trim()) return { decision: "allow", reason: "" };
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  return { decision: out.permissionDecision as string, reason: out.permissionDecisionReason as string };
}
const edit = (root: string, file_path: string, env?: Record<string, string>) => guard(root, "Edit", { file_path }, env).decision;
const bash = (root: string, command: string) => guard(root, "Bash", { command }).decision;

describe("autorrestricción del agente principal", () => {
  const root = project();

  test("puede editar lo que entra en un congelamiento y la documentación", () => {
    for (const p of ["cosa/packages/COSA-002.yaml", "contracts/herramienta/x.md", "tests/acceptance/herramienta/x.test.ts", "cosa/checks.yaml", "docs/FASE-2.md", "README.md"]) {
      expect(edit(root, p)).toBe("allow");
    }
    expect(edit(root, join(root, "docs/nota.md"))).toBe("allow"); // también con ruta absoluta
    expect(edit(root, "apps/web/public/index.html")).toBe("allow"); // contenido de la página
  });

  test("no puede editar las rutas del implementador", () => {
    for (const p of ["tools/cosa/verify.ts", "src/pedidos/cotizacion/total.ts", "manifests/herramienta.yaml", "tests/unit/herramienta/x.test.ts"]) {
      expect(edit(root, p)).toBe("deny");
    }
    expect(guard(root, "Write", { file_path: "tools/cosa/nuevo.ts" }).reason).toContain("cosa run");
  });

  test("los archivos de gobierno requieren aprobación de la persona", () => {
    for (const p of ["cosa/policy.yaml", "cosa/budgets.yaml", "cosa/schemas/package.schema.json", "cosa/roles/verificador.md", ".github/workflows/cosa.yml", ".claude/settings.json", "AGENTS.md", "CLAUDE.md", "bun.lock", "turbo.json", "apps/web/server.ts", "apps/otra/package.json", "cosa/roles/principal.md", "cosa/evidence/COSA-001/r1-implementador-01.yaml"]) {
      expect(edit(root, p)).toBe("ask");
    }
  });

  test("el modo mantenimiento lo activa la persona y solo baja prohibido a preguntar", () => {
    expect(edit(root, "tools/cosa/verify.ts", { COSA_MANTENIMIENTO: "1" })).toBe("ask");
    expect(edit(root, ".cosa/runs/X-1/r1-implementador-01.yaml", { COSA_MANTENIMIENTO: "1" })).toBe("deny");
  });

  test("la evidencia y el presupuesto no se editan ni se borran", () => {
    expect(edit(root, ".cosa/runs/COSA-001/r1-implementador-01.yaml")).toBe("deny");
    expect(bash(root, "rm -rf .cosa/runs/COSA-001")).toBe("deny");
    expect(bash(root, "mv .cosa /tmp/x")).toBe("deny");
    expect(bash(root, "cat .cosa/runs/COSA-001/r1-implementador-01.yaml")).toBe("allow");
  });

  test("los comandos de trabajo normales pasan sin intervención", () => {
    for (const c of ["bun test", "bun run cosa run COSA-002 --model gpt-6-luna", "bun run cosa verify COSA-002", "git status", "git diff main", "git checkout -b cosa/COSA-002"]) {
      expect(bash(root, c)).toBe("allow");
    }
  });

  test("publicar, integrar y reescribir historial no se hacen sin la persona", () => {
    expect(bash(root, "git push origin cosa/COSA-002")).toBe("ask");
    expect(bash(root, "gh pr merge 2 --merge")).toBe("ask");
    expect(bash(root, "git rebase main")).toBe("ask");
    expect(bash(root, "git commit --amend -m x")).toBe("ask");
    expect(bash(root, "git push --force origin main")).toBe("deny");
  });

  test("un commit no puede llevarse cambios hechos a mano en rutas del implementador", () => {
    const r = project();
    touch(r, "cosa/packages/COSA-002.yaml");
    touch(r, "tests/acceptance/herramienta/x.test.ts");
    expect(bash(r, 'git add -A && git commit -m "COSA-002 r1: congelar"')).toBe("allow");
    touch(r, "tools/cosa/atajo.ts"); // escrito por fuera de Edit, por ejemplo con un comando
    const blocked = guard(r, "Bash", { command: 'git commit -am "arreglo rápido"' });
    expect(blocked.decision).toBe("deny");
    expect(blocked.reason).toContain("tools/cosa/atajo.ts");
  });

  test("un commit con archivos de gobierno pide confirmación", () => {
    const r = project();
    writeFileSync(join(r, "cosa/policy.yaml"), "\n# cambio\n", { flag: "a" });
    expect(bash(r, "git commit -am política")).toBe("ask");
  });

  test("sin política legible, falla cerrado", () => {
    const r = mkdtempSync(join(tmpdir(), "cosa-guard-")); temps.push(r);
    expect(edit(r, "docs/x.md")).toBe("deny");
  });

  test("al iniciar la sesión informa el rol y el estado", () => {
    const r = spawnSync("bun", [GUARD, "session"], { cwd: REPO, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: REPO, COSA_MANTENIMIENTO: "" } });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("AGENTE PRINCIPAL");
    expect(r.stdout).toContain("docs/FASE-2.md");
    expect(r.stdout).toContain("cosa/roles/principal.md");
    expect(r.stdout).toContain("COT-014");
  });
});
