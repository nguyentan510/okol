import type { Route } from "@okol/contracts";
import type { ProviderTransport, TransportCall, TransportResult } from "./transport.ts";

export type FakeReply = Partial<TransportResult> | ((call: TransportCall) => Partial<TransportResult>);

// Provider giả cho ca thử: không mạng, không tài khoản. Trả lần lượt các phản hồi đã dặn.
export class FakeTransport implements ProviderTransport {
  readonly provider: string;
  readonly route: Route;
  readonly untestable: ProviderTransport["untestable"];
  readonly calls: TransportCall[] = [];
  readonly #replies: FakeReply[];

  constructor(replies: FakeReply[], options: { provider?: string; route?: Route; untestable?: ProviderTransport["untestable"] } = {}) {
    this.#replies = [...replies];
    this.provider = options.provider ?? "anthropic";
    this.route = options.route ?? "subscription";
    this.untestable = options.untestable ?? {};
  }

  call(call: TransportCall): Promise<TransportResult> {
    this.calls.push(call);
    const next = this.#replies.shift();
    const partial = typeof next === "function" ? next(call) : (next ?? {});
    return Promise.resolve({
      outcome: "completed",
      text: "",
      usage: { inputTokens: 10, outputTokens: 5 },
      limitHits: 0,
      usedRoute: this.route,
      errorCode: null,
      errorMessage: null,
      durationMs: 1,
      ...partial,
    });
  }
}
