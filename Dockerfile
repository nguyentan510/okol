# Môi trường dựng của okol. Digest của ảnh này nằm trong khoá bộ nhớ đệm của clip
# (docs/design.md, mục "Vân tay phân đoạn"), nên file này chỉ đổi qua gói tuần tự.
# Lý do chọn từng phiên bản: docs/adr/0001-toolchain-versions.md.

# ubuntu:24.04, digest của chỉ mục đa kiến trúc, lấy từ registry-1.docker.io ngày 2026-11-30.
FROM ubuntu:24.04@sha256:562111b88caa79c71391c0c4d3c2114a7d5c35915c20561fd893cb1e07929e6b

ARG TARGETARCH
ARG NODE_VERSION=22.23.5
ARG NODE_SHA256_AMD64=cdeb8670a0c81f51b4dc4ac61919f9b1ad917b304bf8221eb939570663d240f8
ARG NODE_SHA256_ARM64=2babb9eb5264860d540849f4b064a6fbdebcdc323657d9d382ce23d313fd5e09
ARG PNPM_VERSION=10.28.0

# C.UTF-8 có sẵn trong ảnh Ubuntu, không cần gói locales.
ENV LANG=C.UTF-8 \
    LC_ALL=C.UTF-8 \
    TZ=UTC \
    DEBIAN_FRONTEND=noninteractive

SHELL ["/bin/bash", "-euo", "pipefail", "-c"]

# Dòng đầu: công cụ nền. Phần còn lại: thư viện Chrome Headless Shell cần trên Ubuntu 24.04,
# theo danh sách của Remotion (https://www.remotion.dev/docs/miscellaneous/linux-dependencies).
RUN apt-get update \
 && apt-get install --yes --no-install-recommends \
      ca-certificates curl xz-utils git \
      libnss3 \
      libdbus-1-3 \
      libatk1.0-0 \
      libgbm-dev \
      libasound2t64 \
      libxrandr2 \
      libxkbcommon-dev \
      libxfixes3 \
      libxcomposite1 \
      libxdamage1 \
      libatk-bridge2.0-0 \
      libpango-1.0-0 \
      libcairo2 \
      libcups2 \
 && rm -rf /var/lib/apt/lists/*

# Node từ nodejs.org, kiểm SHA-256 trước khi giải nén; sai hash thì build dừng.
RUN case "${TARGETARCH:-$(dpkg --print-architecture)}" in \
      amd64) node_arch=x64;   node_sha="${NODE_SHA256_AMD64}" ;; \
      arm64) node_arch=arm64; node_sha="${NODE_SHA256_ARM64}" ;; \
      *) echo "Kiến trúc không hỗ trợ: ${TARGETARCH:-}" >&2; exit 1 ;; \
    esac \
 && curl --fail --silent --show-error --location \
      --output /tmp/node.tar.xz \
      "https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-${node_arch}.tar.xz" \
 && echo "${node_sha}  /tmp/node.tar.xz" | sha256sum --check --strict - \
 && tar --extract --xz --file /tmp/node.tar.xz --directory /usr/local --strip-components=1 --no-same-owner \
 && rm /tmp/node.tar.xz \
 && npm install --global "pnpm@${PNPM_VERSION}" \
 && npm cache clean --force \
 && node --version \
 && pnpm --version

WORKDIR /workspace

CMD ["bash"]
