# Decisiones de la semilla

La especificación deja varios puntos libres o sin resolver. Esto es lo que eligió la semilla y por qué. Son candidatos a volver al texto de COSA v0.2.

## Puntos que la especificación no resuelve

**1. El ejemplo de paquete se contradice.** `contract.input` recibe el descuento como dato, pero `reuse` exige obtenerlo invocando `promociones.calcular_descuento`. Las dos cosas no pueden ser ciertas en la misma función. La semilla lo resuelve con un proveedor de descuento inyectable: por defecto es la interfaz pública de promociones y el oráculo lo sustituye para fijar el descuento de cada caso. Así los cinco casos del paquete se conservan tal cual.

**2. Un paquete no puede contener el commit que lo congela.** `base_commit` vive dentro del paquete, de modo que el paquete se versiona necesariamente después de la base. La semilla define el **commit de congelamiento** como el primer commit posterior a `base_commit`. Solo puede tocar las rutas de `freeze_allow` (paquete, oráculo, registro de comprobaciones y contratos aprobados). Todo lo que viene después es el parche del implementador y se compara contra el paquete tal como quedó congelado, no contra el del árbol de trabajo.

**3. Los identificadores de `checks` no tienen cómo resolverse.** El manifiesto dice `checks: [contract.cotizacion.total]` y CI "DEBE resolver pruebas", pero no hay dónde. La semilla agrega `cosa/checks.yaml`, que asocia cada identificador a un comando literal y a las rutas que lo sostienen.

**4. `reuse` como texto libre no alcanza.** La sección 2 exige registrar candidatos examinados, la decisión y, si la búsqueda queda vacía, términos y dominios. En el paquete, `reuse` pasa a ser un objeto con `decision`, `searched` y `candidates`.

**5. Faltan campos obligatorios en el ejemplo de paquete.** La sección 6 pide indicar preparación del entorno, comportamiento a preservar y operaciones autorizadas, y el YAML de ejemplo no los trae. El esquema agrega `setup`, `preserve` y `allowed_operations`.

**6. Dependencias entre un dominio y su ancestro.** La especificación solo exige que el grafo entre *hermanos* sea acíclico. La semilla eleva cada dependencia al par de ancestros hermanos y busca ciclos ahí. Una dependencia entre un dominio y su propio ancestro debe declararse como cualquier cruce, pero no participa de la detección de ciclos.

## Decisiones de implementación

- **Rutas exactas.** `entrypoint` y `write_allowlist` son archivos con extensión, no prefijos. "Hasta cinco rutas editables explícitas" se toma literalmente.
- **Propiedad por raíz más específica.** Un archivo pertenece al dominio cuya raíz declarada es el prefijo más largo de su ruta.
- **Cruce público.** Un import entre dominios solo es válido si apunta al `entrypoint` de una capacidad `public` del dominio destino y el manifiesto del origen la declara.
- **Dependencias declaradas y no observadas** de tipo `call` o `import` generan un aviso, no un error: pueden haber quedado obsoletas.
- **Tokens estimados.** `cosa context` usa caracteres / 4. Sirve para detectar un paquete que claramente no cabe; no reemplaza el conteo del modelo ni incluye instrucciones, historial o resultados de herramientas.
- **`manifests/` no está protegido.** Un paquete puede autorizar al implementador a declarar una dependencia nueva, como hace `COT-014`.

## Lo que la herramienta no puede comprobar

- **Quién** hizo cada commit. Que el implementador "carezca de permisos" sobre el oráculo es una propiedad del hosting, no de un script que corre en el mismo checkout.
- Que el verificador partió de una sesión separada con checkout limpio.
- Intentos, tiempo y costo consumidos.
- Cruces por eventos, datos compartidos, servicios o configuración.

## Propuestas para COSA v0.2

**Independencia del sistema de control de versiones.** La v0.1 habla de `base_commit` y de "commit candidato", y con eso ata el concepto a git sin necesitarlo. Lo que COSA requiere del control de versiones son cuatro operaciones:

1. Resolver una referencia a una **revisión inmutable**.
2. Ordenar las **revisiones posteriores** a una base hasta un candidato.
3. Obtener el **conjunto de rutas cambiadas** entre dos revisiones.
4. **Leer un archivo** tal como estaba en una revisión.

Propuesta de texto: reemplazar "commit" por "revisión" en las secciones 5 a 8, renombrar `base_commit` a `base_revision` con un identificador opaco, y exigir que el sistema de control de versiones ofrezca esas operaciones, sin nombrar ninguno.

