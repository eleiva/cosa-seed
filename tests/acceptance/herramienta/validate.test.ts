// ORÁCULO PROTEGIDO de contract.herramienta.validar. Pruebas sobre repositorios mínimos creados en un directorio temporal.
import { afterAll, describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { stringify } from "yaml";
import { validate } from "../../../tools/cosa/validate";

const REPO = join(import.meta.dir, "../../..");
const temps: string[] = [];
afterAll(() => temps.forEach((t) => rmSync(t, { recursive: true, force: true })));

interface Dom { id: string; parent?: string; deps?: string[]; visibility?: string; imports?: string[] }

/** Crea un repositorio con un dominio por entrada; cada uno expone la capacidad `<id>.hacer`. */
function fixture(doms: Dom[], extra: Record<string, string> = {}): string {
  const root = mkdtempSync(join(tmpdir(), "cosa-"));
  temps.push(root);
  const put = (rel: string, text: string) => {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text);
  };
  cpSync(join(REPO, "cosa/schemas"), join(root, "cosa/schemas"), { recursive: true });
  const dir = (id: string) => `src/${id.replaceAll(".", "/")}`;
  put("cosa/index.yaml", stringify({
    cosa: "0.1", system: "prueba",
    domains: doms.map((d) => ({ id: d.id, responsibility: d.id, manifest: `manifests/${d.id}.yaml` })),
  }));
  put("cosa/checks.yaml", stringify({ checks: { c: { kind: "acceptance", command: "true" } } }));
  put("cosa/policy.yaml", stringify({ protected: ["tests/acceptance/**"], freeze_allow: ["cosa/packages/**"] }));
  put("cosa/budgets.yaml", stringify({ profiles: {} }));
  put("cosa/exceptions.yaml", stringify({ exceptions: [] }));
  put("contrato.md", "# contrato");
  for (const d of doms) {
    put(`${dir(d.id)}/hacer.ts`, (d.imports ?? []).map((i) => `import "${i}";`).join("\n") + "\nexport const hacer = 1;\n");
    put(`manifests/${d.id}.yaml`, stringify({
      id: d.id, parent: d.parent ?? null, owner: "equipo", purpose: d.id, excludes: [], roots: [dir(d.id)],
      capabilities: [{
        id: `${d.id}.hacer`, summary: "hace", visibility: d.visibility ?? "public",
        entrypoint: `${dir(d.id)}/hacer.ts`, contract: "contrato.md", checks: ["c"],
        dependencies: (d.deps ?? []).map((t) => ({ target: `${t}.hacer`, kind: "call", reason: "prueba" })),
      }],
    }));
  }
  for (const [rel, text] of Object.entries(extra)) put(rel, text);
  return root;
}

const rules = (root: string, today?: Date) => validate(root, today).filter((f) => f.level === "error").map((f) => f.rule);

describe("cosa validate", () => {
  test("la semilla es conforme y sin avisos", () => {
    expect(validate(REPO)).toEqual([]);
  });

  test("acepta un cruce declarado hacia un punto de entrada público", () => {
    expect(rules(fixture([{ id: "a", deps: ["b"], imports: ["../b/hacer"] }, { id: "b" }]))).toEqual([]);
  });

  test("detecta un import entre dominios que no está declarado", () => {
    expect(rules(fixture([{ id: "a", imports: ["../b/hacer"] }, { id: "b" }]))).toEqual(["undeclared-crossing"]);
  });

  test("detecta un import a un archivo interno de otro dominio", () => {
    const root = fixture([{ id: "a", deps: ["b"], imports: ["../b/hacer", "../b/interno"] }, { id: "b" }], {
      "src/b/interno.ts": "export const x = 1;\n",
    });
    expect(rules(root)).toEqual(["private-crossing"]);
  });

  test("detecta una dependencia declarada hacia una capacidad interna ajena", () => {
    expect(rules(fixture([{ id: "a", deps: ["b"] }, { id: "b", visibility: "internal" }]))).toContain("private-crossing");
  });

  test("detecta un ciclo entre dominios hermanos", () => {
    expect(rules(fixture([{ id: "a", deps: ["b"] }, { id: "b", deps: ["a"] }]))).toEqual(["cycle"]);
  });

  test("eleva las dependencias de subdominios al nivel de sus ancestros hermanos", () => {
    const root = fixture([
      { id: "a" }, { id: "a.x", parent: "a", deps: ["b.y"] },
      { id: "b" }, { id: "b.y", parent: "b", deps: ["a.x"] },
    ]);
    expect(rules(root)).toEqual(["cycle"]);
  });

  test("una excepción vigente tolera la infracción y una vencida bloquea", () => {
    const exc = stringify({ exceptions: [{
      id: "EXC-1", rule: "undeclared-crossing", from: "src/a", to: "src/b",
      owner: "equipo", expires: "2030-01-01", reason: "heredado",
    }] });
    const root = fixture([{ id: "a", imports: ["../b/hacer"] }, { id: "b" }], { "cosa/exceptions.yaml": exc });
    expect(rules(root, new Date("2029-06-01"))).toEqual([]);
    expect(rules(root, new Date("2030-06-01"))).toEqual(["expired-exception", "undeclared-crossing"]);
  });

  test("rechaza referencias que no resuelven", () => {
    const root = fixture([{ id: "a", deps: ["fantasma"] }]);
    expect(rules(root)).toEqual(["unresolved-dependency"]);
  });
});
