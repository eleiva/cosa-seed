// ORÁCULO PROTEGIDO de contract.herramienta.verificar.sin_parche.
// Verificar el congelamiento no tiene sentido: no hay parche. cosa verify debe decirlo y
// terminar en pendiente, sin ejecutar controles, sin consultar al agente y sin escribir evidencia.
import { afterAll, describe, expect, test } from "bun:test";
import { readEvidence } from "../../../tools/cosa/controls";
import { verify } from "../../../tools/cosa/verify";
import { cleanup, frozenRepo, git, put, scripted } from "./fixture";

afterAll(cleanup);

const MESSAGE = "No hay candidato para verificar: X-1 está congelado y todavía no tiene parche.";

describe("contract.herramienta.verificar.sin_parche", () => {
  test("sobre el congelamiento: pendiente, mensaje, sin agente ni evidencia", () => {
    const root = frozenRepo(); // HEAD es el commit de congelamiento
    const runner = scripted(() => ({ output: "DICTAMEN: favorable" }));
    const result = verify(root, "X-1", { runner });
    expect(result.verdict).toBe("pendiente");
    expect(result.ok).toBe(false);
    expect(result.lines).toContain(MESSAGE);
    expect(result.lines.join("\n")).not.toContain("scope"); // no corrió controles
    expect(runner.requests).toHaveLength(0);
    expect(readEvidence(root, "X-1")).toHaveLength(0);
    expect(git(root, "worktree", "list").split("\n")).toHaveLength(1);
  });

  test("--head apuntando al congelamiento se trata igual aunque exista un parche después", () => {
    const root = frozenRepo();
    const freeze = git(root, "rev-parse", "HEAD");
    put(root, "src/a.txt", "hola\n");
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", "parche");
    const runner = scripted(() => ({ output: "DICTAMEN: favorable" }));
    const result = verify(root, "X-1", { runner, head: freeze });
    expect(result.verdict).toBe("pendiente");
    expect(result.lines).toContain(MESSAGE);
    expect(runner.requests).toHaveLength(0);
    expect(readEvidence(root, "X-1")).toHaveLength(0);
  });

  test("con un parche, sigue el flujo habitual", () => {
    const root = frozenRepo();
    put(root, "src/a.txt", "hola\n");
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", "parche");
    const runner = scripted(() => ({ output: "DICTAMEN: favorable" }));
    const result = verify(root, "X-1", { runner });
    expect(result.verdict).toBe("favorable");
    expect(result.lines).not.toContain(MESSAGE);
    expect(runner.requests).toHaveLength(1);
    expect(readEvidence(root, "X-1")).toHaveLength(1);
  });
});
