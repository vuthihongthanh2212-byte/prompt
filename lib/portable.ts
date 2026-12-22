import { LIMITS, type Category, type PortablePrompt, type Prompt } from "./types.ts";

/* ---------- Xuất ---------- */

export function toFile(prompts: Prompt[], categories: Category[]) {
  const names = new Map(categories.map((c) => [c.id, c.name]));
  return JSON.stringify({
    app: "kho-prompt",
    version: 1,
    exportedAt: new Date().toISOString(),
    prompts: prompts.map((p): PortablePrompt => ({
      title: p.title,
      content: p.content,
      note: p.note,
      category: names.get(p.categoryId ?? "") ?? "",
      tags: p.tags,
      favorite: p.favorite,
      useCount: p.useCount,
      createdAt: p.createdAt,
    })),
  }, null, 2);
}

/* ---------- Nhập ---------- */

const KEYS = {
  title: ["title", "name", "act", "tieude", "ten", "heading"],
  content: ["content", "prompt", "text", "body", "template", "noidung", "value", "instruction"],
  note: ["note", "description", "notes", "ghichu", "mota", "desc"],
  category: ["category", "folder", "group", "danhmuc", "phanloai", "type", "topic", "chude"],
  tags: ["tags", "labels", "keywords", "nhan", "tag"],
  favorite: ["favorite", "favourite", "starred", "pinned", "isfavorite", "yeuthich"],
};

const key = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z]/g, "");

function str(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  if (Array.isArray(v) && v.every((x) => typeof x === "string")) return v.join("\n").trim();
  if (v && typeof v === "object" && "name" in v) return str((v as { name: unknown }).name);
  return "";
}

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

export type Parsed = { prompts: PortablePrompt[]; rejected: { at: number; why: string }[] };

function readOne(raw: unknown, fallbackTitle = ""): PortablePrompt | string {
  if (typeof raw === "string") raw = { content: raw };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return "không phải là một prompt";
  const o = new Map(Object.entries(raw).map(([k, v]) => [key(k), v]));
  const pick = (names: string[]) => names.map((n) => o.get(n)).find((v) => v !== undefined && v !== null && v !== "");
  const content = str(pick(KEYS.content));
  if (!content) return "không có nội dung";
  if (content.length > LIMITS.content) return `nội dung dài quá ${LIMITS.content.toLocaleString("vi-VN")} ký tự`;
  const t = pick(KEYS.tags);
  const tags = (Array.isArray(t) ? t.map(str) : str(t).split(/[,;]/)).map((s) => s.trim().replace(/^#+/, "").trim()).filter(Boolean);
  const fav = pick(KEYS.favorite);
  const created = o.get("createdat");
  const uses = o.get("usecount");
  return {
    title: cut(str(pick(KEYS.title)) || fallbackTitle || content.split("\n")[0], str(pick(KEYS.title)) ? LIMITS.title : 80),
    content,
    note: cut(str(pick(KEYS.note)), LIMITS.note),
    category: cut(str(pick(KEYS.category)), LIMITS.category),
    tags: tags.slice(0, LIMITS.tags),
    favorite: fav === true || fav === "true" || fav === 1,
    ...(typeof uses === "number" ? { useCount: uses } : {}),
    ...(typeof created === "string" ? { createdAt: created } : {}),
  };
}

/** Đọc tệp của app này, mảng prompt, {prompts|items|data: [...]}, hoặc {"tên": "nội dung"}. */
export function parseFile(source: string): Parsed {
  let data: unknown;
  try {
    data = JSON.parse(source.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("Tệp này không phải JSON hợp lệ. Hãy kiểm tra dấu phẩy, dấu ngoặc rồi chọn lại.");
  }
  let entries: [string, unknown][] | null = null;
  if (Array.isArray(data)) entries = data.map((v) => ["", v]);
  else if (data && typeof data === "object") {
    const o = data as Record<string, unknown>;
    const list = ["prompts", "items", "data", "results", "templates"].map((k) => o[k]).find(Array.isArray);
    if (list) entries = (list as unknown[]).map((v) => ["", v]);
    else if (typeof readOne(o) !== "string") entries = [["", o]];
    else entries = Object.entries(o.prompts && typeof o.prompts === "object" ? o.prompts : o);
  }
  if (!entries?.length) throw new Error("Tệp không chứa prompt nào.");
  const out: Parsed = { prompts: [], rejected: [] };
  entries.forEach(([name, v], i) => {
    const r = readOne(v, name);
    if (typeof r === "string") out.rejected.push({ at: i + 1, why: r });
    else out.prompts.push(r);
  });
  if (!out.prompts.length) throw new Error("Không tìm thấy prompt nào trong tệp. Mỗi mục cần có trường “content” hoặc “prompt”.");
  return out;
}

/** Chia lô để không vượt giới hạn 4,5 MB mỗi yêu cầu của Vercel. */
export function batches(prompts: PortablePrompt[], maxBytes = 2_500_000) {
  const enc = new TextEncoder();
  const out: PortablePrompt[][] = [];
  let size = 0;
  for (const p of prompts) {
    const n = enc.encode(JSON.stringify(p)).length;
    if (!out.length || out.at(-1)!.length >= LIMITS.importBatch || size + n > maxBytes) { out.push([]); size = 0; }
    out.at(-1)!.push(p);
    size += n;
  }
  return out;
}
