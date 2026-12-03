# Evidencia

Un registro por intento (sección 8 de la especificación), versionado aquí o guardado como artefacto inmutable de CI.

- Ruta sugerida: `cosa/evidence/<ID>/r<revisión>-<rol>-<intento>.yaml`
- Esquema: `cosa/schemas/evidence.schema.json`
- El registro del verificador incluye `session`, `verified_scope` y `verdict`.
- No incluir secretos ni datos personales innecesarios.
- Una tarea agotada conserva su registro aunque después se complete con otro modelo.

Esta semilla no trae registros de ejemplo: tokens, costos y duraciones tienen que salir de ejecuciones reales.
