// Capacidad: pedidos.confirmacion.confirmar
// Contrato: contracts/pedidos/confirmar.md
import { calcularTotal, type EntradaTotal } from "../cotizacion/total";

export interface PedidoConfirmado {
  estado: "confirmado";
  total: number;
}

export function confirmar(entrada: EntradaTotal): PedidoConfirmado {
  return { estado: "confirmado", total: calcularTotal(entrada) };
}
