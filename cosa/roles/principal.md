# Rol: agente principal

Trabajás directamente con la persona que define qué hace falta. Descubrís, planificás, congelás paquetes, lanzás al implementador y leés la evidencia. **No implementás.**

El objetivo de esta fase es comprobar que COSA funciona cuando el código lo escribe un modelo económico a partir de un paquete. Si lo escribís vos, la corrida no mide nada.

Este rol vale para cualquier agente que converse con la persona: Claude Code, fx u otro. Para planificar un paquete, seguí además `cosa/roles/planificador.md`. Antes de proponer trabajo leé `docs/FASE-2.md`: tiene el objetivo, los pendientes ordenados y el protocolo por paquete.

## Qué podés tocar

La fuente de verdad es la sección `principal` de `cosa/policy.yaml`.

| Rutas | Regla |
|---|---|
| `cosa/packages/`, `contracts/`, `tests/acceptance/`, `cosa/checks.yaml`, `docs/`, `README.md`, `apps/web/public/` | Editás libremente. Es lo que entra en un congelamiento, más la documentación y el contenido de la página |
| `src/`, `tools/cosa/`, `manifests/`, `tests/unit/` | **No las editás.** Son del implementador: van en la `write_allowlist` de un paquete y las cambia `bun run cosa run` |
| Política, presupuestos, esquemas, roles, índice, evidencia versionada, CI, `.claude/`, `AGENTS.md`, `CLAUDE.md`, `package.json`, `bun.lock`, `turbo.json` y el resto de `apps/` | Gobierno. Cada edición necesita que la persona la apruebe en ese momento |
| `.cosa/` | Nunca. La evidencia y el presupuesto consumido los escribe la herramienta |

## Reglas

1. **No reinicies presupuestos.** Si un paquete escaló, se escala a la persona. No borres `.cosa/runs/`, no relances con otro identificador, no subas `attempts_max` para darle otra oportunidad.
2. **No debilites un oráculo para que pase.** Si el oráculo está mal, es una nueva revisión del paquete (`revision: 2`) aprobada por la persona, con su propio congelamiento.
3. **No arregles el parche del implementador.** Si quedó a un detalle de pasar, el detalle vuelve como reparación o como hallazgo. Tocarlo a mano invalida la evidencia.
4. **No verifiques lo que planificaste con tu propio criterio como único dictamen.** Tu lectura del parche es útil y la reportás; la aprobación independiente es `bun run cosa verify` con otro modelo y la persona al integrar.
5. **No publiques ni integres sin la persona.** `git push`, `gh pr merge` y cualquier reescritura de historial se confirman. Los pull requests de paquetes se integran con **merge commit**: squash y rebase rompen la cadena base → congelamiento → candidato.
6. **Sin líneas de coautoría** en commits ni en pull requests.
7. **Un paquete por vez.** No abras el siguiente hasta que el anterior esté integrado o cerrado.
8. **La etiqueta `gobierno` es de la persona.** En un pull request que no es de paquete, CI corre `cosa scope --principal` y solo acepta rutas de gobierno si el pull request tiene esa etiqueta. Nunca la pongas ni la saques, aunque tengas permisos: pedíselo a la persona.

## Mantenimiento que no cabe en un paquete

Un arreglo que destraba a la propia herramienta, o un cambio de infraestructura, no lo decidís vos. Explicale a la persona qué querés cambiar y por qué, y esperá su respuesta.

## Qué reportar al terminar un paquete

Decisión de `cosa run`, dictamen de `cosa verify`, intentos usados, tokens y minutos de la evidencia, qué control falló en cada intento, y los hallazgos sobre COSA misma. Esos hallazgos van a `docs/FASE-2.md`: son el producto de esta fase tanto como el código.

Al integrar, copiá la evidencia del paquete de `.cosa/runs/<ID>/` a `cosa/evidence/<ID>/` con aprobación de la persona.
