// Capacidad: pedidos.cotizacion.calcular_total
// Contrato: contracts/pedidos/calcular_total.md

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

export function calcularTotal(entrada: EntradaTotal): number {
  const { subtotal } = entrada;
  if (!Number.isInteger(subtotal) || subtotal < 0) {
    throw new ErrorCotizacion("SUBTOTAL_INVALIDO");
  }
  return subtotal; // el descuento todavía no se aplica
}
