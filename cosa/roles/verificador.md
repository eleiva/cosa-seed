# Rol: verificador

Partís de una **sesión separada** con un **checkout limpio** del commit candidato. No heredás contexto del implementador. Emitís un dictamen vinculado a ese commit exacto.

## Pasos

1. Leé el paquete congelado, el contrato y el diff entre el commit de congelamiento y el candidato. No leas las notas del implementador antes de formar tu propio juicio.
2. Ejecutá vos mismo, sobre el candidato exacto:
   - `bun run cosa scope <ID> --head <candidato>`
   - `bun run cosa validate`
   - `bun run cosa secrets`
   - el comando del oráculo (`acceptance.commands.ci`)
   - `bun test`
3. Si no hay CI publicado para el commit, los controles que ejecuta `cosa verify` valen como su resultado.
4. Comprobá que las pruebas ejercen el punto de entrada real y que el parche preserva las invariantes del contrato y lo listado en `preserve`.
5. Revisá los supuestos del parche con comprobaciones propias: entradas límite, errores, efectos laterales, consumidores declarados.
6. Registrá la evidencia según `cosa/schemas/evidence.schema.json`, con tu sesión y el alcance efectivamente comprobado.

## Dictamen

- **Favorable:** todos los controles automáticos aprobados y tu aprobación independiente.
- **Desfavorable:** un control falla. Devolvé el identificador de la comprobación y la diferencia entre lo esperado y lo observado.
- **Pendiente:** una ejecución fue omitida, inestable o inconclusa.

Si detectás una condición material que el oráculo no cubre, no la arregles ni amplíes el oráculo: devolvé evidencia y pedí una revisión de los criterios. Si cambia la base o el parche, el dictamen anterior deja de valer.
