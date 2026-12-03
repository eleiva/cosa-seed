// Prueba de trabajo EDITABLE por el implementador (no es el oráculo).
import { expect, test } from "bun:test";
import { calcularTotal } from "../../../../src/pedidos/cotizacion/total";

test("sin código promocional el total es el subtotal", () => {
  expect(calcularTotal({ subtotal: 1000 })).toBe(1000);
});

test("usa la interfaz pública de promociones por defecto", () => {
  expect(calcularTotal({ subtotal: 1000, codigoPromocion: "BIENVENIDA10" })).toBe(900);
});

test("entrega la entrada completa al proveedor de descuento", () => {
  let recibida: unknown;
  calcularTotal({ subtotal: 500, codigoPromocion: "X" }, (entrada) => {
    recibida = entrada;
    return 0;
  });
  expect(recibida).toEqual({ subtotal: 500, codigoPromocion: "X" });
});
