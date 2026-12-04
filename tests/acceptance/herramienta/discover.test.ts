// ORÁCULO PROTEGIDO de contract.herramienta.descubrir. Usa los dominios de ejemplo de la semilla.
import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { context, find, tree } from "../../../tools/cosa/discover";

const REPO = join(import.meta.dir, "../../..");

describe("contract.herramienta.descubrir", () => {
  test("tree muestra dominios, subdominios y capacidades con su visibilidad", () => {
    const out = tree(REPO).lines.join("\n");
    expect(out).toContain("pedidos.cotizacion.calcular_total [public]");
    expect(out).toContain("promociones.calcular_descuento [public]");
  });

  test("find ordena candidatos, avisa exclusiones y deja el registro de la búsqueda", () => {
    const r = find(REPO, ["descuento"]);
    expect(r.ok).toBe(true);
    expect(r.lines[1]).toStartWith("promociones.calcular_descuento");
    expect(r.lines.join("\n")).toContain("pedidos.cotizacion excluye explícitamente: definir reglas de descuento");
    expect(r.lines.join("\n")).toContain("terms: [descuento]");
  });

  test("find ignora mayúsculas y acentos, y exige al menos un término", () => {
    expect(find(REPO, ["COTIZACIÓN"]).lines.join("\n")).toContain("pedidos.cotizacion.calcular_total");
    expect(find(REPO, []).ok).toBe(false);
  });

  test("context de una capacidad sigue el orden del descubrimiento progresivo", () => {
    const r = context(REPO, "pedidos.cotizacion.calcular_total");
    const at = (needle: string) => r.lines.findIndex((l) => l.includes(needle));
    const order = ["cosa/index.yaml", "manifests/pedidos-cotizacion.yaml", "contracts/pedidos/calcular_total.md",
      "contracts/promociones/calcular_descuento.md", "contracts/pedidos/confirmar.md", "src/pedidos/cotizacion/total.ts"].map(at);
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  test("context de un paquete compara el total con el límite del perfil", () => {
    const r = context(REPO, "COT-014");
    expect(r.ok).toBe(true);
    expect(r.lines.join("\n")).toContain("Límite de entrada del perfil: 12000 tokens → cabe");
  });

  test("context rechaza un identificador desconocido", () => {
    expect(context(REPO, "no.existe").ok).toBe(false);
  });
});
