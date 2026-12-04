// ORÁCULO PROTEGIDO de contract.herramienta.verificar.sin_ci.
// La falta de CI remoto no debe dejar el dictamen en pendiente: el verificador recibe
// los resultados de los controles y una regla explícita que los vale como CI.
import { afterAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import { readText } from "../../../tools/cosa/model";
import { verify } from "../../../tools/cosa/verify";
import { cleanup, frozenRepo, git, put, scripted } from "./fixture";

afterAll(cleanup);

const REPO = join(import.meta.dir, "../../..");
const SENTENCE = "Si no hay CI publicado para el commit, los controles que ejecuta `cosa verify` valen como su resultado.";

function candidate(): string {
  const root = frozenRepo();
  put(root, "src/a.txt", "hola\n");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "parche");
  return root;
}

describe("contract.herramienta.verificar.sin_ci", () => {
  test("la instrucción lista cada control del paquete con su resultado, en orden", () => {
    const root = candidate();
    const runner = scripted(() => ({ output: "DICTAMEN: favorable" }));
    expect(verify(root, "X-1", { runner }).verdict).toBe("favorable");
    const lines = runner.requests[0]!.prompt.split("\n");
    const scope = lines.indexOf("- scope: aprobado");
    const contenido = lines.indexOf("- contenido: aprobado");
    expect(scope).toBeGreaterThanOrEqual(0);
    expect(contenido).toBe(scope + 1);
  });

  test("la instrucción nombra el commit candidato y dice que los controles valen como CI", () => {
    const root = candidate();
    const runner = scripted(() => ({ output: "DICTAMEN: favorable" }));
    verify(root, "X-1", { runner });
    const prompt = runner.requests[0]!.prompt;
    expect(prompt).toContain(git(root, "rev-parse", "HEAD"));
    expect(prompt).toContain(SENTENCE);
  });

  test("el rol del verificador contiene la misma regla", () => {
    expect(readText(REPO, "cosa/roles/verificador.md")).toContain(SENTENCE);
  });
});
