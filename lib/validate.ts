import { HttpError } from "./http";
import { LIMITS } from "./types";

/** Bỏ ký tự Postgres không lưu được (NUL, surrogate lẻ) rồi chuẩn hoá Unicode. */
export const clean = (v: unknown) =>
  typeof v === "string" ? v.replaceAll("\0", "").toWellFormed().normalize("NFC").trim() : "";

export function email(v: unknown) {
  const e = clean(v).toLowerCase();
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new HttpError(400, "Email chưa đúng định dạng.");
  return e;
}

export function password(v: unknown) {
  if (typeof v !== "string" || v.length < 8) throw new HttpError(400, "Mật khẩu cần ít nhất 8 ký tự.");
  if (v.length > 200) throw new HttpError(400, "Mật khẩu dài quá 200 ký tự.");
  return v;
}

function text(v: unknown, max: number, label: string, required = false) {
  const s = clean(v);
  if (required && !s) throw new HttpError(400, `${label} không được để trống.`);
  if (s.length > max) throw new HttpError(400, `${label} dài quá ${max.toLocaleString("vi-VN")} ký tự.`);
  return s;
}

export function tags(v: unknown) {
  if (!Array.isArray(v)) return [];
  const seen = new Map<string, string>();
  for (const t of v) {
    const s = clean(t).replace(/^#+/, "").slice(0, LIMITS.tag).toWellFormed().trim();
    if (s && !seen.has(s.toLowerCase())) seen.set(s.toLowerCase(), s);
  }
  return [...seen.values()].slice(0, LIMITS.tags);
}

export const promptFields = (b: Record<string, unknown>) => ({
  title: text(b.title, LIMITS.title, "Tiêu đề", true),
  content: text(b.content, LIMITS.content, "Nội dung prompt", true),
  note: text(b.note, LIMITS.note, "Ghi chú"),
  tags: tags(b.tags),
  favorite: b.favorite === true,
});

export const categoryName = (v: unknown) => text(v, LIMITS.category, "Tên danh mục", true);

export const uuidOrNull = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
