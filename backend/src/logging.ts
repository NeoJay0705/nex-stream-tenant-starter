/** Pino options shared by the server and the tests: secrets never reach the logs (BD17). */
export function loggerOptions(level: string) {
  return {
    level,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
        'headers.authorization',
        'headers.cookie',
        '*.authorization',
        '*.cookie',
        '*.password',
        '*.current_password',
        '*.new_password',
        '*.password_hash',
        '*.token',
        '*.stream_key',
        '*.streamKey',
        '*.apiKey',
        '*.api_key',
        'password',
        'token',
        'stream_key',
      ],
      censor: '[redacted]',
    },
  };
}
