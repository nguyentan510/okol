export class AgentsError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(`${code}: ${message}`);
    this.name = "AgentsError";
    this.code = code;
  }
}
