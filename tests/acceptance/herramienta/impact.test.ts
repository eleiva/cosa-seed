// ORÁCULO PROTEGIDO de contract.herramienta.impacto.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse, stringify } from "yaml";
import { impact } from "../../../tools/cosa/impact";
import { readText, type Manifest } from "../../../tools/cosa/model";

const REPO = join(import.meta.dir, "../../..");
const temps: string[] = [];
afterAll(() => temps.forEach((t) => rmSync(t, { recursive: true, force: true })));

/** Repositorio con un dominio `d` cuyas capacidades y dependencias se dan como { capacidad: [destinos] }. */
function graph(deps: Record<string, string[]>): string {
  const root = mkdtempSync(join(tmpdir(), "cosa-impact-"));
  temps.push(root);
  mkdirSync(join(root, "cosa"));
  mkdirSync(join(root, "manifests"));
  writeFileSync(join(root, "cosa/index.yaml"), stringify({
    cosa: "0.1", system: "prueba", domains: [{ id: "d", responsibility: "d", manifest: "manifests/d.yaml" }],
  }));
  writeFileSync(join(root, "manifests/d.yaml"), stringify({
    id: "d", parent: null, owner: "equipo", purpose: "d", excludes: [], roots: ["src/d"],
    capabilities: Object.entries(deps).map(([name, targets]) => ({
      id: `d.${name}`, summary: name, visibility: "public", entrypoint: `src/d/${name}.ts`,
      contract: `contracts/d/${name}.md`, checks: ["c"],
      dependencies: targets.map((t) => ({ target: `d.${t}`, kind: "call", reason: "prueba" })),
    })),
  }));
  return root;
}

describe("contract.herramienta.impacto", () => {
  test("consumidores directos y transitivos en los dominios de ejemplo", () => {
    const r = impact(REPO, "promociones.calcular_descuento");
    expect(r.ok).toBe(true);
    expect(r.consumers).toEqual([
      { capability: "pedidos.cotizacion.calcular_total", distance: 1, via: "promociones.calcular_descuento" },
      { capability: "pedidos.confirmacion.confirmar", distance: 2, via: "pedidos.cotizacion.calcular_total" },
    ]);
    const text = r.lines.join("\n");
    expect(text).toContain("pedidos.cotizacion.calcular_total");
    expect(text).toContain("contracts/pedidos/calcular_total.md");
    expect(text).toContain("contracts/pedidos/confirmar.md");
  });

  test("una capacidad sin consumidores es un resultado válido", () => {
    const r = impact(REPO, "pedidos.confirmacion.confirmar");
    expect(r.ok).toBe(true);
    expect(r.consumers).toEqual([]);
    expect(r.lines.length).toBeGreaterThan(0);
  });

  test("una capacidad desconocida no es un error de ejecución", () => {
    const r = impact(REPO, "no.existe");
    expect(r.ok).toBe(false);
    expect(r.consumers).toEqual([]);
    expect(r.lines.length).toBeGreaterThan(0);
  });

  test("en un rombo cada consumidor aparece una vez, con distancia mínima y via alfabético", () => {
    // b y c dependen de a; e depende de c y de b; f depende de e y también directamente de a.
    const root = graph({ a: [], c: ["a"], b: ["a"], e: ["c", "b"], f: ["e", "a"] });
    expect(impact(root, "d.a").consumers).toEqual([
      { capability: "d.b", distance: 1, via: "d.a" },
      { capability: "d.c", distance: 1, via: "d.a" },
      { capability: "d.f", distance: 1, via: "d.a" },
      { capability: "d.e", distance: 2, via: "d.b" },
    ]);
  });

  test("termina con dependencias cíclicas y no se incluye a sí misma", () => {
    const root = graph({ x: ["z"], y: ["x"], z: ["y"] });
    expect(impact(root, "d.x").consumers).toEqual([
      { capability: "d.y", distance: 1, via: "d.x" },
      { capability: "d.z", distance: 2, via: "d.y" },
    ]);
  });

  test("la CLI ejerce el mismo punto de entrada", () => {
    const cli = (...args: string[]) => spawnSync("bun", [join(REPO, "tools/cosa/cli.ts"), ...args], { cwd: REPO, encoding: "utf8" });
    const ok = cli("impact", "promociones.calcular_descuento");
    expect(ok.status).toBe(0);
    expect(ok.stdout).toContain("pedidos.confirmacion.confirmar");
    expect(cli("impact", "no.existe").status).toBe(1);
    expect(cli("impact").status).toBe(1);
    expect(cli("help").stdout).toContain("cosa impact");
  });

  test("la capacidad queda declarada en el manifiesto de la herramienta", () => {
    const manifest = parse(readText(REPO, "manifests/herramienta.yaml")) as Manifest;
    expect(manifest.capabilities.find((c) => c.id === "herramienta.analizar_impacto")).toMatchObject({
      visibility: "public",
      entrypoint: "tools/cosa/impact.ts",
      contract: "contracts/herramienta/analizar_impacto.md",
      checks: ["contract.herramienta.impacto"],
      dependencies: [],
    });
  });
});
