// Logger applicatif minimaliste et isomorphe (serveur + client).
//
// Pourquoi pas juste console.error ?
//   - En prod (sur le NAS), les logs sont collectés via `docker compose
//     logs`. Une ligne JSON structurée par évènement est filtrable/grepable
//     de façon fiable (par level, par msg…), là où un console.error libre
//     ne l'est pas.
//   - Les Error sont sérialisées proprement (name/message/stack) au lieu
//     d'un "[object Object]" ou d'un stack tronqué.
//
// Pourquoi isomorphe (pas de `server-only`) ?
//   On l'utilise aussi dans les error boundaries client (error.tsx,
//   global-error.tsx). Le module ne dépend que de `console`.
//
// Niveaux : error / warn / info. Pas de debug (bruit inutile au MVP).

type LogLevel = "error" | "warn" | "info";

/** Contexte libre attaché à un log. La clé `err` (ou toute valeur Error)
 *  est sérialisée en { name, message, stack }. */
export type LogContext = Record<string, unknown>;

const isProd = process.env.NODE_ENV === "production";

function serializeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return { name: err.name, message: err.message, stack: err.stack };
  }
  return { value: String(err) };
}

function normalizeContext(context?: LogContext): LogContext | undefined {
  if (!context) return undefined;
  const out: LogContext = {};
  for (const [key, value] of Object.entries(context)) {
    out[key] =
      key === "err" || value instanceof Error ? serializeError(value) : value;
  }
  return out;
}

// Compteur d'erreurs en mémoire (timestamps, borné) : exposé par
// /api/health pour donner une visibilité minimale sans stack de
// monitoring. Ne compte que côté serveur utile (le process client a son
// propre module, jamais interrogé).
const ERROR_WINDOW_MS = 60 * 60 * 1000; // 1 h
const ERROR_BUFFER_MAX = 500;
const errorTimestamps: number[] = [];

/** Nombre d'erreurs loggées dans la dernière heure (process courant). */
export function getRecentErrorCount(): number {
  const cutoff = Date.now() - ERROR_WINDOW_MS;
  while (errorTimestamps.length > 0 && errorTimestamps[0] < cutoff) {
    errorTimestamps.shift();
  }
  return errorTimestamps.length;
}

function emit(level: LogLevel, message: string, context?: LogContext): void {
  if (level === "error") {
    errorTimestamps.push(Date.now());
    if (errorTimestamps.length > ERROR_BUFFER_MAX) errorTimestamps.shift();
  }

  const ctx = normalizeContext(context);

  if (isProd) {
    // Une ligne JSON par évènement. info → stdout, error/warn → stderr.
    const line = JSON.stringify({
      level,
      time: new Date().toISOString(),
      msg: message,
      ...ctx,
    });
    if (level === "info") {
      console.log(line);
    } else {
      console.error(line);
    }
    return;
  }

  // En dev : format lisible, contexte affiché tel quel.
  const prefix = `[${level}] ${message}`;
  if (level === "error") console.error(prefix, ctx ?? "");
  else if (level === "warn") console.warn(prefix, ctx ?? "");
  else console.log(prefix, ctx ?? "");
}

export const logger = {
  error: (message: string, context?: LogContext) =>
    emit("error", message, context),
  warn: (message: string, context?: LogContext) =>
    emit("warn", message, context),
  info: (message: string, context?: LogContext) =>
    emit("info", message, context),
};
