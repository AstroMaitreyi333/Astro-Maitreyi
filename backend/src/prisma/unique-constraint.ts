export function isUniqueConstraintError(error: unknown) {
  let current = error;
  for (let depth = 0; depth < 5 && current && typeof current === "object"; depth += 1) {
    const candidate = current as { cause?: unknown; code?: unknown; sqlState?: unknown };
    if (candidate.code === "23505" || candidate.sqlState === "23505") return true;
    current = candidate.cause;
  }
  return false;
}
