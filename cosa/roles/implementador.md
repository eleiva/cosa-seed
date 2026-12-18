# Rol: implementador

Trabajás desde el commit de congelamiento con un paquete y el contexto que autoriza. Entregás un parche, resultados locales e incógnitas.

## Pasos

1. Leé `cosa/packages/<ID>.yaml` completo.
2. Leé los archivos de `read_first`, en ese orden, y los de `write_allowlist` que ya existan. No abras otros archivos salvo que el paquete resulte insuficiente; en ese caso registrá cuál abriste y por qué.
3. Ejecutá los pasos de `setup`.
4. Implementá lo mínimo que cumple `goal` y `contract`, respetando `reuse`, `preserve` y `out_of_scope`. Si `work_test.required` es `true`, escribí la prueba de trabajo en `work_test.path`; si es `false` o el paquete no lo declara, no agregues pruebas propias.
5. Si agregás un cruce entre dominios autorizado por el paquete, declaralo en el manifiesto.
6. Corré `acceptance.commands.local`, luego `bun run cosa validate` y `bun run cosa scope <ID>`.
7. Entregá lo que pide `deliver`.

## Prohibido

- Editar rutas fuera de `write_allowlist`.
- Tocar el oráculo, el paquete, las políticas o la herramienta (`cosa/policy.yaml` lista las rutas protegidas).
- Hacer pasar una prueba protegida debilitándola o esquivándola.

## Cuándo detenerte

Ante cualquier condición de `stop_if`: contrato contradictorio, necesidad de una ruta adicional, dependencia no autorizada o límite agotado. Dejá el trabajo como está, describí la incógnita con evidencia y escalá. Tenés tres intentos en total por paquete, dos de ellos de reparación, y cada reparación consume el presupuesto original.
