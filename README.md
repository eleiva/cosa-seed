# Semilla COSA v0.1

Repositorio de partida para desarrollar software con una arquitectura orientada al contexto: un agente encuentra, entiende y modifica una capacidad leyendo un subconjunto acotado del código, y CI comprueba que el mapa del sistema sigue siendo verdadero.

Implementa la conformidad mínima de la sección 10 de [`cosa/SPEC.md`](cosa/SPEC.md): índice raíz, manifiestos y contratos versionados, validación de dependencias, perfil de presupuestos, paquetes de trabajo congelados y controles de CI. Trae un sistema de ejemplo con tres dominios y un paquete (`COT-014`) recorrido de punta a punta en el historial de git.

## Empezar

```sh
bun install
bun run cosa tree                                        # el mapa
bun run cosa context pedidos.cotizacion.calcular_total   # qué leer para tocar una capacidad
bun run cosa validate                                    # estructura conforme
bun test                                                 # oráculos, pruebas de trabajo y pruebas de la herramienta
```

Los agentes entran por [`AGENTS.md`](AGENTS.md). `CLAUDE.md` lo importa.

## Estructura

```text
AGENTS.md                 Protocolo de descubrimiento y reglas para agentes
cosa/
  SPEC.md                 Especificación COSA v0.1
  index.yaml              Índice raíz: dominios, responsabilidades, manifiestos
  checks.yaml             Registro: identificador de comprobación → comando y rutas
  policy.yaml             Rutas protegidas y rutas permitidas al congelar
  budgets.yaml            Perfiles de presupuesto versionados
  exceptions.yaml         Excepciones heredadas con responsable y vencimiento
  packages/               Paquetes de trabajo congelados + TEMPLATE.yaml
  roles/                  Instrucciones de planificador, implementador y verificador
  evidence/               Registros por intento
  schemas/                Esquemas JSON de índice, manifiesto, paquete y evidencia
manifests/                Un manifiesto por dominio
contracts/                Contratos públicos de las capacidades
src/                      Implementación, según las convenciones del lenguaje
tests/acceptance/         Oráculos protegidos
tests/unit/               Pruebas de trabajo editables
tools/cosa/               Herramienta de validación y descubrimiento
docs/DECISIONES.md        Qué resolvió la semilla donde la especificación deja libertad
```

## El flujo, con el ejemplo

**definir → descubrir y planificar → congelar paquete → implementar → verificar → integrar**

El paquete `COT-014` ("aplicar un descuento válido antes de devolver el total") quedó registrado en tres commits etiquetados:

| Etiqueta | Qué contiene |
|---|---|
| `cot-014-base` | La semilla con `calcular_total` todavía sin descuento |
| `cot-014-paquete` | Congelamiento: el paquete, el contrato aprobado y los casos nuevos del oráculo, nada más |
| `cot-014-candidato` | Parche del implementador dentro de `write_allowlist` |

```sh
git log --oneline
git diff cot-014-paquete cot-014-candidato --stat         # el parche: tres rutas
bun run cosa scope COT-014 --head cot-014-candidato       # control Alcance
git checkout -q cot-014-paquete                           # sobre el congelamiento...
bun test tests/acceptance/pedidos/cotizacion              # ...el oráculo falla por la razón esperada
git checkout -q main                                      # volver
```

## Controles de la sección 7

| Control | En esta semilla |
|---|---|
| Alcance | `cosa scope`: rutas del parche dentro de `write_allowlist`, rutas protegidas intactas, paquete congelado en el primer commit después de la base |
| Estructura | `cosa validate`: esquemas, referencias, cruces declarados, puntos de entrada públicos, grafo acíclico entre hermanos, excepciones vigentes, paquetes |
| Construcción | `bunx tsc --noEmit` |
| Contrato | `tests/acceptance/`, resuelto por `cosa/checks.yaml` |
| Regresión | `bun test` |
| Seguridad | `cosa secrets`: patrones básicos de secretos. Mínimo, a reemplazar |
| Evidencia | Esquema y guía en `cosa/evidence/`. Sin automatizar |

## Usarla para un sistema propio

1. Borrar el ejemplo: `src/*`, `tests/*`, `contracts/*`, `manifests/*`, `cosa/packages/COT-014.yaml` y las entradas `contract.*` de `cosa/checks.yaml`.
2. Escribir `cosa/index.yaml` con los dominios reales y un manifiesto por dominio.
3. Ajustar `cosa/budgets.yaml` al modelo elegido y subir la versión del perfil.
4. Si el código no es TypeScript o JavaScript, adaptar la detección de imports en `tools/cosa/validate.ts`. El resto de la herramienta no depende del lenguaje.
5. Si no usás git, implementar la interfaz `Vcs` de `tools/cosa/vcs.ts` para tu sistema de control de versiones. Es el único lugar donde la herramienta habla con git.
6. Proteger en el hosting las rutas de `cosa/policy.yaml` (ramas protegidas, CODEOWNERS): la herramienta comprueba qué cambió, no quién lo cambió.
7. Para adoptar COSA en una parte de un repositorio existente, declarar el resto en `perimeter.outside` del índice y registrar las infracciones heredadas en `cosa/exceptions.yaml`.

## Qué no trae

- Un orquestador que lance agentes, cuente intentos, tiempo y costo, y corte al agotar el presupuesto. Los límites están declarados; hacerlos cumplir queda fuera de la semilla.
- El arnés del piloto comparativo de la sección 9. Esta semilla es la base B de ese diseño; no aporta resultados empíricos.
- Verificación de cruces no estáticos (eventos, datos compartidos, configuración, carga dinámica). Se pueden declarar en el manifiesto, pero la herramienta solo observa imports relativos.

## Licencia

- **Código, esquemas, configuración y pruebas:** [MIT](LICENSE).
- **Especificación y documentación** (`cosa/SPEC.md`, `README.md`, `AGENTS.md`, `docs/`, `cosa/roles/`, `contracts/`): [CC BY 4.0](LICENSE-docs). Se puede compartir y adaptar con atribución a Eduardo Leiva.
