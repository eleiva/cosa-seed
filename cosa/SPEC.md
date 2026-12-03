# COSA v0.1

**Context-Oriented Software Architecture · Especificación experimental**

COSA organiza un repositorio para que un agente pueda encontrar, comprender y modificar una capacidad a partir de un subconjunto acotado del código. Una persona o un agente principal define qué comportamiento se necesita y quién puede aprobar cambios de alcance. La IA planifica dónde ubicarlo, qué reutilizar y cómo mantener el mapa del sistema.

**DEBE** marca un requisito de conformidad. **PUEDE** indica una opción. Los valores de la sección 4 son **defaults propuestos** que cada piloto puede sustituir antes de empezar. Esta versión **no presenta resultados empíricos**. Las hipótesis de la sección 9 se someten a prueba.

## 1. Árbol de dominios y capacidades

La jerarquía lógica DEBE ser **sistema → dominio → subdominio opcional → capacidad**. Un dominio agrupa reglas y responsabilidades de negocio. Una capacidad representa un comportamiento invocable y verificable, que puede estar implementado mediante una función, un servicio, un comando, un flujo o varios componentes. El árbol refleja responsabilidad y el grafo refleja dependencias. Los directorios físicos pueden seguir las convenciones del lenguaje.

Cada capacidad DEBE tener un identificador estable, un dominio propietario y una referencia a su contrato, implementación y verificación. Las capacidades transversales también tienen propietario. Dividir un dominio requiere una frontera de responsabilidad que permita entender y verificar cambios con menor contexto. La cantidad de métodos por clase puede servir para investigar problemas de cohesión, pero no determina conformidad.

Ejemplo de árbol lógico

```text
sistema
├── pedidos
│   ├── cotización
│   │   └── pedidos.cotizacion.calcular_total
│   └── confirmación
│       └── pedidos.confirmacion.confirmar
└── promociones
    └── promociones.calcular_descuento
```

## 2. Descubrimiento progresivo y reutilización

1. Leer el índice raíz, que enumera dominios, responsabilidades y rutas a sus manifiestos.
2. Abrir el manifiesto del dominio candidato y comparar su alcance, capacidades y exclusiones. Usar búsqueda textual o semántica como complemento del índice.
3. Leer el contrato y las pruebas de las capacidades candidatas. Seguir dependencias directas y consumidores afectados cuando sus contratos sean relevantes. Registrar qué se abrió y por qué.
4. Abrir las implementaciones necesarias y detener la expansión cuando estén identificados el punto de entrada, las reglas modificadas, los efectos laterales y el camino de verificación. Si queda una incógnita relevante fuera del presupuesto, escalarla.

Antes de introducir una capacidad pública, el planificador DEBE registrar candidatos examinados y resolver si corresponde **reutilizar, componer, extender o crear**. La decisión debe considerar semántica, errores, permisos, efectos y compatibilidad de consumidores. Una discrepancia contractual justifica descartar un candidato. Una búsqueda vacía debe registrar términos y dominios consultados.

## 3. Manifiestos y dependencias

Cada dominio DEBE versionar junto al código un manifiesto legible por personas y comprobable en CI. El formato es libre si se puede validar mediante un esquema o un adaptador del repositorio. Los contratos y las pruebas pueden vivir en sus ubicaciones habituales.

```yaml
id: pedidos.cotizacion
parent: pedidos
owner: equipo-pedidos
purpose: Calcular el total de una cotización
excludes: [capturar pagos, confirmar pedidos]
roots: [src/pedidos/cotizacion]
capabilities:
  - id: pedidos.cotizacion.calcular_total
    summary: Calcula un importe final en centavos
    visibility: public
    entrypoint: src/pedidos/cotizacion/total
    contract: contracts/pedidos/calcular_total.md
    checks: [contract.cotizacion.total]
    dependencies:
      - target: promociones.calcular_descuento
        kind: call
        reason: Obtener el descuento aplicable
```

Además de llamadas e imports, se DEBEN declarar cruces de dominio por eventos, datos compartidos, servicios, configuración o carga dinámica. Cada referencia identifica destino y tipo de acceso. Los contratos públicos documentan entradas y salidas, invariantes, errores, efectos, permisos y reglas de compatibilidad aplicables. Los cruces usan contratos públicos del propietario. El grafo entre dominios hermanos DEBE ser acíclico. Si una interacción requiere comunicación en ambos sentidos, el proyecto debe modelar los contratos y la coordinación de modo que la dependencia estructural tenga dirección verificable.

