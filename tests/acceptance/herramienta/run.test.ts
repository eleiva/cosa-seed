// ORÁCULO PROTEGIDO de contract.herramienta.ejecutar.
import { afterAll, describe, expect, test } from "bun:test";
import { chmodSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { readEvidence } from "../../../tools/cosa/controls";
import { run } from "../../../tools/cosa/run";
import { fxRunner } from "../../../tools/cosa/runner";
import { cleanup, frozenRepo, git, put, scripted } from "./fixture";

afterAll(cleanup);

describe("contract.herramienta.ejecutar", () => {
  test("un parche correcto queda listo para verificar en el primer intento", () => {
    const root = frozenRepo();
    const runner = scripted((r) => put(r.cwd, "src/a.txt", "hola\n"));
    const result = run(root, "X-1", { runner, model: "m" });
    expect(result.decision).toBe("verificar");
    expect(runner.requests).toHaveLength(1);
    expect(runner.requests[0]!.model).toBe("m");
    expect(git(root, "log", "-1", "--format=%s")).toBe("X-1: intento 1 del implementador");
    const [evidence] = readEvidence(root, "X-1");
    expect(evidence).toMatchObject({
      package: "X-1", attempt: 1, role: "implementador", next_decision: "verificar",
      candidate_commit: git(root, "rev-parse", "HEAD"), tokens: { input: 10, output: 5 }, cost_usd: null,
      controls: { scope: { result: "aprobado" }, contenido: { result: "aprobado" } },
    });
    expect(git(root, "status", "--porcelain")).toBe(""); // la evidencia no ensucia el repositorio
  });

  test("un control fallido vuelve al implementador con la evidencia", () => {
    const root = frozenRepo();
    const runner = scripted(
      (r) => put(r.cwd, "src/a.txt", "chau\n"),
      (r) => put(r.cwd, "src/a.txt", "hola\n"),
    );
    expect(run(root, "X-1", { runner }).decision).toBe("verificar");
    expect(runner.requests[0]!.prompt).not.toContain("REPARACIÓN");
    expect(runner.requests[1]!.prompt).toContain("REPARACIÓN");
    expect(runner.requests[1]!.prompt).toContain("Control fallido: contenido");
    expect(readEvidence(root, "X-1").map((e) => e.next_decision)).toEqual(["reparar", "verificar"]);
  });

  test("un parche fuera de write_allowlist no aprueba el control de alcance", () => {
    const root = frozenRepo();
    const runner = scripted(
      (r) => { put(r.cwd, "src/a.txt", "hola\n"); put(r.cwd, "src/b.txt", "extra\n"); },
      (r) => rmSync(join(r.cwd, "src/b.txt")),
    );
    expect(run(root, "X-1", { runner }).decision).toBe("verificar");
    expect(readEvidence(root, "X-1")[0]!.controls).toMatchObject({ scope: { result: "fallido" }, contenido: { result: "aprobado" } });
    expect(runner.requests[1]!.prompt).toContain("fuera de write_allowlist");
  });

  test("la misma causa después de una reparación se escala", () => {
    const root = frozenRepo();
    const runner = scripted(
      (r) => put(r.cwd, "src/a.txt", "chau\n"),
      (r) => put(r.cwd, "src/a.txt", "adiós\n"),
    );
    const result = run(root, "X-1", { runner });
    expect(result.decision).toBe("escalar");
    expect(result.lines.at(-1)).toContain("la misma causa (contenido)");
    expect(runner.requests).toHaveLength(2); // no gasta el tercer intento
  });

  test("el presupuesto de intentos es del paquete y sobrevive entre invocaciones", () => {
    const root = frozenRepo(1);
    const first = scripted((r) => put(r.cwd, "src/a.txt", "chau\n"));
    expect(run(root, "X-1", { runner: first }).decision).toBe("escalar");
    expect(readEvidence(root, "X-1")[0]).toMatchObject({ next_decision: "escalar", limits_reached: ["intentos"] });
    const second = scripted();
    expect(run(root, "X-1", { runner: second }).decision).toBe("escalar");
    expect(second.requests).toHaveLength(0);
  });

  test("un fallo del runtime sin cambios no consume intentos", () => {
    const root = frozenRepo();
    const runner = scripted(() => ({ ok: false, error: "MissingCredentials" }));
    const result = run(root, "X-1", { runner });
    expect(result.decision).toBe("bloqueado");
    expect(result.lines.at(-1)).toContain("MissingCredentials");
    expect(readEvidence(root, "X-1")).toHaveLength(0);
  });

  test("no arranca con el árbol sucio ni sin paquete congelado", () => {
    const root = frozenRepo();
    put(root, "src/a.txt", "a medias\n");
    expect(run(root, "X-1", { runner: scripted() }).decision).toBe("bloqueado");
    expect(run(root, "NO-1", { runner: scripted() }).decision).toBe("bloqueado");
  });
});

describe("adaptador de fx", () => {
  // Un ejecutable que imita la salida documentada de `fx ask --json` y registra cómo fue llamado.
  function fakeFx(json: string, exit = 0): { bin: string; dir: string } {
    const dir = frozenRepo();
    put(dir, "fx", `#!/bin/sh\nprintf '%s\\n' "$*" > "${dir}/args.txt"\ncat > "${dir}/stdin.txt"\necho "progreso" >&2\necho '${json}'\nexit ${exit}\n`);
    chmodSync(join(dir, "fx"), 0o755);
    return { bin: join(dir, "fx"), dir };
  }

  test("pasa la instrucción por stdin, pide JSON sin guardar la sesión y lee el resultado", () => {
    const { bin, dir } = fakeFx('{"output":"o","final_output":"listo","exit_code":0,"model":"m-real","resolved_provider":null,"session_id":"abc","steps":3,"tool_calls":[{"name":"read_file","status":"success"}],"usage":{"input_tokens":120,"output_tokens":30},"notices":[]}');
    const r = fxRunner(bin).run({ cwd: dir, prompt: "hacé algo", model: "m", timeoutMs: 10_000 });
    expect(r).toMatchObject({ ok: true, output: "listo", model: "m-real", session: "abc", steps: 3, toolCalls: 1, tokens: { input: 120, output: 30 }, costUsd: null });
    expect(readFileSync(join(dir, "args.txt"), "utf8").trim()).toBe("ask --json --no-save --permission-mode auto --model m");
    expect(readFileSync(join(dir, "stdin.txt"), "utf8")).toBe("hacé algo");
  });

  test("informa el error del runtime y la falta del ejecutable", () => {
    const { bin, dir } = fakeFx('{"output":"","final_output":"","exit_code":1,"model":"","resolved_provider":null,"session_id":"","steps":0,"tool_calls":[],"usage":{"input_tokens":null,"output_tokens":null},"error":"MissingCredentials","notices":[]}', 1);
    expect(fxRunner(bin).run({ cwd: dir, prompt: "x", timeoutMs: 10_000 })).toMatchObject({ ok: false, error: "MissingCredentials", tokens: { input: null, output: null } });
    const missing = fxRunner(join(dir, "no-existe")).run({ cwd: dir, prompt: "x", timeoutMs: 10_000 });
    expect(missing.ok).toBe(false);
    expect(missing.error).toContain("No se encontró");
  });
});
