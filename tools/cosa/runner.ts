// Frontera con el runtime que ejecuta a un agente. COSA solo necesita lanzar una
// sesión nueva en un directorio con una instrucción y conocer el resultado.
// `fxRunner` es la implementación incluida (https://fx.sh, `fx ask --json`).
import { spawnSync } from "node:child_process";

export interface AgentRequest {
  cwd: string;
  prompt: string;
  model?: string;
  timeoutMs: number;
}

export interface AgentRun {
  /** El runtime terminó sin error. No dice nada sobre la calidad del trabajo. */
  ok: boolean;
  /** Respuesta final del agente. */
  output: string;
  model: string;
  session: string;
  steps: number | null;
  toolCalls: number | null;
  /** null cuando el runtime no informa el dato. */
  tokens: { input: number | null; output: number | null };
  /** null cuando el runtime no informa costo. */
  costUsd: number | null;
  error?: string;
  durationMs: number;
}

export interface Runner {
  name: string;
  run(request: AgentRequest): AgentRun;
}

interface FxJson {
  output?: string; final_output?: string; exit_code?: number; model?: string; session_id?: string;
  steps?: number; tool_calls?: unknown[]; usage?: { input_tokens: number | null; output_tokens: number | null };
  error?: string;
}

/** Ejecuta al agente con `fx ask --json`. Cada llamada es una sesión nueva y no se guarda. */
export function fxRunner(binary = process.env.COSA_FX ?? "fx"): Runner {
  return {
    name: "fx",
    run({ cwd, prompt, model, timeoutMs }) {
      const args = ["ask", "--json", "--no-save", "--permission-mode", "auto"];
      if (model) args.push("--model", model);
      const started = Date.now();
      const r = spawnSync(binary, args, {
        cwd, input: prompt, encoding: "utf8", timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024,
      });
      const durationMs = Date.now() - started;
      const empty = { output: "", model: model ?? "", session: "", steps: null, toolCalls: null, tokens: { input: null, output: null }, costUsd: null, durationMs };
      if (r.error) {
        const code = (r.error as NodeJS.ErrnoException).code;
        const error = code === "ENOENT" ? `No se encontró "${binary}". Instalar fx (https://fx.sh) o definir COSA_FX.`
          : code === "ETIMEDOUT" ? "Tiempo agotado" : String(r.error.message);
        return { ok: false, ...empty, error };
      }
      let json: FxJson;
      try { json = JSON.parse(r.stdout.trim().split("\n").at(-1) ?? ""); }
      catch { return { ok: false, ...empty, error: `Salida no reconocida de fx: ${(r.stderr || r.stdout).slice(-300)}` }; }
      return {
        ok: r.status === 0 && !json.error,
        output: json.final_output || json.output || "",
        model: json.model || model || "",
        session: json.session_id ?? "",
        steps: json.steps ?? null,
        toolCalls: json.tool_calls?.length ?? null,
        tokens: { input: json.usage?.input_tokens ?? null, output: json.usage?.output_tokens ?? null },
        costUsd: null, // fx ask no informa costo
        error: json.error,
        durationMs,
      };
    },
  };
}
