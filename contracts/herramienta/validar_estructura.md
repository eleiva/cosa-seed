# herramienta.validar_estructura

**Propietario:** equipo-plataforma · **Visibilidad:** pública · **Punto de entrada:** `tools/cosa/validate.ts` → `validate(root, today?)` · **CLI:** `cosa validate`

## Entradas

Raíz de un repositorio COSA y, opcionalmente, la fecha contra la que se evalúan los vencimientos.

## Salida

Lista de hallazgos `{ level, rule, where, message }`. La estructura es conforme cuando no hay hallazgos de nivel `error`. La CLI termina con código 1 si hay errores.

## Invariantes

- Solo lee archivos. No modifica el repositorio.
- Si un esquema falla, no continúa con comprobaciones que dependan de ese archivo.
- Reglas de error: `schema`, `missing-file`, `index-mismatch`, `unknown-parent`, `id-prefix`, `unresolved-path`, `unresolved-check`, `unresolved-dependency`, `private-crossing`, `undeclared-crossing`, `unowned-import`, `cycle`, `expired-exception`, `duplicate-domain`, `duplicate-capability`, `unindexed-manifest`, `foreign-entrypoint`, `package`, `budget`.
- Una excepción vigente de `cosa/exceptions.yaml` tolera `undeclared-crossing` y `private-crossing` observados en imports; una vencida es un error.
- Los ciclos se buscan entre dominios hermanos, elevando cada dependencia a sus ancestros hermanos.

## Efectos y permisos

Ninguno.

## Compatibilidad

Agregar reglas es compatible. Renombrar o quitar una regla, o cambiar la forma de un hallazgo, requiere una revisión aprobada.
