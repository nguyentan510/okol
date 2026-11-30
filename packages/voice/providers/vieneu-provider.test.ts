import assert from "node:assert/strict";
import { test } from "node:test";
import { SAMPLES_PER_FRAME } from "@okol/contracts";
import { processTake } from "../src/audio.ts";
import { VieneuProvider, VieneuProviderError } from "./vieneu-provider.ts";

const FAKE = new URL("./fake-worker.ts", import.meta.url).pathname;
const command = ["node", FAKE];

test("provider vieneu đúng giao diện TtsProvider: 48 kHz, cùng seed cùng mẫu, khác seed khác mẫu", async () => {
  const provider = new VieneuProvider({ command });
  try {
    assert.equal(provider.id, "vieneu-tts-v3-turbo");
    assert.match(provider.version, /^3\.8\.5\.minh-quan\.fp32$/);
    const a = await provider.synthesize({ text: "Hạt cát", seed: 1 });
    const b = await provider.synthesize({ text: "Hạt cát", seed: 1 });
    const c = await provider.synthesize({ text: "Hạt cát", seed: 2 });
    assert.equal(a.sampleRate, 48000);
    assert.deepEqual(a.samples, b.samples);
    assert.notDeepEqual(a.samples, c.samples);
    assert.equal(processTake(a).samples.length % SAMPLES_PER_FRAME, 0);
    assert.ok(provider.peakRssKb() > 0);
  } finally {
    await provider.close();
  }
});

test("lỗi của worker thành VieneuProviderError, provider vẫn dùng được cho lời gọi sau", async () => {
  const provider = new VieneuProvider({ command: ["env", "FAKE_WORKER_FAIL=1", "node", FAKE] });
  try {
    await assert.rejects(provider.synthesize({ text: "x", seed: 1 }), (e: unknown) => e instanceof VieneuProviderError && e.code === "VOICE_PROVIDER_FAILED");
    await assert.rejects(provider.synthesize({ text: "y", seed: 1 }), VieneuProviderError);
  } finally {
    await provider.close();
  }
});

test("model trả tần số khác 48 kHz bị từ chối", async () => {
  const provider = new VieneuProvider({ command: ["env", "FAKE_WORKER_RATE=24000", "node", FAKE] });
  try {
    await assert.rejects(provider.synthesize({ text: "x", seed: 1 }), /48000/);
  } finally {
    await provider.close();
  }
});
