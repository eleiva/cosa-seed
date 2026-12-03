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

  // Casos del paquete COT-014. El descuento se fija con un proveedor sustituto.
  test.each([
    { subtotal: 1000, discount: 250, returns: 750 },
    { subtotal: 1000, discount: 1000, returns: 0 },
    { subtotal: 1000, discount: 0, returns: 1000 },
  ])("COT-014 $subtotal − $discount = $returns", ({ subtotal, discount, returns }) => {
    expect(calcularTotal({ subtotal }, () => discount)).toBe(returns);
  });

  test.each([
    { subtotal: 1000, discount: 1001 },
    { subtotal: 1000, discount: -1 },
  ])("COT-014 descuento $discount sobre $subtotal es inválido", ({ subtotal, discount }) => {
    expect(codigoDe(() => calcularTotal({ subtotal }, () => discount))).toBe("DESCUENTO_INVALIDO");
  });
});