CI DEBE resolver identificadores, rutas y pruebas, detectar ciclos y comparar dependencias observables contra el manifiesto. Para cruces que el análisis estático no pueda observar, exigir configuración declarativa y una comprobación de integración o inspección automatizada equivalente. Versionar las excepciones heredadas con alcance, responsable y vencimiento. Bloquear nuevas infracciones y excepciones vencidas.

## 4. Presupuestos propuestos

Fijar presupuestos por perfil de modelo y tarea. Antes de cada llamada, contabilizar el contexto completo enviado, incluyendo instrucciones, historial, fuentes y resultados de herramientas. Reservar salida y razonamiento cuando corresponda. El total debe caber tanto en el límite operativo configurado como en la ventana efectiva del modelo. Medir también tokens acumulados y costo, aunque la caché reduzca la factura.

| Recurso | Default propuesto |
|---|---|
| Contexto de entrada por llamada de implementación | Hasta 12 000 tokens y hasta el 50 % de la ventana efectiva, lo que sea menor |
| Descubrimiento inicial | Un dominio y sus contratos directos. Ampliar con justificación registrada |
| Alcance de un paquete económico | Una capacidad principal y hasta cinco rutas editables explícitas |
| Intentos de implementación | Tres en total por paquete, dos de ellos de reparación |
| Tiempo y dinero | 30 minutos y USD 2 de modelo por paquete como punto de partida. Registrar límites aparte para verificación y cómputo |

Cada reparación consume el presupuesto original. Los fallos de infraestructura se registran con su propia clase y pueden repetir la ejecución de CI una vez sin generar otro parche. Cuando un límite se agota o el contexto necesario no cabe, el agente DEBE preservar la evidencia y escalar. El agente principal puede aclarar el contrato, dividir la tarea o autorizar otro perfil y presupuesto mediante una nueva revisión del paquete que conserve el costo previo.

## 5. Roles y flujo de trabajo

| Rol | Responsabilidad |
|---|---|
| Persona o agente principal | Define comportamiento, restricciones, prioridad y decisiones de alcance. Designa quién puede autorizar excepciones |
| Planificador | Recorre el árbol, evalúa reutilización e impacto y prepara el paquete. Propone cambios organizativos y fija los criterios antes de implementar |
| Implementador | Trabaja desde la base acordada con el paquete y el contexto autorizado. Entrega parche, resultados locales e incógnitas |
| Verificador | Parte de una sesión separada con checkout limpio. Lee el paquete congelado, el contrato y el diff. Ejecuta la verificación y emite un dictamen vinculado al commit |

El verificador puede usar el mismo modelo en otra sesión o ser una persona distinta de quien implementó. Debe controlar su ejecución, obtener resultados de CI del commit exacto y revisar supuestos del parche con sus propias comprobaciones. El implementador carece de permisos para cambiar el oráculo de aceptación, las políticas de CI o el dictamen. Las pruebas de trabajo editables se distinguen en el paquete de las pruebas de aceptación protegidas.

Flujo **definir → descubrir y planificar → congelar paquete → implementar → verificar → integrar**. Un fallo reparable retorna al implementador con el identificador de la comprobación y evidencia suficiente. Un cambio de intención, contrato público, permisos o alcance vuelve al agente principal para aprobar una nueva revisión.

## 6. Paquete para un modelo económico

Cada paquete DEBE ser autocontenido para comenzar y acotado para terminar. Las rutas, revisiones y comandos se resuelven en el repositorio antes de asignarlo. El ejemplo usa identificadores ilustrativos que un piloto debe reemplazar por referencias ejecutables.

```yaml
id: COT-014
revision: 1
base_commit: <SHA verificado>
goal: Aplicar un descuento válido antes de devolver el total de la cotización
domain: pedidos.cotizacion
capability: pedidos.cotizacion.calcular_total
read_first:
  - manifests/pedidos-cotizacion.yaml
  - contracts/pedidos/calcular_total.md
  - contracts/promociones/calcular_descuento.md
write_allowlist:
  - src/pedidos/cotizacion/total
  - tests/pedidos/cotizacion/total_unit
  - manifests/pedidos-cotizacion.yaml
out_of_scope: [pagos, red, persistencia, cambios al contrato de promociones]
reuse: Invocar promociones.calcular_descuento mediante su interfaz pública
contract:
  input: Subtotal en centavos enteros no negativos y descuento en centavos
  output: Subtotal menos descuento, en centavos enteros
  errors: DESCUENTO_INVALIDO si el descuento es negativo o supera el subtotal
  effects: ninguno
acceptance:
  oracle: <suite protegida y revisión fija>
  cases:
    - {subtotal: 1000, discount: 250, returns: 750}
    - {subtotal: 1000, discount: 1000, returns: 0}
    - {subtotal: 1000, discount: 0, returns: 1000}
    - {subtotal: 1000, discount: 1001, error: DESCUENTO_INVALIDO}
    - {subtotal: 1000, discount: -1, error: DESCUENTO_INVALIDO}
  ci_checks: [scope, manifests, contract.cotizacion.total, regression, security]
  commands:
    local: <comando literal de prueba focalizada>
    ci: <comando literal o referencia fija al flujo de validación>
deliver: [parche, comprobaciones ejecutadas, resultados, límites alcanzados]
budgets: <perfil versionado con límites de contexto, intentos, tiempo y costo>
stop_if: [contrato contradictorio, ruta adicional, dependencia no autorizada, límite agotado]
```

