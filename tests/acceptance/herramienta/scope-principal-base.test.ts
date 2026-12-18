// ORÁCULO PROTEGIDO de contract.herramienta.alcance.principal.base.
// La política que controla una rama del agente principal es la de la revisión base:
// la rama no puede ampliar las reglas que la controlan, ni en un commit ni en el árbol de trabajo.
import { afterAll, describe, expect, test } from "bun:test";
import { stringify } from "yaml";
import { scopePrincipal } from "../../../tools/cosa/scope";
import { cleanup, frozenRepo, git, put } from "./fixture";

afterAll(cleanup);

const policy = (write: string[]) => stringify({
  protected: ["cosa/packages/**"],
  freeze_allow: ["cosa/packages/**"],
  principal: { write, ask: ["cosa/**", ".github/**"] },
});
const BASE_POLICY = policy(["docs/**"]);
const WIDER_POLICY = policy(["docs/**", "cosa/roles/**", "cosa/policy.yaml"]);
const GOV = "FALLA  cosa/roles/r.md  (gobierno: requiere aprobación de la persona)";

function commit(root: string, files: Record<string, string>, message = "cambio") {
  for (const [path, text] of Object.entries(files)) put(root, path, text);
  git(root, "add", ...Object.keys(files));
  git(root, "commit", "-q", "-m", message);
}
/** Repositorio cuya base tiene la política BASE_POLICY; devuelve [root, base]. */
function repo(): [string, string] {
  const root = frozenRepo();
  commit(root, { "cosa/policy.yaml": BASE_POLICY }, "política de la base");
  return [root, git(root, "rev-parse", "HEAD")];
}

describe("contract.herramienta.alcance.principal.base", () => {
  test("una rama que amplía su propia política se controla con la de la base", () => {
    const [root, base] = repo();
    commit(root, { "cosa/policy.yaml": WIDER_POLICY, "cosa/roles/r.md": "r\n" });
    const r = scopePrincipal(root, base);
    expect(r.ok).toBe(false);
    expect(r.lines).toContain(GOV);
    expect(r.lines).toContain("FALLA  cosa/policy.yaml  (gobierno: requiere aprobación de la persona)");
  });

  test("una política distinta en el árbol de trabajo no cuenta", () => {
    const [root, base] = repo();
    commit(root, { "cosa/roles/r.md": "r\n", "docs/a.md": "a\n" });
    put(root, "cosa/policy.yaml", WIDER_POLICY); // sin commitear
    const r = scopePrincipal(root, base);
    expect(r.ok).toBe(false);
    expect(r.lines).toContain(GOV);
    expect(r.lines).toContain("  ok   docs/a.md");
  });

  test("una base sin sección principal falla con su mensaje", () => {
    const root = frozenRepo(); // su política no tiene sección principal
    const base = git(root, "rev-parse", "HEAD");
    put(root, "cosa/policy.yaml", WIDER_POLICY); // el árbol de trabajo sí la tiene
    commit(root, { "docs/a.md": "a\n" });
    const r = scopePrincipal(root, base);
    expect(r.ok).toBe(false);
    expect(r.lines).toEqual([`FALLA  La revisión ${base} no tiene la sección principal de cosa/policy.yaml`]);
  });
});
