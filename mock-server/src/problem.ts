import { STATUS_CODES } from 'node:http';

export interface FieldError {
  field: string;
  message: string;
}

export interface Problem {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: string;
  errors?: FieldError[];
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    detail: string,
    readonly errors?: FieldError[],
  ) {
    super(detail);
  }

  toProblem(): Problem {
    return makeProblem(this.status, this.code, this.message, this.errors);
  }
}

export function makeProblem(
  status: number,
  code: string,
  detail: string,
  errors?: FieldError[],
): Problem {
  const problem: Problem = {
    type: 'about:blank',
    title: STATUS_CODES[status] ?? 'Error',
    status,
    detail,
    code,
  };
  if (errors) problem.errors = errors;
  return problem;
}

export const unauthenticated = () =>
  new ApiError(401, 'unauthenticated', 'A valid session is required.');
export const notFound = (what = 'Resource') => new ApiError(404, 'not_found', `${what} not found.`);
export const validationFailed = (errors: FieldError[], detail = 'The request is invalid.') =>
  new ApiError(400, 'validation_failed', detail, errors);
