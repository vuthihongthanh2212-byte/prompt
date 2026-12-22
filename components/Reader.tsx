"use client";
import { useMemo, useState } from "react";
import { fillVariables, rank, splitVariables, variablesOf } from "@/lib/text";
import type { Category, Prompt } from "@/lib/types";

const date = (s: string) => new Date(s).toLocaleDateString("vi-VN");

export default function Reader({ prompt: p, category, all, star, onBack, onEdit, onDelete, onOpen, onUsed, say }: {
  prompt: Prompt; category?: Category; all: Prompt[]; star: React.ReactNode;
  onBack: () => void; onEdit: () => void; onDelete: () => void; onOpen: (id: string) => void; onUsed: () => void; say: (t: string, bad?: boolean) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const parts = useMemo(() => splitVariables(p.content), [p.content]);
  const vars = variablesOf(p.content);
  const left = vars.filter((v) => !(Object.hasOwn(values, v) && values[v].trim())).length;
  const near = useMemo(() => rank(`${p.title} ${p.tags.join(" ")}`, all.filter((x) => x.id !== p.id), 3),
    // Lượt dùng thay đổi không ảnh hưởng tới độ giống nhau.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [p.id, p.title, p.tags, all.length]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(fillVariables(p.content, values));
      say(left ? `Đã sao chép. Còn ${left} chỗ trống chưa điền.` : "Đã sao chép prompt.");
      onUsed();
    } catch {
      say("Trình duyệt không cho sao chép. Hãy bôi đen nội dung rồi sao chép bằng tay.", true);
    }
  }

  return (
    <article className={`c${category?.color ?? "x"}`}>
      <button className="back" onClick={onBack}>Quay lại danh sách</button>
      <header>
        <p className="where"><i className="dot" />{category?.name ?? "Chưa phân loại"}</p>
        <h2>{p.title}</h2>{star}
      </header>
      <div className="act">
        <button className="primary" onClick={() => void copy()}>Sao chép prompt</button>
        <button onClick={onEdit}>Sửa</button>
        <button onClick={onDelete}>Xoá</button>
        {vars.length > 0 && <span>{left ? `Còn ${left}/${vars.length} chỗ trống` : "Đã điền đủ"}</span>}
      </div>
      <div className="prose body">
        {parts.map((x, i) => "text" in x ? <span key={i}>{x.text}</span> : (
          <textarea key={i} className="slot" rows={1} aria-label={x.variable} placeholder={x.variable}
            cols={Math.min(60, Math.max(x.variable.length, values[x.variable]?.length ?? 0) + 1)}
            value={Object.hasOwn(values, x.variable) ? values[x.variable] : ""}
            onChange={(e) => setValues({ ...values, [x.variable]: e.target.value })} />
        ))}
      </div>
      {p.note && <section><h3>Ghi chú</h3><p className="note">{p.note}</p></section>}
      {p.tags.length > 0 && <p className="tags">{p.tags.map((t) => <span className="tag" key={t}>{t}</span>)}</p>}
      <p className="meta">Tạo ngày {date(p.createdAt)}, sửa ngày {date(p.updatedAt)}{p.lastUsedAt && `, dùng gần nhất ngày ${date(p.lastUsedAt)}`}.</p>
      {near.length > 0 && <section><h3>Prompt gần giống</h3>
        {near.map(({ item }) => <button className="link" key={item.id} onClick={() => onOpen(item.id)}>{item.title}</button>)}</section>}
    </article>
  );
}
