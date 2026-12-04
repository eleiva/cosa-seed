# herramienta.descubrir

**Propietario:** equipo-plataforma · **Visibilidad:** pública · **Punto de entrada:** `tools/cosa/discover.ts` → `tree`, `find`, `context` · **CLI:** `cosa tree`, `cosa find`, `cosa context`

## Entradas y salidas

| Función | Entrada | Salida |
|---|---|---|
| `tree(root)` | Raíz del repositorio | Árbol lógico de dominios y capacidades con su visibilidad |
| `find(root, términos)` | Uno o más términos | Capacidades candidatas ordenadas por coincidencia, exclusiones que coinciden y el registro `reuse.searched` |
| `context(root, id)` | Identificador de paquete o de capacidad | Archivos a leer, en orden, con tokens estimados y, para un paquete, la comparación con el límite del perfil |

Todas devuelven `{ ok, lines }`.

## Invariantes

- `find` ignora mayúsculas y acentos. Sin términos, `ok` es falso.
- `context` de una capacidad respeta el orden del descubrimiento progresivo: índice, manifiesto, contrato y pruebas, contratos de dependencias directas y de consumidores afectados, implementación.
- `context` de un paquete es `ok` solo si el total estimado cabe en el límite de entrada del perfil.
- La estimación de tokens es caracteres / 4 y se informa como estimación.

## Efectos y permisos

Ninguno. Solo lectura.

## Compatibilidad

El texto de las líneas puede cambiar. El orden de lectura y el criterio de `ok` no cambian sin una revisión aprobada.
