import { AgentsError } from "./errors.ts";

// Mẫu khoá và token hay gặp. Chỉ dùng để chặn ghi nhầm, không thay cho việc không đọc khoá.
const SECRET_PATTERNS: readonly RegExp[] = [
  /sk-ant-[A-Za-z0-9_-]{8,}/,
  /sk-[A-Za-z0-9]{20,}/,
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/,
  /(?:^|[^A-Za-z0-9+/])[A-Za-z0-9+/_-]{60,}={0,2}(?![A-Za-z0-9+/_-])/,
];

const SECRET_ENV_NAMES = ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN"] as const;

// Ném AGENTS_SECRET_LEAK nếu văn bản chứa giá trị của một biến khoá trong `env` hoặc khớp mẫu token.
export function assertNoSecrets(text: string, env: NodeJS.ProcessEnv = process.env): void {
  for (const name of SECRET_ENV_NAMES) {
    const value = env[name];
    if (value !== undefined && value.length >= 8 && text.includes(value)) {
      throw new AgentsError("AGENTS_SECRET_LEAK", `nội dung chứa giá trị của ${name}; không ghi`);
    }
  }
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(text)) {
      throw new AgentsError("AGENTS_SECRET_LEAK", "nội dung khớp mẫu khoá hoặc token; không ghi");
    }
  }
}

// Môi trường cho tiến trình con của đường subscription: bỏ mọi khoá để CLI không đi đường API.
export function subscriptionEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const copy: NodeJS.ProcessEnv = { ...env };
  delete copy.ANTHROPIC_API_KEY;
  delete copy.ANTHROPIC_AUTH_TOKEN;
  return copy;
}
