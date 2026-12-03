# pedidos.cotizacion.calcular_total

**Propietario:** equipo-pedidos · **Visibilidad:** pública · **Punto de entrada:** `src/pedidos/cotizacion/total.ts` → `calcularTotal`

## Entradas

| Campo | Tipo | Regla |
|---|---|---|
| `subtotal` | entero | Centavos, mayor o igual a cero |
| `codigoPromocion` | texto, opcional | Reservado. Todavía no se aplica |

## Salida

Entero en centavos: el `subtotal`, sin descuentos.

## Invariantes

- El resultado es igual a `subtotal`.

## Errores

| Código | Condición |
|---|---|
| `SUBTOTAL_INVALIDO` | `subtotal` no es entero o es negativo |

Los errores se lanzan como `ErrorCotizacion` con el campo `codigo`.

## Efectos y permisos

Ninguno. Función pura, sin red ni persistencia. No requiere permisos.

## Compatibilidad

Agregar campos opcionales a la entrada es compatible. Cambiar la unidad, el tipo del resultado o los códigos de error requiere una revisión aprobada por el agente principal y revisar a los consumidores declarados (`pedidos.confirmacion.confirmar`).
