// Prueba de trabajo EDITABLE por el implementador (no es el oráculo).
import { expect, test } from "bun:test";
import { calcularTotal } from "../../../../src/pedidos/cotizacion/total";

test("sin código promocional el total es el subtotal", () => {
  expect(calcularTotal({ subtotal: 1000 })).toBe(1000);
});
