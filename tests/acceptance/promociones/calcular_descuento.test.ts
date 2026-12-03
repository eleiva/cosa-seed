// ORÁCULO PROTEGIDO de contract.promociones.descuento.
import { describe, expect, test } from "bun:test";
import { calcularDescuento } from "../../../src/promociones/calcular_descuento";

describe("contract.promociones.descuento", () => {
  test("sin código no hay descuento", () => {
    expect(calcularDescuento({ subtotal: 1000 })).toBe(0);
  });

  test("un código desconocido no es un error", () => {
    expect(calcularDescuento({ subtotal: 1000, codigoPromocion: "NO_EXISTE" })).toBe(0);
  });

  test("BIENVENIDA10 descuenta el 10 % redondeado hacia abajo", () => {
    expect(calcularDescuento({ subtotal: 1000, codigoPromocion: "BIENVENIDA10" })).toBe(100);
    expect(calcularDescuento({ subtotal: 999, codigoPromocion: "BIENVENIDA10" })).toBe(99);
  });
});
