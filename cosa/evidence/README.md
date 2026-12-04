# Evidencia

Un registro por intento (sección 8 de la especificación).

- `cosa run` y `cosa verify` los escriben en `.cosa/runs/<paquete>/r<revisión>-<rol>-<intento>.yaml`. Esa carpeta está fuera del control de versiones: la especificación admite un artefacto inmutable de CI en lugar de un registro versionado, y así la evidencia no entra en el parche que se está midiendo.
- Al integrar un paquete, sus registros se copian a `cosa/evidence/<ID>/`. Ver `COSA-001/`.
- CI publica además `.cosa/runs/` como artefacto del job.
- Esquema: `cosa/schemas/evidence.schema.json`.
- No incluir secretos ni datos personales innecesarios.
- Una tarea agotada conserva su registro aunque después se complete con otro modelo.

Campos que hoy quedan vacíos porque el runtime no los informa: `cost_usd` y `context_opened`. `tokens` puede venir en `null`.