El paquete DEBE indicar también cómo preparar el entorno y los datos de prueba, qué comportamiento previo preservar y qué operaciones están autorizadas. El planificador comprueba que el arnés ejecuta las pruebas y que al menos un caso discriminante falla sobre la base por la razón esperada, cuando el cambio introduce o corrige comportamiento. Para una reorganización, congelar pruebas de equivalencia cuyo resultado esperado pueda pasar antes y después.

## 7. CI y aceptación

La integración DEBE exigir todos los controles obligatorios en el mismo commit candidato o en el resultado de fusión probado. Si cambia la base o el parche, se repiten los controles afectados y se vincula nuevamente el dictamen. Fijar versiones del entorno, herramientas, reglas y datos. Controlar reloj, aleatoriedad y dependencias externas cuando intervengan.

| Control | Condición objetiva de aprobación |
|---|---|
| Alcance | Todas las rutas modificadas, eliminadas o renombradas están autorizadas. Políticas y oráculos protegidos conservan su revisión aprobada |
| Estructura | Esquema válido, referencias resolubles, cruces declarados y grafo conforme a la sección 3 |
| Construcción | Compilación, análisis o carga aplicables terminan con el resultado esperado según el adaptador del proyecto |
| Contrato | Cada caso protegido produce el valor, error y efectos definidos. Se ejecutan todas las pruebas requeridas |
| Regresión | Pasa la suite del dominio, la de consumidores afectados y la suite general exigida para integrar. Los contratos previamente publicados cumplen sus reglas de compatibilidad |
| Seguridad | Cero secretos detectados y cero hallazgos nuevos que superen el umbral versionado de CI. Si cambian permisos o fronteras de confianza, pasan comprobaciones de denegación y aislamiento aplicables |
| Evidencia | Están presentes los resultados de CI y la validación independiente corresponde al candidato exacto |

Un control que falla impide integrar. Una ejecución omitida, inestable o inconclusa deja la aceptación pendiente. El verificador comprueba que se ejerció el punto de entrada real y que el parche preserva las invariantes relevantes. Si detecta una condición material que el oráculo no cubre, devuelve evidencia y solicita una revisión de los criterios. Un dictamen favorable requiere tanto controles automáticos aprobados como aprobación independiente.

## 8. Evidencia, reparaciones y escalamiento

Conservar por intento un registro versionado o un artefacto inmutable de CI. Incluir identificador y revisión del paquete, base y candidato, rol, versión del modelo, contexto consultado, decisión de reutilización, comandos, entorno, conteos y resultados por control, enlaces a artefactos, duración, tokens, costo y siguiente decisión. Para verificación, agregar la identidad o sesión independiente y el alcance efectivamente comprobado. El registro debe excluir secretos y datos personales innecesarios.

Ante un fallo determinista dentro del alcance, enviar al implementador la diferencia entre resultado esperado y observado y permitir una reparación dentro del presupuesto. Si se repite la misma causa después de una reparación, si una reparación requiere ampliar alcance o si aparece un problema de seguridad que modifica el perfil de riesgo, escalar al agente principal. Mantener el candidato sin integrar hasta resolverlo. Al cerrar una tarea agotada, conservar su resultado en las métricas aunque posteriormente se complete con otro modelo.

## 9. Piloto comparativo

**Unidad experimental.** Usar una aplicación con al menos tres dominios y preparar dos versiones funcionalmente equivalentes. La base A usa la organización habitual del equipo. La base B incorpora árbol, manifiestos y descubrimiento COSA. Validar ambas con los mismos oráculos y conservar casos de corrección, nueva capacidad, reutilización, cambio transversal y reorganización. Declarar previamente qué impacto y reutilización se consideran correctos en cada tarea.

