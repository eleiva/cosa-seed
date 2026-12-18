// ORÁCULO PROTEGIDO de contract.herramienta.alcance.principal.
// Las ramas del agente principal (cierres, documentación, gobierno) se controlan en el
// repositorio, no solo en el agente: cada ruta se clasifica con la sección principal de la política.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { stringify } from "yaml";
import { scopePrincipal } from "../../../tools/cosa/scope";
import { REPO, cleanup, frozenRepo, git, put } from "./fixture";

afterAll(cleanup);

const POLICY = stringify({
  protected: ["cosa/packages/**"],
  freeze_allow: ["cosa/packages/**"],
  principal: {
    write: ["docs/**", "apps/web/public/**", "contracts/**"],
    ask: ["apps/**", "cosa/roles/**", ".github/**"],
  },
});

/** Repositorio con la política de prueba en la base; devuelve [root, base]. */
function repo(): [string, string] {
  const root = frozenRepo();
  put(root, "cosa/policy.yaml", POLICY);
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "política con principal");
  return [root, git(root, "rev-parse", "HEAD")];
}
function change(root: string, files: Record<string, string>) {
  for (const [path, text] of Object.entries(files)) put(root, path, text);
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "cambio");
}

describe("contract.herramienta.alcance.principal", () => {
  test("rutas libres: conforme, write gana sobre ask", () => {
    const [root, base] = repo();
    change(root, { "docs/a.md": "a\n", "apps/web/public/i.html": "i\n" });
    const r = scopePrincipal(root, base);
    expect(r.ok).toBe(true);
    expect(r.lines).toContain("  ok   apps/web/public/i.html");
    expect(r.lines).toContain("  ok   docs/a.md");
    expect(r.lines.at(-1)).toBe("Alcance del agente principal conforme.");
  });

  test("gobierno sin aprobación falla; con aprobación pasa", () => {
    const [root, base] = repo();
    change(root, { "cosa/roles/r.md": "r\n", "docs/a.md": "a\n" });
    const sin = scopePrincipal(root, base);
    expect(sin.ok).toBe(false);
    expect(sin.lines).toContain("FALLA  cosa/roles/r.md  (gobierno: requiere aprobación de la persona)");
    const con = scopePrincipal(root, base, "HEAD", { governanceApproved: true });
    expect(con.ok).toBe(true);
    expect(con.lines).toContain("  gob  cosa/roles/r.md");
    expect(con.lines).toContain("  ok   docs/a.md");
  });

  test("rutas del implementador fallan siempre", () => {
    const [root, base] = repo();
    change(root, { "tools/cosa/x.ts": "x\n", "src/b.txt": "b\n" });
    const r = scopePrincipal(root, base, "HEAD", { governanceApproved: true });
    expect(r.ok).toBe(false);
    expect(r.lines).toContain("FALLA  tools/cosa/x.ts  (del implementador: va en un paquete)");
    expect(r.lines).toContain("FALLA  src/b.txt  (del implementador: va en un paquete)");
  });

  test("sin cambios, base inexistente y base que no es ancestro", () => {
    const [root, base] = repo();
    const vacio = scopePrincipal(root, base);
    expect(vacio.ok).toBe(true);
    expect(vacio.lines.at(-1)).toBe("Sin cambios respecto de la base.");

    const noExiste = scopePrincipal(root, "no-existe");
    expect(noExiste.ok).toBe(false);
    expect(noExiste.lines).toContain("FALLA  La revisión no-existe no existe");

    change(root, { "docs/a.md": "a\n" });
    const head = git(root, "rev-parse", "HEAD");
    const invertido = scopePrincipal(root, head, base);
    expect(invertido.ok).toBe(false);
    expect(invertido.lines).toContain(`FALLA  ${head} no es ancestro de ${base}`);
  });

  test("la CLI expone el modo y sale con 0 o 1", () => {
    const [root, base] = repo();
    change(root, { "docs/a.md": "a\n" });
    const cli = (...args: string[]) =>
      spawnSync("bun", [`${REPO}/tools/cosa/cli.ts`, "scope", "--principal", "--base", base, ...args], {
        cwd: root, encoding: "utf8", env: { ...process.env, COSA_ROOT: root },
      });
    const ok = cli();
    expect(ok.status).toBe(0);
    expect(ok.stdout).toContain("  ok   docs/a.md");

    change(root, { "cosa/roles/r.md": "r\n" });
    expect(cli().status).toBe(1);
    expect(cli("--gobierno-aprobado").status).toBe(0);
  });
});
