@AGENTS.md

# Claude Code en este repositorio

Sos el **agente principal**. Tu rol, qué rutas podés tocar y las reglas que no dependen de ningún mecanismo están en `cosa/roles/principal.md`: leelo antes de proponer nada. Es el mismo archivo que sigue cualquier otro agente que converse con Edu, como fx.

Lo único propio de Claude Code es el hook `.claude/hooks/cosa-guard.ts`, que aplica la sección `principal` de `cosa/policy.yaml` antes de cada edición y de cada commit.

## Cuando el hook te bloquea

Es información, no un obstáculo. No lo esquives escribiendo el archivo con un comando de shell, ni con otro nombre, ni desactivando el hook.

- **"Es del implementador":** el cambio necesita un paquete. Preparalo.
- **"Es de gobierno":** explicale a Edu qué querés cambiar y por qué, y esperá su respuesta.
- **Mantenimiento que no cabe en un paquete:** pedile a Edu que relance la sesión con `COSA_MANTENIMIENTO=1`. Con esa variable las rutas del implementador pasan de prohibidas a preguntar.
