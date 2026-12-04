// ORÁCULO PROTEGIDO de contract.herramienta.secretos.
import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { secrets } from "../../../tools/cosa/secrets";
import type { Vcs } from "../../../tools/cosa/vcs";

const temps: string[] = [];
afterAll(() => temps.forEach((t) => rmSync(t, { recursive: true, force: true })));

function scan(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "cosa-secrets-"));
  temps.push(root);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(root, name), text);
  const vcs = { trackedFiles: () => Object.keys(files) } as unknown as Vcs;
  return secrets(root, vcs);
}

// Los valores se arman por partes para que este archivo no contenga un secreto literal.
const aws = "AKIA" + "ABCDEFGHIJKLMNOP";
const pem = "-----BEGIN " + "PRIVATE KEY-----";

describe("contract.herramienta.secretos", () => {
  test("un repositorio sin secretos aprueba", () => {
    const r = scan({ "a.txt": "hola", "b.ts": "export const x = 1;" });
    expect(r.ok).toBe(true);
    expect(r.lines[0]).toContain("2 archivos");
  });

  test("detecta una clave de acceso y una clave privada, indicando el archivo", () => {
    const r = scan({ "config.env": `KEY=${aws}`, "id.pem": pem, "ok.txt": "nada" });
    expect(r.ok).toBe(false);
    expect(r.lines).toEqual(["FALLA  config.env: posible clave de acceso AWS", "FALLA  id.pem: posible clave privada"]);
  });
});
