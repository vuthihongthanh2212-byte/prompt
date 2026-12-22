"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { reviewPrompt, suggestTags, variablesOf, type createClassifier } from "@/lib/text";
import { LIMITS, type Category, type Prompt } from "@/lib/types";
import Modal from "./Modal";

export type Draft = Pick<Prompt, "title" | "content" | "note" | "tags" | "favorite" | "categoryId"> & { id?: string };

export default function Editor({ initial, categories, knownTags, classify, onSave, onClose }: {
  initial: Draft; categories: Category[]; knownTags: string[]; classify: ReturnType<typeof createClassifier>;
  onSave: (d: Draft) => Promise<void>; onClose: () => void;
}) {
  const [d, setD] = useState(initial);
  const [tagText, setTagText] = useState(initial.tags.join(", "));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const tags = tagText.split(",").map((t) => t.trim()).filter(Boolean);
  const later = useDeferredValue(d);

  const guess = useMemo(() => classify(later.title, later.content), [classify, later.title, later.content]);
  const newTags = suggestTags(later.title, later.content, tags, knownTags);
  const tips = reviewPrompt(later.content);
  const vars = variablesOf(later.content);
  const dirty = tagText !== initial.tags.join(", ") || (["title", "content", "note", "categoryId"] as const).some((k) => d[k] !== initial[k]);

  return (
    <Modal wide title={d.id ? "Sửa prompt" : "Thêm prompt"} onClose={() => { if (!dirty || confirm("Bỏ những thay đổi chưa lưu?")) onClose(); }}>
      <form className="editor" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try { await onSave({ ...d, tags }); } catch (err) { setError((err as Error).message); setBusy(false); }
      }}>
        <label>Tiêu đề<input value={d.title} maxLength={LIMITS.title} required autoFocus onChange={(e) => set({ title: e.target.value })} /></label>
        <label>Nội dung prompt
          <textarea className="prose" rows={11} value={d.content} maxLength={LIMITS.content} required onChange={(e) => set({ content: e.target.value })} />
          <small>{vars.length ? <>Chỗ trống: {vars.map((v) => <mark key={v}>{v}</mark>)}</> : <>Gõ {"{{tên}}"} để tạo chỗ trống, điền mỗi khi dùng.</>}</small>
        </label>
        {tips.length > 0 && <fieldset><legend>Gợi ý để prompt rõ hơn</legend>
          {tips.map((t) => <button type="button" key={t.id} onClick={() => set({ content: t.where === "start" ? t.insert + d.content.trimStart() : d.content.trimEnd() + t.insert })}>{t.label}</button>)}
        </fieldset>}
        <div className="pair">
          <label>Danh mục
            <select value={d.categoryId ?? ""} onChange={(e) => set({ categoryId: e.target.value || null })}>
              <option value="">Chưa phân loại</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>Nhãn, cách nhau bằng dấu phẩy<input value={tagText} onChange={(e) => setTagText(e.target.value)} /></label>
        </div>
        {((guess && guess.category.id !== d.categoryId) || newTags.length > 0) && <fieldset><legend>Gợi ý phân loại</legend>
          {guess && guess.category.id !== d.categoryId && <button type="button" onClick={() => set({ categoryId: guess.category.id })}>
            Xếp vào {guess.category.name}{guess.reasons.length > 0 && <small> vì có “{guess.reasons.join("”, “")}”</small>}</button>}
          {newTags.map((t) => <button type="button" key={t} onClick={() => setTagText([...tags, t].join(", "))}>Thêm nhãn {t}</button>)}
        </fieldset>}
        <label>Ghi chú<textarea rows={2} value={d.note} maxLength={LIMITS.note} onChange={(e) => set({ note: e.target.value })} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button className="primary" disabled={busy}>{busy ? "Đang lưu…" : "Lưu prompt"}</button></div>
      </form>
    </Modal>
  );
}
