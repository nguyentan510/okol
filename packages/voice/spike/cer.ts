// Tỷ lệ lỗi ký tự (CER) giữa lời đọc và lời Whisper chép lại.
// Chuẩn hoá trước khi so: NFC, chữ thường, bỏ dấu câu, gộp khoảng trắng. Dấu thanh giữ nguyên: sai dấu là sai chữ.
export function normalizeForCer(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function editDistance(a: readonly string[], b: readonly string[]): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row.push(Math.min((prev[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost));
    }
    prev = row;
  }
  return prev[b.length] ?? 0;
}

export interface CerResult {
  edits: number;
  referenceChars: number;
  cer: number;
}

export function cer(reference: string, hypothesis: string): CerResult {
  const ref = Array.from(normalizeForCer(reference));
  const hyp = Array.from(normalizeForCer(hypothesis));
  const edits = editDistance(ref, hyp);
  return { edits, referenceChars: ref.length, cer: ref.length === 0 ? (hyp.length === 0 ? 0 : 1) : edits / ref.length };
}
