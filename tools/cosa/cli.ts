#!/usr/bin/env bun
import { context, find, scope, secrets, tree, type Result } from "./commands";
import { validate } from "./validate";

const root = process.env.COSA_ROOT ?? process.cwd();
const [cmd, ...args] = process.argv.slice(2);

const HELP = `cosa — herramienta de la semilla COSA v0.1

  cosa tree                       Árbol lógico de dominios y capacidades
  cosa find <términos>            Candidatos a reutilizar antes de crear una capacidad
  cosa context <paquete|capacidad> Qué leer, en qué orden y cuánto pesa frente al presupuesto
  cosa validate                   Control "Estructura": esquemas, referencias, cruces y ciclos
  cosa scope <paquete> [--head R] Control "Alcance": parche dentro de write_allowlist
  cosa secrets                    Control "Seguridad" mínimo: secretos evidentes`;

function finish(r: Result): never {
  console.log(r.lines.join("\n"));
  process.exit(r.ok ? 0 : 1);
}

switch (cmd) {
  case "tree": finish(tree(root));
  case "find": finish(find(root, args));
  case "context": finish(args[0] ? context(root, args[0]) : { ok: false, lines: ["Uso: cosa context <paquete|capacidad>"] });
  case "secrets": finish(secrets(root));
  case "scope": {
    const i = args.indexOf("--head");
    const head = i >= 0 ? args[i + 1] : undefined;
    const positional = args.filter((_, j) => i < 0 || (j !== i && j !== i + 1));
    finish(scope(root, positional[0], head));
  }
  case "validate": {
    const findings = validate(root);
    for (const f of findings) console.log(`${f.level === "error" ? "ERROR" : "aviso"}  [${f.rule}] ${f.where}: ${f.message}`);
    const errors = findings.filter((f) => f.level === "error").length;
    console.log(errors ? `\n${errors} error(es). La estructura no es conforme.` : `Estructura conforme${findings.length ? ` (${findings.length} aviso(s))` : ""}.`);
    process.exit(errors ? 1 : 0);
  }
  default:
    console.log(HELP);
    process.exit(cmd && cmd !== "help" ? 1 : 0);
}
