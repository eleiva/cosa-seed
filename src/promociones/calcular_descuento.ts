// Capacidad: promociones.calcular_descuento
// Contrato: contracts/promociones/calcular_descuento.md

/** Porcentaje de descuento por código promocional. */
const PROMOCIONES: Record<string, number> = {
  BIENVENIDA10: 10,
};

export interface EntradaDescuento {
  subtotal: number;
  codigoPromocion?: string;
}

export function calcularDescuento({ subtotal, codigoPromocion }: EntradaDescuento): number {
  if (!codigoPromocion) return 0;
  const porcentaje = PROMOCIONES[codigoPromocion];
  if (porcentaje === undefined) return 0;
  return Math.floor((subtotal * porcentaje) / 100);
}
