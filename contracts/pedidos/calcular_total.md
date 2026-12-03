# pedidos.cotizacion.calcular_total

**Propietario:** equipo-pedidos · **Visibilidad:** pública · **Punto de entrada:** `src/pedidos/cotizacion/total.ts` → `calcularTotal`

## Entradas

| Campo | Tipo | Regla |
|---|---|---|
| `subtotal` | entero | Centavos, mayor o igual a cero |
| `codigoPromocion` | texto, opcional | Se pasa sin interpretar a `promociones.calcular_descuento` |

El segundo parámetro, `obtenerDescuento`, es el proveedor del descuento. Por defecto es la interfaz pública de `promociones.calcular_descuento`. El oráculo de aceptación lo sustituye para fijar el descuento de cada caso.

## Salida

Entero en centavos: `subtotal − descuento`.

## Invariantes

- El resultado está siempre entre `0` y `subtotal`.
- Este dominio no decide cuánto vale un descuento. Solo lo valida y lo aplica.

## Errores

| Código | Condición |
|---|---|
| `SUBTOTAL_INVALIDO` | `subtotal` no es entero o es negativo |
| `DESCUENTO_INVALIDO` | El descuento obtenido no es entero, es negativo o supera el subtotal |

Los errores se lanzan como `ErrorCotizacion` con el campo `codigo`.

## Efectos y permisos

Ninguno. Función pura, sin red ni persistencia. No requiere permisos.

## Compatibilidad

Agregar campos opcionales a la entrada es compatible. Cambiar la unidad, el tipo del resultado o los códigos de error requiere una revisión aprobada por el agente principal y revisar a los consumidores declarados (`pedidos.confirmacion.confirmar`).
