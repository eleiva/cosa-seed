// ORÁCULO PROTEGIDO de contract.herramienta.verificar.
import { afterAll, describe, expect, test } from "bun:test";
import { parse } from "yaml";
import { readEvidence, runControls } from "../../../tools/cosa/controls";
import { readText, type Package } from "../../../tools/cosa/model";
import { parseVerdict, verify } from "../../../tools/cosa/verify";
import { cleanup, frozenRepo, git, put, scripted } from "./fixture";

afterAll(cleanup);

function candidate(change: (root: string) => void = (root) => put(root, "src/a.txt", "hola\n")): string {
  const root = frozenRepo();
  change(root);
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "parche");
  return root;
}
const says = (verdict: string) => scripted(() => ({ output: `Revisé el parche.\nDICTAMEN: ${verdict}` }));

describe("contract.herramienta.verificar", () => {
  test("controles aprobados y dictamen del agente favorable", () => {
    const root = candidate();
    const runner = says("favorable");
    const result = verify(root, "X-1", { runner });
    expect(result.verdict).toBe("favorable");
    expect(runner.requests[0]!.cwd).not.toBe(root); // sesión sobre un checkout limpio, no el árbol de trabajo
    expect(readEvidence(root, "X-1").at(-1)).toMatchObject({
      role: "verificador", verdict: "favorable", next_decision: "integrar", candidate_commit: git(root, "rev-parse", "HEAD"),
    });
    expect(git(root, "worktree", "list").split("\n")).toHaveLength(1); // no deja checkouts temporales
  });

  test("el dictamen del agente puede vetar un candidato con controles aprobados", () => {
    expect(verify(candidate(), "X-1", { runner: says("desfavorable") }).verdict).toBe("desfavorable");
    expect(verify(candidate(), "X-1", { runner: scripted(() => ({ output: "sin línea de dictamen" })) }).verdict).toBe("pendiente");
  });

  test("un control fallido es desfavorable y no consulta al agente", () => {
    const runner = scripted();
    const result = verify(candidate((root) => put(root, "src/a.txt", "chau\n")), "X-1", { runner });
    expect(result.verdict).toBe("desfavorable");
    expect(runner.requests).toHaveLength(0);
  });

  test("los controles usan la herramienta del congelamiento, no la del candidato", () => {
    // El parche cumple el oráculo, se sale del alcance y además anula su propio control de alcance.
    const root = candidate((r) => {
      put(r, "src/a.txt", "hola\n");
      put(r, "src/b.txt", "extra\n");
      put(r, "tools/cosa/alcance.sh", "exit 0\n");
    });
    const pkg = parse(readText(root, "cosa/packages/X-1.yaml")) as Package;
    // Evaluado con su propia herramienta, el candidato se aprueba a sí mismo...
    expect(runControls(root, pkg).every((c) => c.result === "aprobado")).toBe(true);
    // ...y la verificación independiente lo rechaza.
    const result = verify(root, "X-1", { runner: says("favorable") });
    expect(result.verdict).toBe("desfavorable");
    expect(result.lines.join("\n")).toContain("fallido         scope");
  });

  test("un verificador que modifica el checkout no emite dictamen válido", () => {
    const runner = scripted((r) => { put(r.cwd, "src/a.txt", "retocado\n"); return { output: "DICTAMEN: favorable" }; });
    expect(verify(candidate(), "X-1", { runner }).verdict).toBe("pendiente");
  });

  test("sin agente, los controles aprobados dejan el dictamen pendiente de una persona", () => {
    const runner = scripted();
    expect(verify(candidate(), "X-1", { runner, noAgent: true }).verdict).toBe("pendiente");
    expect(runner.requests).toHaveLength(0);
  });

  test("solo vale la última línea DICTAMEN bien formada", () => {
    expect(parseVerdict("DICTAMEN: desfavorable\n...\nDICTAMEN: favorable")).toBe("favorable");
    expect(parseVerdict("el dictamen es favorable")).toBe("pendiente");
    expect(parseVerdict("  dictamen: Pendiente  ")).toBe("pendiente");
  });
});
