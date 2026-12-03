# promociones.calcular_descuento

**Propietario:** equipo-promociones · **Visibilidad:** pública · **Punto de entrada:** `src/promociones/calcular_descuento.ts` → `calcularDescuento`

## Entradas

| Campo | Tipo | Regla |
|---|---|---|
| `subtotal` | entero | Centavos, mayor o igual a cero |
| `codigoPromocion` | texto, opcional | Código promocional a evaluar |

## Salida

Entero en centavos con el descuento aplicable. Devuelve `0` si no hay código o si el código es desconocido.

## Invariantes

- El resultado es un entero entre `0` y `subtotal`.
- Los porcentajes se redondean hacia abajo al centavo.

## Errores

Ninguno. Un código desconocido no es un error.

## Efectos y permisos

Ninguno. Función pura. No requiere permisos.

## Compatibilidad

Agregar códigos promocionales es compatible. Lanzar errores o devolver valores fuera del rango indicado rompe a los consumidores y requiere una revisión aprobada.
