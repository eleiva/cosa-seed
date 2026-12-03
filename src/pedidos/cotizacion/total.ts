// Capacidad: pedidos.cotizacion.calcular_total
// Contrato: contracts/pedidos/calcular_total.md
import { calcularDescuento } from "../../promociones/calcular_descuento";

export type CodigoErrorCotizacion = "SUBTOTAL_INVALIDO" | "DESCUENTO_INVALIDO";

export class ErrorCotizacion extends Error {
  constructor(public readonly codigo: CodigoErrorCotizacion) {
    super(codigo);
    this.name = "ErrorCotizacion";
  }
}

export interface EntradaTotal {
  subtotal: number;
  codigoPromocion?: string;
}

export type ProveedorDescuento = (entrada: EntradaTotal) => number;

export function calcularTotal(
  entrada: EntradaTotal,
  obtenerDescuento: ProveedorDescuento = calcularDescuento,
): number {
  const { subtotal } = entrada;
  if (!Number.isInteger(subtotal) || subtotal < 0) {
    throw new ErrorCotizacion("SUBTOTAL_INVALIDO");
  }
  const descuento = obtenerDescuento(entrada);
  if (!Number.isInteger(descuento) || descuento < 0 || descuento > subtotal) {
    throw new ErrorCotizacion("DESCUENTO_INVALIDO");
  }
  return subtotal - descuento;
}
