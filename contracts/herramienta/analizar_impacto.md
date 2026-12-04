# herramienta.analizar_impacto

**Propietario:** equipo-plataforma · **Visibilidad:** pública · **Punto de entrada:** `tools/cosa/impact.ts` → `impact(root, id)` · **CLI:** `cosa impact <capacidad>`

Responde qué capacidades se ven afectadas si cambia el contrato de una capacidad: sus consumidores directos y transitivos según las dependencias declaradas en los manifiestos.

## Entradas

| Parámetro | Tipo | Regla |
|---|---|---|
| `root` | texto | Raíz de un repositorio COSA |
| `id` | texto | Identificador de una capacidad declarada en algún manifiesto |

## Salida

`{ ok, lines, consumers }`.

`consumers` es una lista de `{ capability, distance, via }`:

| Campo | Significado |
|---|---|
| `capability` | Identificador de la capacidad consumidora |
| `distance` | `1` si declara a `id` como dependencia; `n + 1` si depende de un consumidor a distancia `n`. Siempre la distancia mínima |
| `via` | Capacidad a través de la cual se la alcanza: `id` para los directos, y para los demás un consumidor a `distance − 1` del que depende |

`lines` es el texto para la CLI. Incluye, por cada consumidor, su identificador y la ruta de su contrato. Sin consumidores, lo dice en una línea.

## Invariantes

- Cada consumidor aparece una sola vez. La capacidad consultada nunca figura entre sus propios consumidores.
- Orden: por `distance` ascendente y, a igual distancia, por `capability` en orden alfabético.
- Si un consumidor se alcanza por varios caminos de la misma distancia mínima, `via` es el menor identificador en orden alfabético.
- Termina aunque las dependencias entre capacidades formen un ciclo.
- Usa solo dependencias declaradas en los manifiestos. No analiza imports.
- Lee `cosa/index.yaml` y los manifiestos mediante las funciones existentes de `tools/cosa/model.ts`.

## Errores

Si `id` no es una capacidad declarada: `ok` es falso, `consumers` es `[]` y `lines` explica el motivo. No lanza excepciones por esa causa.

## CLI

`cosa impact <capacidad>` imprime `lines` y termina con código 0 si `ok`, 1 si no. Sin argumento, imprime el uso y termina con 1.

`cosa help` imprime la ayuda en stdout y termina con código 0. La línea `cosa impact <capacidad>` va inmediatamente después de `cosa context <paquete|capacidad>` e inmediatamente antes de `cosa validate`. El encabezado, el texto de las entradas y el orden relativo de los demás comandos se conservan. Sin comando o con un comando desconocido se muestra la misma ayuda, con código 0 o 1, respectivamente.

## Efectos y permisos

Ninguno. Solo lectura.

## Compatibilidad

Agregar campos a cada consumidor es compatible. Cambiar el orden, el significado de `distance` o de `via` requiere una revisión aprobada.
