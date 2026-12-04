# herramienta.detectar_secretos

**Propietario:** equipo-plataforma · **Visibilidad:** pública · **Punto de entrada:** `tools/cosa/secrets.ts` → `secrets(root, vcs?)` · **CLI:** `cosa secrets`

## Entradas

Raíz del repositorio. Revisa los archivos versionados; si no hay repositorio, todos los archivos.

## Salida

`{ ok, lines }`. Con hallazgos, una línea `FALLA  <archivo>: posible <tipo>` por cada uno y `ok` falso.

## Invariantes

- Detecta claves de acceso AWS, cabeceras de clave privada, tokens de GitHub, claves con prefijo `sk-` y tokens de Slack.
- Es una comprobación mínima por patrones. No reemplaza a un escáner dedicado ni evalúa hallazgos de seguridad del código.

## Efectos y permisos

Ninguno. Solo lectura. No imprime el valor detectado.

## Compatibilidad

Agregar patrones es compatible.
