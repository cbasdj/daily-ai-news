export async function fetchWithTimeout(
  input: string | URL,
  init: RequestInit = {},
  timeoutMs = Number(process.env.NEWS_FETCH_TIMEOUT_MS ?? 10000)
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(input, {
      ...init,
      signal: init.signal ?? controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }
}
