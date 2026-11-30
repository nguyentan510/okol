"""Tải model đúng revision đã ghim trong models.lock.json vào HF_HOME, rồi trỏ refs/main vào revision đó.

Dùng: HF_HOME=<thư mục> python fetch_models.py [vai...]   (vai: tts, codec, whisper; mặc định tts và codec)
Sau bước này worker chạy ở chế độ offline (HF_HUB_OFFLINE=1): SDK gọi hf_hub_download không kèm revision,
nên ref `main` trong đệm phải là revision đã ghim; worker kiểm điều đó trước khi nạp.
"""
import json
import os
import sys
from pathlib import Path

LOCK = Path(__file__).with_name("models.lock.json")


def hub_dir() -> Path:
    return Path(os.environ.get("HF_HOME", Path.home() / ".cache/huggingface")) / "hub"


def ref_file(repo: str) -> Path:
    return hub_dir() / ("models--" + repo.replace("/", "--")) / "refs" / "main"


def pinned(roles: list[str] | None = None) -> list[dict]:
    models = json.loads(LOCK.read_text())["models"]
    return [m for m in models if roles is None or m["role"] in roles]


def main() -> None:
    from huggingface_hub import snapshot_download

    roles = sys.argv[1:] or ["tts", "codec"]
    for m in pinned(roles):
        snapshot_download(m["repo"], revision=m["revision"])
        ref = ref_file(m["repo"])
        ref.parent.mkdir(parents=True, exist_ok=True)
        ref.write_text(m["revision"])
        print(f'{m["repo"]}@{m["revision"]}')


if __name__ == "__main__":
    main()
