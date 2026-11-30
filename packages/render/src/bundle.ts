import { existsSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { hashDirectory, installedVersion } from "./digest.ts";

const PACKAGE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Gói webpack chung: một gói chứa harness và mã của nhiều cảnh, chọn cảnh lúc dựng qua inputProps. Gói nằm ở
// <bundleDir>/<hash>; hash phủ mọi thứ làm đổi nội dung gói, nên đổi kit, Remotion, React, mã harness, verify hay mã cảnh
// thì ra thư mục mới và gói cũ bị bỏ lại (không bao giờ dùng lại gói của hash khác).
export interface SceneBundleInputs {
  // Đường dẫn tuyệt đối của file mã cảnh mà gói phải chứa.
  readonly entries: readonly string[];
  // Thư mục mã của dự án (mã cảnh có thể import file cạnh nhau); nếu mọi cảnh nằm trong <projectDir>/scenes thì cả thư mục được băm.
  readonly projectDir: string;
  readonly kitDir?: string;
  readonly verifyDir?: string;
  // Chỉ để ca thử giả lập đổi phiên bản.
  readonly versions?: Readonly<Record<string, string>>;
}

export interface SceneBundleOptions extends SceneBundleInputs {
  // Nơi giữ các gói; mặc định <tmp>/okol-bundles.
  readonly bundleDir?: string;
  // Thay hàm gói webpack (ca thử đếm số lần gói). Nhận file mô-đun cảnh sinh ra và thư mục đích.
  readonly bundler?: (genFile: string, outDir: string) => Promise<void>;
  readonly onPhase?: (name: string, ms: number) => void;
}

export interface SceneBundle {
  readonly serveUrl: string;
  readonly hash: string;
  // Khoá cảnh (sceneKey) dùng trong inputProps.scenes.
  readonly keys: readonly string[];
  readonly cacheHit: boolean;
}

// Thư mục thật của gói workspace (node_modules/@okol/<tên> là symlink); package.json của chúng không nằm trong exports.
// Khoá cảnh trong gói = đường dẫn file cảnh so với thư mục dự án (hash cũng tính theo đường dẫn này), nên cùng nội dung ở thư mục khác vẫn dùng lại được gói.
export function sceneKey(projectDir: string, file: string): string {
  return path.relative(projectDir, file).split(path.sep).join("/");
}

function defaultDir(name: string): string {
  return realpathSync(path.join(PACKAGE_DIR, "node_modules", ...name.split("/")));
}

export function sceneBundleHash(inputs: SceneBundleInputs): string {
  const entries = [...new Set(inputs.entries)].sort();
  const scenesDir = path.join(inputs.projectDir, "scenes");
  const inScenes = entries.every((e) => !path.relative(scenesDir, e).startsWith(".."));
  const hash = createHash("sha256");
  const part = (label: string, value: string): void => {
    hash.update(`${label}\0${value}\0`);
  };
  part("harness", hashDirectory(path.join(PACKAGE_DIR, "harness")));
  part("kit", hashDirectory(inputs.kitDir ?? defaultDir("@okol/kit")));
  part("verify", hashDirectory(inputs.verifyDir ?? defaultDir("@okol/verify")));
  for (const name of ["remotion", "react", "react-dom", "@remotion/bundler"]) part(`version:${name}`, inputs.versions?.[name] ?? installedVersion(name));
  part("scenes-dir", inScenes && existsSync(scenesDir) ? hashDirectory(scenesDir) : "-");
  for (const entry of entries) part(`entry:${path.relative(inputs.projectDir, entry)}`, hashDirectory(path.dirname(entry)));
  return hash.digest("hex");
}

const inflight = new Map<string, Promise<SceneBundle>>();

async function realBundler(genFile: string, outDir: string): Promise<void> {
  await bundle({
    entryPoint: path.join(PACKAGE_DIR, "harness", "index.ts"),
    rootDir: PACKAGE_DIR,
    outDir,
    enableCaching: false,
    webpackOverride: (config) => ({
      ...config,
      resolve: {
        ...config.resolve,
        alias: { ...(config.resolve?.alias as Record<string, string> | undefined), "okol-scenes": genFile },
        modules: [path.join(PACKAGE_DIR, "node_modules"), ...(config.resolve?.modules ?? ["node_modules"])],
      },
    }),
  });
}

// Lấy gói chung cho tập cảnh này: có sẵn theo hash thì dùng, chưa có thì gói đúng một lần (kể cả khi nhiều phân đoạn đòi cùng lúc).
export function ensureSceneBundle(options: SceneBundleOptions): Promise<SceneBundle> {
  const hash = sceneBundleHash(options);
  const root = options.bundleDir ?? path.join(os.tmpdir(), "okol-bundles");
  const target = path.join(root, hash);
  const files = [...new Set(options.entries)].sort();
  const keys = files.map((file) => sceneKey(options.projectDir, file));
  const memo = `${root}\0${hash}`;
  const pending = inflight.get(memo);
  if (pending !== undefined) return pending;
  const work = (async (): Promise<SceneBundle> => {
    const t0 = performance.now();
    if (existsSync(path.join(target, "index.html"))) {
      options.onPhase?.("bundle", Math.round(performance.now() - t0));
      return { serveUrl: target, hash, keys, cacheHit: true };
    }
    mkdirSync(root, { recursive: true });
    const scratch = mkdtempSync(path.join(root, `.build-${hash.slice(0, 8)}-`));
    try {
      const genFile = path.join(scratch, "scenes.generated.ts");
      writeFileSync(
        genFile,
        `${files.map((file, i) => `import { Scene as Scene${i} } from ${JSON.stringify(file)};`).join("\n")}\nexport const SCENES = { ${keys.map((key, i) => `${JSON.stringify(key)}: Scene${i}`).join(", ")} };\n`,
      );
      const out = path.join(scratch, "out");
      await (options.bundler ?? realBundler)(genFile, out);
      try {
        renameSync(out, target);
      } catch (error) {
        // Tiến trình khác vừa đặt cùng hash: nội dung giống hệt, dùng bản đó.
        if (!existsSync(path.join(target, "index.html"))) throw error;
      }
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
    options.onPhase?.("bundle", Math.round(performance.now() - t0));
    return { serveUrl: target, hash, keys, cacheHit: false };
  })();
  inflight.set(memo, work);
  // Lỗi không được kẹt trong bộ nhớ: lần sau thử lại. Thành công thì lần sau thấy thư mục trên đĩa.
  work.then(() => inflight.delete(memo), () => inflight.delete(memo));
  return work;
}
