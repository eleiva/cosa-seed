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

`ok` falso con una línea `FALLA` por cada causa: base inexistente, base que no es ancestro, paquete sin congelar, congelamiento fuera de `freeze_allow`, ruta protegida, ruta fuera de `write_allowlist`. En modo principal: base inexistente, base que no es ancestro, ruta de gobierno sin aprobación, ruta del implementador.

## Modo principal

Para las ramas que no son de un paquete (cierres, documentación, gobierno). **Punto de entrada:** `tools/cosa/scope.ts` → `scopePrincipal(root, base, head?, opciones?)` con `opciones = { governanceApproved?, vcs? }` · **CLI:** `cosa scope --principal --base <ref> [--head <ref>] [--gobierno-aprobado]`.

- Clasifica cada ruta que difiere entre `base` y `head` con la sección `principal` de `cosa/policy.yaml`, en este orden: si coincide con `principal.write` es libre; si no, si coincide con `principal.ask` es de gobierno; si no, es del implementador.
- La política se lee de `cosa/policy.yaml` **tal como está en la revisión `base`**, con `Vcs.readAt`, nunca del árbol de trabajo ni de `head`. Así una rama no puede ampliar las reglas que la controlan. Si la base no tiene ese archivo o le falta `principal.write` o `principal.ask`: `ok` falso y la única línea es `FALLA  La revisión <base> no tiene la sección principal de cosa/policy.yaml`.
- Una línea por ruta, con formato exacto:
  - libre: `  ok   <ruta>`
  - gobierno con `governanceApproved`: `  gob  <ruta>`
  - gobierno sin aprobación: `FALLA  <ruta>  (gobierno: requiere aprobación de la persona)`
  - del implementador: `FALLA  <ruta>  (del implementador: va en un paquete)`, con o sin aprobación.
- `ok` es verdadero solo si ninguna línea es `FALLA`. Sin rutas cambiadas, `ok` es verdadero y la última línea es `Sin cambios respecto de la base.`; con rutas y sin fallas, `Alcance del agente principal conforme.`
- `base` debe existir y ser ancestro de `head`. Si no existe: `FALLA  La revisión <base> no existe`. Si no es ancestro: `FALLA  <base> no es ancestro de <head>`. En ambos casos `ok` es falso.
- La CLI sale con 0 si `ok` y con 1 si no, igual que `cosa scope <paquete>`.
- El modo de paquete (`cosa scope <paquete>`) no cambia.

## Efectos y permisos

Ninguno. Solo lectura.

## Compatibilidad

Relajar cualquiera de estas invariantes requiere una revisión aprobada por el agente principal.
