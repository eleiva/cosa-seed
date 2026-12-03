// ORÁCULO PROTEGIDO de contract.confirmacion.confirmar.
import { describe, expect, test } from "bun:test";
import { confirmar } from "../../../../src/pedidos/confirmacion/confirmar";
import { calcularTotal } from "../../../../src/pedidos/cotizacion/total";

describe("contract.confirmacion.confirmar", () => {
  test("confirma con el total de la cotización", () => {
    const entrada = { subtotal: 1000 };
    expect(confirmar(entrada)).toEqual({ estado: "confirmado", total: calcularTotal(entrada) });
  });

  test("propaga los errores de la cotización", () => {
    expect(() => confirmar({ subtotal: -1 })).toThrow("SUBTOTAL_INVALIDO");
  });
});
