"""Whisper (faster-whisper) chép lại các take để chấm độ khớp chữ (docs/adr/0014-*.md).

Dùng: transcribe.py <model> <compute_type> <wav>...   In ra một JSON: {"model", "loadSeconds", "items": [...]}.
Cố định beam_size=5, temperature=0, language=vi để lần chạy lặp lại được.
"""
import json
import sys
import time

from faster_whisper import WhisperModel


def main() -> None:
    model_name, compute_type, *wavs = sys.argv[1:]
    t0 = time.time()
    model = WhisperModel(model_name, device="cpu", compute_type=compute_type, cpu_threads=4)
    load = time.time() - t0
    items = []
    for wav in wavs:
        t = time.time()
        segments, info = model.transcribe(wav, language="vi", beam_size=5, temperature=0.0, condition_on_previous_text=False)
        text = " ".join(s.text.strip() for s in segments)
        items.append({"wav": wav, "text": text, "seconds": time.time() - t, "audioSeconds": info.duration})
    print(json.dumps({"model": model_name, "computeType": compute_type, "loadSeconds": load, "items": items}, ensure_ascii=False))


if __name__ == "__main__":
    main()
