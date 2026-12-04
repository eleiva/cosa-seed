# Instrucciones para agentes

Este repositorio sigue **COSA v0.1** (`cosa/SPEC.md`). El código se organiza para que puedas trabajar una capacidad leyendo un subconjunto acotado. No recorras el árbol de archivos para orientarte: seguí el descubrimiento progresivo.

## Antes de leer código

1. Leé `cosa/index.yaml`. Enumera dominios, responsabilidades y manifiestos.
2. Abrí el manifiesto del dominio candidato. Compará `purpose`, `capabilities` y `excludes` con lo que necesitás. `bun run cosa find <términos>` lista candidatos y exclusiones.
3. Leé el contrato y las pruebas de las capacidades candidatas, más los contratos de dependencias directas y consumidores afectados. `bun run cosa context <capacidad>` te da la lista en orden y su peso.
4. Abrí la implementación recién ahora. Detenete cuando tengas identificados el punto de entrada, las reglas a modificar, los efectos laterales y el camino de verificación.

Registrá qué abriste y por qué. Si queda una incógnita relevante fuera del presupuesto, escalala en lugar de seguir expandiendo.

## Qué rol tenés

Tu rol lo fija quien te invoca. Leé solo el archivo de tu rol:

| Rol | Archivo | Entrega |
|---|---|---|
| Agente principal | `cosa/roles/principal.md` | Paquetes congelados, corridas lanzadas y hallazgos registrados. No implementa |
| Planificador | `cosa/roles/planificador.md` | Paquete congelado en `cosa/packages/` |
| Implementador | `cosa/roles/implementador.md` | Parche dentro de `write_allowlist` |
| Verificador | `cosa/roles/verificador.md` | Dictamen vinculado al commit candidato |

Cuando `cosa run` o `cosa verify` te invocan, tu rol y tu paquete vienen en la instrucción.

Si conversás con una persona y no te asignaron otro rol, sos el **agente principal**: leé `cosa/roles/principal.md` y no edites código hasta que exista un paquete congelado.

## Reglas que CI hace cumplir

- Todo cruce entre dominios pasa por el punto de entrada de una capacidad `public` del dominio propietario y está declarado en `dependencies` del manifiesto que lo usa.
- El grafo entre dominios hermanos es acíclico.
- El implementador solo toca las rutas de `write_allowlist`. Nunca toca `tests/acceptance/`, `cosa/packages/`, `cosa/policy.yaml`, `cosa/checks.yaml`, `cosa/budgets.yaml`, `cosa/schemas/` ni `.github/workflows/`.
- La herramienta (`tools/cosa/`) es un dominio más: se cambia con un paquete, igual que el resto. La verificación corre los controles con la herramienta de la revisión de congelamiento, así que un parche no puede aprobarse debilitando su propio control.
- Antes de crear una capacidad pública hay que registrar candidatos examinados y decidir entre reutilizar, componer, extender o crear.

## Comandos

```sh
bun install
bun run cosa tree                  # árbol lógico
bun run cosa find <términos>       # candidatos a reutilizar
bun run cosa context <id>          # qué leer y cuánto pesa (paquete o capacidad)
bun run cosa impact <capacidad>    # consumidores directos y transitivos
bun run cosa validate              # control Estructura
bun run cosa scope <paquete>       # control Alcance
bun run cosa secrets               # control Seguridad mínimo
bun test                           # regresión completa
bun run cosa run <paquete>         # lanza al implementador con fx y repara o escala
bun run cosa verify <paquete>      # verificación independiente con dictamen
bun run dev                        # la página que explica COSA, en el primer puerto libre
```

## Cuándo detenerte

Detenete, conservá la evidencia y escalá al agente principal si el contrato es contradictorio, si necesitás una ruta o dependencia no autorizada, si cambia la intención, un contrato público, los permisos o el alcance, o si se agota un límite del presupuesto.
