// Ước lượng số âm tiết của một từ đọc: số cụm nguyên âm liên tiếp, tối thiểu 1.
// Từ tiếng Việt cho kết quả 1 (một từ một âm tiết); từ mượn như "espresso" cho 3.
const VOWELS = new Set(
  "aàáảãạăằắẳẵặâầấẩẫậeèéẻẽẹêềếểễệiìíỉĩịoòóỏõọôồốổỗộơờớởỡợuùúủũụưừứửữựyỳýỷỹỵ",
);

export function countSyllables(word: string): number {
  let groups = 0;
  let inGroup = false;
  for (const ch of word.normalize("NFC").toLowerCase()) {
    const isVowel = VOWELS.has(ch);
    if (isVowel && !inGroup) groups += 1;
    inGroup = isVowel;
  }
  return Math.max(1, groups);
}
