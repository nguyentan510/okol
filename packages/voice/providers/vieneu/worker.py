"""Worker VieNeu-TTS v3 Turbo cho provider `vieneu` (docs/adr/0014-*.md).

Giao thức: mỗi dòng stdin là một JSON `{"id": n, "text": str, "seed": int, "out": đường dẫn}`;
mỗi dòng stdout là một JSON phản hồi. Âm thanh ghi ra `out` dạng float32 little-endian, mono, 48 kHz.
Dòng đầu tiên worker gửi là `{"ready": true, ...}` sau khi nạp model.
Model và đệm tải về nằm ngoài repo: biến môi trường HF_HOME do bên gọi đặt.
"""
import json
import os
import sys
import time

import numpy as np

from fetch_models import pinned, ref_file


def check_pinned_revisions() -> None:
    """Từ chối chạy khi model trong đệm không phải revision đã ghim (models.lock.json); sau đó chạy offline."""
    for m in pinned(["tts", "codec"]):
        ref = ref_file(m["repo"])
        got = ref.read_text().strip() if ref.exists() else None
        if got != m["revision"]:
            raise SystemExit(f'revision {m["repo"]} là {got}, cần {m["revision"]}: chạy fetch_models.py')
    os.environ["HF_HUB_OFFLINE"] = "1"


def main() -> None:
    voice = sys.argv[1] if len(sys.argv) > 1 else "Minh Quân"
    precision = sys.argv[2] if len(sys.argv) > 2 else "fp32"
    from importlib.metadata import version

    check_pinned_revisions()

    from vieneu import Vieneu

    t0 = time.time()
    tts = Vieneu(precision=precision, threads=4)
    print(json.dumps({"ready": True, "loadSeconds": time.time() - t0, "sdk": version("vieneu"),
                      "sampleRate": tts.sample_rate, "voice": voice}), flush=True)
    for line in sys.stdin:
        req = json.loads(line)
        try:
            # Bộ lấy mẫu của engine ONNX dùng np.random toàn cục: đặt seed trước mỗi lần đọc.
            np.random.seed(req["seed"] % (2**32))
            t = time.time()
            wav = np.asarray(tts.infer(req["text"], voice=voice), dtype="<f4")
            wav.tofile(req["out"])
            print(json.dumps({"id": req["id"], "samples": int(wav.size), "seconds": time.time() - t}), flush=True)
        except Exception as exc:  # noqa: BLE001
            print(json.dumps({"id": req["id"], "error": f"{type(exc).__name__}: {exc}"}), flush=True)


if __name__ == "__main__":
    main()