**Diseño 2 × 2.** Ejecutar A y B con un implementador económico y con uno de referencia. Usar los mismos criterios de negocio, herramientas, límites operativos, pruebas protegidas y protocolo de verificación en los cuatro grupos. Fijar el perfil de planificación y verificación para aislar el efecto del implementador. En las dos arquitecturas usar paquetes de granularidad equivalente que señalen las rutas propias de cada versión. Esto estima el efecto de la organización con el flujo de trabajo constante. Una extensión puede medir el efecto de adoptar el flujo COSA completo frente al flujo habitual.

**Ejecución propuesta.** Elegir 12 tareas y repetir cada combinación tres veces, para 144 ejecuciones independientes. Sortear el orden dentro de cada tarea, aislar sesiones y bases, fijar versiones, configuración de caché y recursos disponibles, y registrar desviaciones. Evaluar con el mismo oráculo protegido, con identidad del modelo oculta al verificador cuando sea viable. Mantener un conjunto de regresión posterior a la aceptación que no se use durante la reparación. Si se quiere probar el efecto del tamaño, crear una variante con dominios ajenos adicionales y repetir las tareas locales en ambas arquitecturas sin cambiar su comportamiento ni contratos.

| Métrica | Cómo medirla |
|---|---|
| Aceptación | Proporción de ejecuciones que cumplen todos los controles y obtienen dictamen favorable dentro del presupuesto. Medir también el primer intento |
| Contexto | Tokens de entrada acumulados de descubrimiento e implementación, incluyendo reparaciones. Desglosar por rol y reportar mediana y percentil 90 |
| Costo por aceptación | Costo de todas las ejecuciones dividido por aceptaciones, incluyendo fallos y escaladas. Si no hay aceptaciones, reportarlo como indefinido junto al gasto total |
| Costo operativo | Modelos de todos los roles, cómputo de CI y tiempo humano. Registrar por separado mantenimiento de manifiestos y costo inicial de adopción |
| Reutilización e impacto | Casos elegibles que usan la capacidad existente correctamente y consumidores relevantes omitidos respecto de la referencia de cada tarea |
| Calidad posterior | Regresiones y hallazgos de seguridad confirmados por cada 100 cambios aceptados, por gravedad |
| Fricción | Tiempo hasta el dictamen, reparaciones, escaladas y minutos humanos por tarea |

Usar importes efectivamente facturados o precios registrados al iniciar el piloto, incluyendo caché y reintentos. Si se convierte trabajo humano a dinero, fijar la tarifa antes del piloto y publicar también los minutos. Comparar por pares de tareas, publicar denominadores y mostrar intervalos de incertidumbre agrupados por tarea. Conservar ejecuciones fallidas y reportar datos faltantes. Las repeticiones de una tarea no sustituyen tareas independientes.

### Hipótesis falsables propuestas

| Hipótesis | Umbral de evaluación |
|---|---|
| H1. COSA reduce el contexto con un implementador económico | B usa al menos 25 % menos tokens medianos que A en el perfil económico, con una tasa de aceptación hasta 5 puntos porcentuales inferior como máximo |
| H2. COSA permite completar trabajo con un modelo económico a menor costo | B económico cuesta al menos 20 % menos por aceptación que A de referencia, con una pérdida de aceptación de hasta 5 puntos porcentuales y sin aumento observado de defectos graves confirmados |
| H3. El descubrimiento mejora la reutilización | En tareas elegibles, B supera a A en al menos 15 puntos porcentuales de reutilización correcta con el mismo perfil de implementador |
| H4. El contexto de cambios locales crece poco al ampliar el repositorio | En la variante ampliada, B aumenta hasta 10 % en tokens medianos por tarea local y su aumento porcentual es inferior al de A con el mismo perfil |

Fijar antes de correr el piloto las comparaciones, los umbrales, la clasificación de gravedad y el método de intervalos. Evaluar cada hipótesis con todos sus criterios. Un intervalo que quede íntegramente del lado exigido apoya el criterio. Si queda íntegramente del lado contrario, aporta evidencia en contra. Si cruza el umbral o faltan casos elegibles, el criterio es inconcluso. Publicar los efectos y el costo de adopción aunque los resultados sean inconclusos. Un piloto pequeño puede orientar un ensayo posterior y tendrá poca capacidad para detectar defectos raros.

## 10. Conformidad mínima del repositorio

Un repositorio que adopta COSA v0.1 DEBE ofrecer un índice raíz, manifiestos y contratos versionados, validación de dependencias, un perfil de presupuestos, paquetes de trabajo congelados, controles obligatorios de CI y evidencia de verificación independiente. Puede adoptarlo inicialmente en un subconjunto de dominios si declara el perímetro, las interfaces hacia el resto del sistema y las limitaciones de comprobación. Publicar el protocolo y los datos del piloto es necesario para sostener afirmaciones empíricas sobre la adopción.