La semilla ya está preparada: `tools/cosa/vcs.ts` define la interfaz `Vcs` con esas operaciones (más el listado de archivos versionados que usa `cosa secrets`) y `gitVcs` es la única implementación incluida. `cosa scope` no llama a git en ningún otro lugar, y `tools/cosa/tests/scope.test.ts` lo ejercita con un historial en memoria. En v0.1 el campo del paquete sigue llamándose `base_commit` y su esquema exige un SHA hexadecimal; cambiarlo es parte de la v0.2.


## Autoconstrucción

**La herramienta dentro del perímetro.** `tools/cosa` dejó de ser una ruta protegida fuera de COSA y pasó a ser el dominio `herramienta`, con manifiesto, contratos y oráculos. La especificación no dice nada sobre el estatus de la propia herramienta; sin esto, COSA no podría aplicarse a sí misma.

**Quién controla al que controla.** Si el implementador puede editar la herramienta, puede editar el control que lo mide. La semilla lo resuelve como un compilador que se compila a sí mismo: `cosa verify` corre los controles con la herramienta de la revisión de congelamiento, anterior al parche. `tests/acceptance/herramienta/verify.test.ts` lo prueba con un candidato que anula su propio control de alcance. Propuesta para v0.2: exigir que los controles de aceptación se ejecuten con herramientas y políticas de una revisión anterior al candidato.

**Capacidades que todavía no existen.** Un paquete con `reuse.decision: crear` nombra una capacidad que no está en ningún manifiesto. `cosa validate` lo admite si el identificador empieza con el dominio del paquete; el implementador la declara en el manifiesto como parte del parche. La v0.1 no contempla el caso.

**Dónde vive la evidencia.** En `.cosa/runs/`, fuera del control de versiones. Versionarla en la misma rama haría que el registro del intento forme parte del parche que el control de alcance está midiendo.

**Runtime de agentes detrás de una interfaz.** `tools/cosa/runner.ts` define `Runner`; `fxRunner` invoca `fx ask --json --no-save --permission-mode auto`. fx está en 0.0.x y su interfaz puede cambiar: el adaptador es el único lugar a tocar.

**Lo que fx no permite hacer cumplir.** No informa costo, así que `usd_max` no se controla. Su modo de permisos es por acción y no por lista de rutas, de modo que el alcance se comprueba después, sobre el parche, y no durante la sesión.

**Reparar tras salirse del alcance.** La especificación manda escalar "si una reparación requiere ampliar alcance". La semilla distingue: un parche que tocó una ruta no autorizada vuelve al implementador para que la revierta; si el mismo control falla otra vez, escala.

## Monorepo

**La herramienta no se movió.** Sigue en `tools/cosa/` y en el `package.json` raíz. Moverla a `packages/cosa` cambia las rutas de todos los contratos, del manifiesto y de los oráculos, y la herramienta es un dominio: ese cambio corresponde a un paquete de reorganización, no a un arreglo de infraestructura.

**Las aplicaciones no son dominios.** `apps/web` es presentación de la documentación, sin reglas de negocio; exigirle manifiesto y contrato sería ceremonia. Si una aplicación futura tiene comportamiento propio, entra al perímetro como dominio. Está declarado en `perimeter.outside` de `cosa/index.yaml`.

**El rol del agente principal es de todos los agentes.** Vivía en `CLAUDE.md`, que solo lee Claude Code. Pasó a `cosa/roles/principal.md`, referenciado desde `AGENTS.md`, para que fx y cualquier otro agente lo sigan. `CLAUDE.md` conserva solo lo propio de Claude Code: el hook.

## Recomendaciones para el crecimiento

Para la especificación y para este registro:

1. **Numerar las decisiones.** Hoy son párrafos. Con un identificador (`D-001`, `D-002`) se pueden citar desde un paquete, un commit o una discusión.
2. **Publicar la v0.2 cuando haya tres paquetes integrados,** no antes. Las propuestas de este archivo salieron de implementar; conviene que también pasen por el uso.
3. **Separar lo normativo de lo propuesto.** La especificación mezcla requisitos (DEBE) con valores sugeridos y con el diseño del piloto. Tres documentos cortos se leen y se discuten mejor que uno largo.
4. **Escribir una suite de conformidad.** Un conjunto de repositorios mínimos, válidos e inválidos, contra el que cualquier implementación de la herramienta pueda probarse. Las pruebas de `tests/acceptance/herramienta/` son el comienzo.
5. **Registrar también lo descartado.** Qué se consideró y por qué no, para no volver a discutirlo.
