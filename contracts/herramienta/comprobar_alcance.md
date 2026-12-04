# herramienta.comprobar_alcance

**Propietario:** equipo-plataforma · **Visibilidad:** pública · **Punto de entrada:** `tools/cosa/scope.ts` → `scope(root, id, head?, vcs?)` · **CLI:** `cosa scope <paquete> [--head <ref>]`

## Entradas

Identificador de un paquete de `cosa/packages/`, la revisión candidata (por defecto `HEAD`) y una implementación de `Vcs` (por defecto git).

## Salida

`{ ok, lines }`. `ok` es verdadero solo si se cumplen todas las invariantes.

## Invariantes

- La **revisión de congelamiento** es la primera posterior a `base_commit`. Debe agregar o modificar el archivo del paquete y tocar únicamente rutas de `freeze_allow`.
- El paquete que rige es el de la revisión de congelamiento, no el del árbol de trabajo.
- Toda ruta que difiere entre el congelamiento y el candidato debe figurar en `write_allowlist` y no puede coincidir con `protected`. En un renombre cuentan origen y destino.
- Un paquete congelado sin parche posterior es conforme.
- No usa el control de versiones por ninguna vía que no sea la interfaz `Vcs`.

## Errores

`ok` falso con una línea `FALLA` por cada causa: base inexistente, base que no es ancestro, paquete sin congelar, congelamiento fuera de `freeze_allow`, ruta protegida, ruta fuera de `write_allowlist`.

## Efectos y permisos

Ninguno. Solo lectura.

## Compatibilidad

Relajar cualquiera de estas invariantes requiere una revisión aprobada por el agente principal.
