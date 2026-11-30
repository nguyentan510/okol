// Bộ tách từ tối thiểu cho lint: bỏ chú thích, thay nội dung chuỗi và regex bằng dấu mốc,
// để các mẫu cấm không khớp nhầm vào chữ trong chuỗi hay chú thích. Giữ nguyên số dòng.

export interface Sanitized {
  // Mã sau khi bỏ chú thích; chuỗi thành "\u0001<chỉ số>\u0001", regex thành /\u0002/.
  readonly code: string;
  readonly strings: readonly string[];
}

const REGEX_PREFIX = new Set(["", "(", ",", "=", ":", "[", "!", "&", "|", "?", "{", "}", ";", "+", "-", "*", "%", "<", ">", "~", "^"]);

export function sanitize(source: string): Sanitized {
  const strings: string[] = [];
  let out = "";
  let i = 0;
  // Ngăn xếp độ sâu ngoặc nhọn cho các biểu thức ${...} lồng trong chuỗi mẫu.
  const templateDepths: number[] = [];
  let braceDepth = 0;

  const lastSignificant = (): string => {
    for (let k = out.length - 1; k >= 0; k--) {
      const ch = out[k] as string;
      if (!/\s/.test(ch)) return ch;
    }
    return "";
  };
  const keepNewlines = (text: string): string => text.replace(/[^\n]/g, " ");

  const readTemplate = (): void => {
    // i đang ở ký tự đầu của phần chuỗi mẫu (sau ` hoặc sau }).
    let text = "";
    while (i < source.length) {
      const ch = source[i] as string;
      if (ch === "\\") {
        text += source.slice(i, i + 2);
        i += 2;
      } else if (ch === "`") {
        i += 1;
        strings.push(text);
        out += `\u0001${strings.length - 1}\u0001\``;
        return;
      } else if (ch === "$" && source[i + 1] === "{") {
        i += 2;
        strings.push(text);
        out += `\u0001${strings.length - 1}\u0001\${`;
        templateDepths.push(braceDepth);
        braceDepth += 1;
        return;
      } else {
        text += ch;
        i += 1;
      }
    }
  };

  while (i < source.length) {
    const ch = source[i] as string;
    const next = source[i + 1];
    if (ch === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      i = end === -1 ? source.length : end;
    } else if (ch === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end === -1 ? source.length : end + 2;
      out += keepNewlines(source.slice(i, stop));
      i = stop;
    } else if (ch === '"' || ch === "'") {
      let text = "";
      i += 1;
      while (i < source.length && source[i] !== ch && source[i] !== "\n") {
        if (source[i] === "\\") {
          text += source.slice(i, i + 2);
          i += 2;
        } else {
          text += source[i];
          i += 1;
        }
      }
      i += 1;
      strings.push(text);
      out += `${ch}\u0001${strings.length - 1}\u0001${ch}`;
    } else if (ch === "`") {
      i += 1;
      out += "`";
      readTemplate();
    } else if (ch === "{") {
      braceDepth += 1;
      out += ch;
      i += 1;
    } else if (ch === "}") {
      braceDepth -= 1;
      i += 1;
      if (templateDepths.length > 0 && templateDepths[templateDepths.length - 1] === braceDepth) {
        templateDepths.pop();
        out += "}";
        readTemplate();
      } else {
        out += ch;
      }
    } else if (ch === "/" && REGEX_PREFIX.has(lastSignificant())) {
      // Literal regex: bỏ tới dấu / không nằm trong lớp [...] và không bị thoát.
      let k = i + 1;
      let inClass = false;
      while (k < source.length && source[k] !== "\n") {
        const c = source[k] as string;
        if (c === "\\") k += 2;
        else if (c === "[") { inClass = true; k += 1; }
        else if (c === "]") { inClass = false; k += 1; }
        else if (c === "/" && !inClass) break;
        else k += 1;
      }
      k += 1;
      while (k < source.length && /[a-z]/i.test(source[k] as string)) k += 1;
      out += "/\u0002/";
      i = k;
    } else {
      out += ch;
      i += 1;
    }
  }
  return { code: out, strings };
}
