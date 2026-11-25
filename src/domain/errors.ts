/** The device could not reach the backend; the action can be retried later. */
export class OfflineError extends Error {
  constructor(cause?: unknown) {
    super("You appear to be offline", { cause });
    this.name = "OfflineError";
  }
}

/** The backend refused or failed the request; retrying unchanged will not help. */
export class BackendError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause });
    this.name = "BackendError";
  }
}
