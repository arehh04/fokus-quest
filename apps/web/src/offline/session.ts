/** One id per play session (a page visit, or the time since the last reset). Reports are per session. */
let current: string = crypto.randomUUID();

export function sessionId(): string {
  return current;
}

export function newSession(): string {
  current = crypto.randomUUID();
  return current;
}
