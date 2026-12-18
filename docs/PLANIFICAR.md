# Cómo planificar un paquete

Procedimiento para pasar de "hace falta X" a un paquete congelado que un modelo económico pueda implementar sin explorar. Lo puede seguir una persona o cualquier agente con el rol de planificador (`cosa/roles/planificador.md`). Sale de lo que funcionó en `COSA-003` y `COSA-004`.

Un paquete bien planificado se nota en la corrida: el implementador acierta en el primer intento, toca una o dos rutas y no escala por ambigüedad. Si escala, casi siempre el problema estuvo acá.

## 0. Antes de empezar

- **Un paquete por vez.** Revisá que no haya otro abierto: `git branch -a | grep cosa/` y `gh pr list`. El anterior tiene que estar integrado o cerrado.
- **Árbol limpio y `main` al día:** `git checkout main && git pull`.
- **Trabajá en la carpeta principal del repositorio, no en un worktree.** El hook `cosa-guard` resuelve las rutas contra esa carpeta: en un worktree no distingue las rutas libres de las de gobierno ni las del implementador.

## 1. Acordar el comportamiento

Antes de abrir código, escribí en una o dos oraciones qué tiene que pasar y cómo se nota desde afuera. Acordalo con la persona que aprueba.

- **Una capacidad principal.** Si el cambio toca dos, son dos paquetes.
- **Un comportamiento observable:** una salida, un código, un mensaje, un efecto. "Mejorar X" no es un comportamiento.
- **Decidí lo que cambia de un contrato público** (dictámenes, códigos de salida, formatos). Eso lo aprueba la persona, no el planificador.

Ejemplo de `COSA-004`: "Si el candidato es el congelamiento, `cosa verify` dice que todavía no hay parche y termina en `pendiente`, sin correr controles, sin consultar al agente y sin escribir evidencia."

## 2. Descubrir

Seguí el descubrimiento progresivo y anotá qué abriste y por qué: va como comentario al principio del paquete.

```sh
bun run cosa find <términos>          # candidatos y términos para reuse.searched
bun run cosa context <capacidad>      # qué leer y cuánto pesa
bun run cosa impact <capacidad>       # consumidores afectados
```

1. Leé el manifiesto del dominio, el contrato y las pruebas de cada candidato.
2. Buscá también por texto en el código: `cosa find` no reemplaza la búsqueda.
3. Abrí la implementación solo cuando necesites ubicar el punto exacto del cambio. Detenete cuando sepas: punto de entrada, regla a cambiar, efectos laterales y cómo se verifica.
4. Decidí **reutilizar, componer, extender o crear**, y registrá cada candidato con `usar` o `descartar` y su razón. Una búsqueda vacía también se registra.

## 3. Escribir el contrato

Editá `contracts/<dominio>/<capacidad>.md`. El contrato es lo que el implementador cumple y el verificador controla: tiene que poder leerse sin el código.

- **Texto exacto cuando importa.** Si el comportamiento incluye un mensaje, escribilo textual en el contrato y en el oráculo. En `COSA-003` y `COSA-004` eso dejó al implementador sin nada que interpretar.
- **Agregá, no reescribas.** Un invariante nuevo, una fila más en una tabla. Lo que ya estaba sigue valiendo.
- **Efectos:** decí también qué *no* hace (no escribe evidencia, no crea checkouts).

## 4. Escribir el oráculo

Una prueba nueva en `tests/acceptance/<dominio>/`, con el comentario `// ORÁCULO PROTEGIDO de <check>.` al principio. Registrala en `cosa/checks.yaml` con `kind: acceptance`, su comando y sus `paths`.

- **Llamá al punto de entrada real**, no a una función interna.
- **Tres casos suelen alcanzar:** el comportamiento nuevo, una variante que podría escaparse (en `COSA-004`, `--head` apuntando al congelamiento) y el flujo de siempre, que tiene que seguir igual.
- **Comprobá también lo que no tiene que pasar:** en `COSA-004`, cero consultas al agente y cero registros de evidencia.
- **Reutilizá los fixtures existentes** (`tests/acceptance/herramienta/fixture.ts`) en lugar de armar otros.

Corré el oráculo sobre la base. **Tiene que fallar por la razón esperada**: el caso nuevo falla con el resultado actual y el caso del flujo de siempre pasa. Si falla por otra cosa (un import, un fixture), el oráculo está mal.

## 5. Completar el paquete

Copiá `cosa/packages/TEMPLATE.yaml` a `cosa/packages/<ID>.yaml`. Lo que más pesa en la corrida:

- **`write_allowlist`:** la menor cantidad de rutas posible. `COSA-002` y `COSA-004` tuvieron una sola y acertaron en el primer intento.
- **`work_test`:** declarala siempre. `required: false` con la razón cuando el oráculo ya guía; `true` con su `path` dentro de `write_allowlist` cuando hay lógica interna que el oráculo no ve.
- **`out_of_scope`:** nombrá lo que está cerca y no se toca, sobre todo otros pendientes de la misma capacidad.
- **`preserve`:** lo que hoy funciona y tiene que seguir igual.
- **`reuse.note`:** una oración que diga dónde va el cambio ("una salida temprana después de resolver el congelamiento"). Es la pista más útil para el implementador.
- **`acceptance.commands.local`:** el oráculo nuevo más las pruebas existentes de la misma capacidad.
- **`base_commit`:** el SHA completo de `main` sobre el que vas a congelar (`git rev-parse HEAD`).

## 6. Comprobar antes de congelar

```sh
bun run cosa validate                 # estructura conforme
bun run cosa context <ID>             # tiene que caber en el perfil
bun test <oráculo nuevo>              # falla por la razón esperada
```

Si el contexto no cabe, dividí el paquete. Si `validate` falla, corregilo ahora: después del congelamiento no se toca.

Mostrale el paquete a la persona antes de congelar, con la decisión de contrato que necesite su aprobación.

## 7. Congelar

```sh
git checkout -b cosa/<ID>
git add cosa/packages/<ID>.yaml contracts/ tests/acceptance/ cosa/checks.yaml
git commit -m "<ID> r1: congelar paquete, contrato y oráculo"
bun run cosa scope <ID>               # "Paquete congelado, sin parche de implementación todavía."
git push -u origin cosa/<ID>          # con aprobación de la persona
```

Un solo commit, hijo directo de `base_commit`, que toca solo `cosa/packages/`, `contracts/`, `tests/acceptance/` y `cosa/checks.yaml`.

## 8. Lanzar y leer

La persona lanza las corridas por línea de comandos:

```sh
bun run cosa run <ID> --model <implementador>
bun run cosa verify <ID> --model <otro-modelo>
```

- **Antes de lanzar,** fx tiene que tener sesión y acceso al modelo. Si `cosa run` dice "error desconocido" sin escribir evidencia, revisá el acceso de fx antes de relanzar.
- **No relances** un paquete que ya llegó a `verificar`: consume intentos sin trabajo (hallazgo 1 de `COSA-003`).
- **Si escala, no relances.** Leé `.cosa/runs/<ID>/` y llevá el hallazgo a la persona.

Después: pull request con merge commit, y cierre con fila, hallazgos y evidencia en `docs/FASE-2.md` y `cosa/evidence/<ID>/`.

## Señales de que el paquete no está listo

- Necesitás más de cinco rutas editables, o rutas de dos dominios.
- El contrato dice "mejorar", "manejar" o "soportar" sin una salida concreta.
- El oráculo pasa sobre la base, o falla por un error que no es el comportamiento.
- No podés escribir `reuse.note` en una oración.
- La decisión de contrato todavía no la aprobó nadie.
