// ORÁCULO PROTEGIDO de contract.cotizacion.total.
// Solo cambia en el commit de congelamiento de un paquete (cosa/policy.yaml).
import { describe, expect, test } from "bun:test";
import { calcularTotal, ErrorCotizacion } from "../../../../src/pedidos/cotizacion/total";

function codigoDe(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof ErrorCotizacion) return e.codigo;
    throw e;
  }
  throw new Error("se esperaba un ErrorCotizacion");
}

describe("contract.cotizacion.total", () => {
  test("sin descuento devuelve el subtotal", () => {
    expect(calcularTotal({ subtotal: 1000 })).toBe(1000);
  });

  test.each([-1, 10.5, Number.NaN])("subtotal %p es inválido", (subtotal) => {
    expect(codigoDe(() => calcularTotal({ subtotal }))).toBe("SUBTOTAL_INVALIDO");
  });
});
