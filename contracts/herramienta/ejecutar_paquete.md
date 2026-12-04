# herramienta.ejecutar_paquete

**Propietario:** equipo-plataforma · **Visibilidad:** pública · **Punto de entrada:** `tools/cosa/run.ts` → `run(root, id, opciones?)` · **CLI:** `cosa run <paquete> [--model <id>]`

Ciclo **implementar → controlar → reparar o escalar** para un paquete congelado.

## Entradas

Identificador de paquete y, opcionalmente, modelo, runtime de agentes (`Runner`, por defecto fx) y `Vcs` (por defecto git).

## Salida

`{ ok, decision, lines }` con `decision`:

| Decisión | Significado | Código de salida |
|---|---|---|
| `verificar` | Todos los controles de `ci_checks` aprobaron | 0 |
| `bloqueado` | No se pudo empezar o el runtime falló sin producir cambios | 1 |
| `escalar` | Presupuesto agotado o causa repetida. El candidato queda sin integrar | 2 |

## Invariantes

- No arranca con el árbol de trabajo sucio ni si `comprobar_alcance` falla antes de empezar.
- Cada intento lanza una sesión nueva del runtime, registra el parche como una revisión y corre todos los controles de `acceptance.ci_checks`.
- Un control fallido vuelve al implementador con el identificador del control y el final de su salida.
- Escala si los mismos controles fallan después de una reparación, o si se agotan `attempts_max` o `minutes_max` del perfil.
- El presupuesto es del paquete y su revisión: los intentos y el tiempo de invocaciones anteriores cuentan.
- Un fallo del runtime sin cambios en el árbol no consume intentos ni deja evidencia.
- Un control con fallo de infraestructura se repite una vez sin generar otro parche.

## Efectos

- Crea revisiones en la rama actual, una por intento con cambios.
- Escribe un registro de evidencia por intento en `.cosa/runs/<paquete>/`, fuera del control de versiones.
- Ejecuta el runtime de agentes, que puede leer y editar el árbol de trabajo y correr comandos.

## Límites conocidos

No hace cumplir `usd_max`: fx no informa costo. Registra tokens cuando el runtime los informa.

## Compatibilidad

Los nombres de las decisiones y los códigos de salida no cambian sin una revisión aprobada.
