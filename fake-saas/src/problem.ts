import { STATUS_CODES } from 'node:http';

/** RFC 9457 problem details, as S1 answers them (`type`, `title`, `status`, optional `detail`). */
export interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
}

export const PROBLEM_TYPE = 'application/problem+json';

export function makeProblem(status: number, detail?: string): Problem {
  const problem: Problem = {
    type: 'about:blank',
    title: STATUS_CODES[status] ?? 'Error',
    status,
  };
  if (detail !== undefined) problem.detail = detail;
  return problem;
}

/** Thrown by handlers and the domain; the error handler renders it as problem+json. */
export class HttpProblem extends Error {
  constructor(
    readonly status: number,
    detail?: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(detail ?? STATUS_CODES[status] ?? 'Error');
  }

  toProblem(): Problem {
    return makeProblem(this.status, this.message);
  }
}

export const badRequest = (detail: string) => new HttpProblem(400, detail);
export const notFound = (detail?: string) => new HttpProblem(404, detail);
