// ORÁCULO PROTEGIDO de contract.herramienta.alcance. El control de alcance no depende de git: estas pruebas usan un historial en memoria.
import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { stringify } from "yaml";
import { scope } from "../../../tools/cosa/scope";
import type { Vcs } from "../../../tools/cosa/vcs";

type Tree = Record<string, string>;
const PKG = "cosa/packages/X-1.yaml";
const paquete = stringify({ id: "X-1", base_commit: "r0", write_allowlist: ["src/a.ts", "tests/unit/a.test.ts"] });

/** Historial lineal en memoria: la revisión i se llama `r<i>`. */
function memoryVcs(history: Tree[]): Vcs {
  const at = (rev: string) => history[Number(rev.slice(1))];
  return {
    resolve: (ref) => (ref === "HEAD" ? `r${history.length - 1}` : at(ref) ? ref : undefined),
    revisionsAfter: (base, head) => {
      const b = Number(base.slice(1)), h = Number(head.slice(1));
      return b > h ? undefined : history.slice(b + 1, h + 1).map((_, i) => `r${b + 1 + i}`);
    },
    changedPaths: (from, to) => {
      const a = at(from)!, b = at(to)!;
      return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((p) => a[p] !== b[p]).sort();
    },
    readAt: (rev, path) => at(rev)?.[path],
    trackedFiles: () => Object.keys(history.at(-1)!),
    isClean: () => true,
    commitAll: () => { throw new Error("sin uso"); },
    materialize: () => false,
    dispose: () => {},
  };
}

const temps: string[] = [];
afterAll(() => temps.forEach((t) => rmSync(t, { recursive: true, force: true })));

function run(history: Tree[]) {
  const root = mkdtempSync(join(tmpdir(), "cosa-scope-"));
  temps.push(root);
  const put = (rel: string, text: string) => {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text);
  };
  put("cosa/policy.yaml", stringify({
    protected: ["tests/acceptance/**", "cosa/packages/**"],
    freeze_allow: ["cosa/packages/**", "tests/acceptance/**"],
  }));
  put(PKG, paquete);
  return scope(root, "X-1", "HEAD", memoryVcs(history));
}

const base: Tree = { "src/a.ts": "1", "src/b.ts": "1", "tests/acceptance/a.test.ts": "1" };
const congelado: Tree = { ...base, [PKG]: paquete, "tests/acceptance/a.test.ts": "2" };

describe("cosa scope sin git", () => {
  test("paquete congelado sin parche", () => {
    const r = run([base, congelado]);
    expect(r.ok).toBe(true);
    expect(r.lines.at(-1)).toContain("sin parche");
  });

  test("parche dentro de write_allowlist", () => {
    const r = run([base, congelado, { ...congelado, "src/a.ts": "2", "tests/unit/a.test.ts": "1" }]);
    expect(r.ok).toBe(true);
    expect(r.lines.at(-1)).toBe("Alcance conforme.");
  });

  test("rechaza una ruta fuera de write_allowlist", () => {
    const r = run([base, congelado, { ...congelado, "src/b.ts": "2" }]);
    expect(r.ok).toBe(false);
    expect(r.lines.join("\n")).toContain("src/b.ts  (fuera de write_allowlist)");
  });

  test("rechaza que el parche toque el oráculo o el paquete", () => {
    const r = run([base, congelado, { ...congelado, "tests/acceptance/a.test.ts": "3", [PKG]: paquete + "#" }]);
    expect(r.ok).toBe(false);
    expect(r.lines.filter((l) => l.includes("ruta protegida")).length).toBe(2);
  });

  test("rechaza un congelamiento que toca código", () => {
    const r = run([base, { ...congelado, "src/a.ts": "2" }]);
    expect(r.ok).toBe(false);
    expect(r.lines.at(-1)).toContain("fuera de freeze_allow: src/a.ts");
  });

  test("rechaza si la primera revisión después de la base no congela el paquete", () => {
    const r = run([base, { ...base, "src/a.ts": "2" }, congelado]);
    expect(r.ok).toBe(false);
    expect(r.lines.at(-1)).toContain("debe congelar");
  });

  test("rechaza una base que no existe", () => {
    expect(run([]).ok).toBe(false);
  });
});
