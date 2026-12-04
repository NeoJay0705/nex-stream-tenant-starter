export type SaasErrorKind = 'http' | 'timeout' | 'network' | 'invalid_response';

/**
 * A SaaS call that did not succeed. `status` is the HTTP status, or null when there was no answer
 * (timeout, network) or the answer was not usable. The message never carries the API key, a stream
 * key or the SaaS `detail` text.
 */
export class SaasError extends Error {
  constructor(
    readonly kind: SaasErrorKind,
    readonly status: number | null,
    /** `code` / `title` of the problem+json body, when there was one. */
    readonly problem: { code?: string; title?: string; detail?: string } | null,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'SaasError';
  }

  /** Safe fields for a log line. */
  toLog(): { kind: SaasErrorKind; saasStatus: number | null; saasCode?: string } {
    const log: { kind: SaasErrorKind; saasStatus: number | null; saasCode?: string } = {
      kind: this.kind,
      saasStatus: this.status,
    };
    if (this.problem?.code) log.saasCode = this.problem.code;
    return log;
  }
}
