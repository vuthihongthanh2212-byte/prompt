"use client";
import { useMemo, useState } from "react";
import { batches, parseFile, type Parsed } from "@/lib/portable";
import type { createClassifier } from "@/lib/text";
import type { Category } from "@/lib/types";
import { api } from "./api";
import Modal from "./Modal";

const MAX_MB = 25;

export default function ImportDialog({ categories, classify, onClose, onDone, onPartial }: {
  categories: Category[]; classify: ReturnType<typeof createClassifier>; onClose: () => void; onDone: (m: string) => Promise<void>; onPartial: () => Promise<void>;
}) {
  const [file, setFile] = useState<(Parsed & { name: string }) | null>(null);
  const [auto, setAuto] = useState(true);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<number | null>(null);

  const ready = useMemo(() => file?.prompts.map((p) => (p.category || !auto ? p : { ...p, category: classify(p.title, p.content, p.tags)?.category.name ?? "" })) ?? [], [file, auto, classify]);
  const bare = file?.prompts.filter((p) => !p.category).length ?? 0;
  const guessed = bare - ready.filter((p) => !p.category).length;
  const fresh = [...new Set(ready.map((p) => p.category).filter((n) => n && !categories.some((c) => c.name.toLowerCase() === n.toLowerCase())))];

  async function pick(f?: File) {
    setError("");
    setFile(null);
    if (!f) return;
    try {
      if (f.size > MAX_MB * 1e6) throw new Error(`Tệp lớn hơn ${MAX_MB} MB. Hãy tách thành nhiều tệp nhỏ.`);
      setFile({ ...parseFile(await f.text()), name: f.name });
    } catch (e) { setError((e as Error).message); }
  }

  async function run() {
    setError("");
    let added = 0, skipped = 0, sent = 0;
    try {
      for (const b of batches(ready)) {
        setProgress(sent);
        const r = await api<{ added: number; skipped: number }>("prompts/import", "POST", { prompts: b });
        added += r.added; skipped += r.skipped; sent += b.length;
      }
      await onDone(`Đã nhập ${added} prompt.${skipped ? ` Bỏ qua ${skipped} bản trùng.` : ""}`);
    } catch (e) {
      setError(`${(e as Error).message} Đã nhập được ${added} prompt; bấm nhập lại để tiếp tục, bản đã có sẽ được bỏ qua.`);
      setProgress(null);
      if (added) void onPartial();
    }
  }

  return (
    <Modal title="Nhập JSON" onClose={() => { if (progress === null) onClose(); }}>
      <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void pick(e.dataTransfer.files[0]); }}>
        <span>{file ? file.name : "Chọn tệp .json hoặc thả vào đây"}</span>
        <input type="file" accept=".json,application/json" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {!file && !error && <details><summary>Tệp cần có dạng nào?</summary>
        <pre>{`[
  {
    "title": "Tên prompt",
    "content": "Nội dung, có thể có {{chỗ trống}}",
    "category": "Nghiên cứu",
    "tags": ["bài báo"]
  }
]`}</pre><p>Chỉ “content” (hoặc “prompt”) là bắt buộc.</p></details>}
      {file && <>
        <p><strong>{file.prompts.length} prompt</strong> sẵn sàng nhập. Bản trùng cả tiêu đề và nội dung sẽ được bỏ qua.</p>
        <ul className="peek">{file.prompts.slice(0, 4).map((p, i) => <li key={i}>{p.title}</li>)}{file.prompts.length > 4 && <li>và {file.prompts.length - 4} prompt khác</li>}</ul>
        {bare > 0 && <label className="check"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
          Tự phân loại {bare} prompt chưa có danh mục{auto && ` (đoán được ${guessed})`}</label>}
        {fresh.length > 0 && <p>Danh mục mới sẽ tạo: {fresh.slice(0, 8).join(", ")}{fresh.length > 8 && ` và ${fresh.length - 8} danh mục khác`}.</p>}
        {file.rejected.length > 0 && <p className="error">Bỏ {file.rejected.length} mục lỗi: {file.rejected.slice(0, 4).map((r) => `mục ${r.at} ${r.why}`).join("; ")}{file.rejected.length > 4 && "…"}.</p>}
      </>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions"><button className="primary" disabled={!file || progress !== null} onClick={() => void run()}>
        {progress !== null ? `Đang nhập ${progress}/${ready.length}…` : file ? `Nhập ${ready.length} prompt` : "Nhập"}</button></div>
    </Modal>
  );
}
