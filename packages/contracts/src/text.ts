// Chuẩn hoá chữ để so khớp. Cùng quy tắc với @okol/voice (words.ts): NFC, chữ thường, bỏ dấu câu ở hai đầu.
export function normalizeWord(word: string): string {
  return word
    .normalize("NFC")
    .toLowerCase()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

export function splitWords(text: string): string[] {
  return text
    .split(/\s+/u)
    .map((word) => word.trim())
    .filter((word) => normalizeWord(word) !== "");
}

// Một câu đã chuẩn hoá: các từ nối bằng một khoảng trắng.
export function normalizeLine(text: string): string {
  return splitWords(text).map(normalizeWord).join(" ");
}
