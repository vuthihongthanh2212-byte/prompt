"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { LIBRARY, type Template } from "@/lib/library";
import { rank } from "@/lib/text";
import type { Category, Prompt } from "@/lib/types";

export default function Suggest({ prompts, catOf, onOpen, onKeep }: {
  prompts: Prompt[]; catOf: Map<string, Category>; onOpen: (id: string) => void; onKeep: (t: Template) => Promise<void>;
}) {
  const [need, setNeed] = useState("");
  const [group, setGroup] = useState("");
  const [busy, setBusy] = useState("");
  const q = useDeferredValue(need).trim();
  const mine = useMemo(() => q ? rank(q, prompts, 6).map((r) => r.item)
    : prompts.filter((p) => p.useCount > 0).sort((a, b) => b.useCount - a.useCount).slice(0, 4), [q, prompts]);
  const owned = useMemo(() => new Set(prompts.map((p) => `${p.title}\n${p.content}`)), [prompts]);
  const templates = useMemo(() => {
    const free = LIBRARY.filter((t) => !owned.has(`${t.title}\n${t.content}`) && (!group || t.category === group));
    return q ? rank(q, free, 6).map((r) => r.item) : free;
  }, [q, owned, group]);
  const groups = [...new Set(LIBRARY.map((t) => t.category))];

  return (
    <div className="suggest">
      <label>Bạn đang cần làm gì?
        <textarea rows={2} value={need} onChange={(e) => setNeed(e.target.value)} placeholder="Ví dụ: trả lời phản biện của tạp chí" />
      </label>
      {mine.length > 0 && <section><h2>{q ? "Trong kho của bạn" : "Hay dùng"}</h2>
        <ul className="rows">{mine.map((p) => {
          const c = catOf.get(p.categoryId ?? "");
          return <li key={p.id} className={`c${c?.color ?? "x"}`}><button className="row" onClick={() => onOpen(p.id)}>
            <strong>{p.title}</strong><span>{p.content.slice(0, 160)}</span><small>{c?.name ?? "Chưa phân loại"}</small></button></li>;
        })}</ul></section>}
      <section><h2>Mẫu có sẵn</h2>
        <div className="tags">{groups.map((g) => <button className="tag" key={g} aria-pressed={group === g} onClick={() => setGroup(group === g ? "" : g)}>{g}</button>)}</div>
        {templates.map((t) => (
          <details key={t.title} className="template">
            <summary><strong>{t.title}</strong><small>{t.category}</small></summary>
            <p className="prose">{t.content}</p>
            <button className="primary" disabled={!!busy} onClick={async () => { setBusy(t.title); await onKeep(t); setBusy(""); }}>
              {busy === t.title ? "Đang lưu…" : "Lưu vào kho"}</button>
          </details>
        ))}
        {!templates.length && <p className="empty">{q ? "Không có mẫu nào khớp. Thử mô tả bằng từ khác." : "Bạn đã lưu hết các mẫu ở nhóm này."}</p>}
      </section>
    </div>
  );
}
