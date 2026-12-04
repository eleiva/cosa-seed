// Repositorio git mínimo con un paquete congelado, para los oráculos de run y verify.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { stringify } from "yaml";
import type { AgentRequest, AgentRun, Runner } from "../../../tools/cosa/runner";

export const REPO = join(import.meta.dir, "../../..");
const temps: string[] = [];
export const cleanup = () => temps.splice(0).forEach((t) => rmSync(t, { recursive: true, force: true }));

export const git = (root: string, ...args: string[]) =>
  spawnSync("git", args, { cwd: root, encoding: "utf8" }).stdout.trim();

export const put = (root: string, rel: string, text: string) => {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), text);
};

/** Base con `src/a.txt` = "nada" y un paquete X-1 congelado que pide que contenga "hola". */
export function frozenRepo(attemptsMax = 3): string {
  const root = mkdtempSync(join(tmpdir(), "cosa-run-"));
  temps.push(root);
  git(root, "init", "-q", "-b", "main");
  git(root, "config", "user.name", "prueba");
  git(root, "config", "user.email", "prueba@cosa.invalid");
  put(root, ".gitignore", ".cosa/\n");
  put(root, "cosa/policy.yaml", stringify({ protected: ["cosa/packages/**", "cosa/checks.yaml"], freeze_allow: ["cosa/packages/**"] }));
  put(root, "cosa/checks.yaml", stringify({ checks: {
    scope: { kind: "control", command: "sh tools/cosa/alcance.sh" },
    contenido: { kind: "acceptance", command: "grep -q hola src/a.txt" },
  } }));
  put(root, "cosa/budgets.yaml", stringify({ profiles: { t: {
    version: 1, input_tokens_max: 12000, window_fraction_max: 0.5, effective_window_tokens: null,
    editable_paths_max: 5, attempts_max: attemptsMax, minutes_max: 30, usd_max: 2,
  } } }));
  // El control de alcance del repositorio de prueba delega en la herramienta real.
  put(root, "tools/cosa/alcance.sh", `bun ${REPO}/tools/cosa/cli.ts scope "$COSA_PACKAGE"\n`);
  put(root, "src/a.txt", "nada\n");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "base");
  put(root, "cosa/packages/X-1.yaml", stringify({
    id: "X-1", revision: 1, base_commit: git(root, "rev-parse", "HEAD"),
    write_allowlist: ["src/a.txt"], budgets: "t@1",
    acceptance: { oracle: { check: "contenido" }, ci_checks: ["scope", "contenido"], commands: { local: "grep -q hola src/a.txt", ci: "true" } },
  }));
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "congelar X-1");
  return root;
}

/** Runtime de agentes simulado: cada llamada ejecuta el siguiente paso del guion. */
export function scripted(...steps: ((request: AgentRequest) => Partial<AgentRun> | void)[]): Runner & { requests: AgentRequest[] } {
  const requests: AgentRequest[] = [];
  return {
    name: "simulado",
    requests,
    run(request) {
      requests.push(request);
      const step = steps[requests.length - 1];
      if (!step) throw new Error("el guion no tiene más pasos");
      return {
        ok: true, output: "hecho", model: "modelo-de-prueba", session: `s${requests.length}`,
        steps: 1, toolCalls: 1, tokens: { input: 10, output: 5 }, costUsd: null, durationMs: 1,
        ...(step(request) ?? {}),
      };
    },
  };
}
