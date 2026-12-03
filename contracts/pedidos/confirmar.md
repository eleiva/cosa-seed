# pedidos.confirmacion.confirmar

**Propietario:** equipo-pedidos · **Visibilidad:** pública · **Punto de entrada:** `src/pedidos/confirmacion/confirmar.ts` → `confirmar`

## Entradas

| Campo | Tipo | Regla |
|---|---|---|
| `subtotal` | entero | Centavos, mayor o igual a cero |
| `codigoPromocion` | texto, opcional | Se pasa sin interpretar a `pedidos.cotizacion.calcular_total` |

## Salida

`{ estado: "confirmado", total }`, donde `total` es el importe que devuelve `pedidos.cotizacion.calcular_total` para la misma entrada.

## Invariantes

- Este dominio no calcula importes. El total siempre proviene de la cotización.

## Errores

Propaga sin modificar los errores de `pedidos.cotizacion.calcular_total`.

## Efectos y permisos

Ninguno en esta versión. No persiste ni notifica.

## Compatibilidad

Agregar campos a la salida es compatible. Cambiar los valores de `estado` requiere una revisión aprobada.
