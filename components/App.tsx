"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fold, createClassifier, matches } from "@/lib/text";
import { toFile } from "@/lib/portable";
import type { Template } from "@/lib/library";
import type { Category, Prompt } from "@/lib/types";
import { api } from "./api";
import Editor, { type Draft } from "./Editor";
import ImportDialog from "./ImportDialog";
import { Mark } from "./Login";
import Modal from "./Modal";
import Reader from "./Reader";
import Suggest from "./Suggest";

type View = "all" | "favorite" | "none" | "suggest" | `c:${string}`;
type Sort = "updated" | "used" | "title";
const PAGE = 100;

export default function App({ email, hasPassword }: { email: string; hasPassword: boolean }) {
  const [prompts, setPrompts] = useState<Prompt[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadError, setLoadError] = useState("");
  const [view, setView] = useState<View>("all");
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("");
  const [sort, setSort] = useState<Sort>("updated");
  const [shown, setShown] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dialog, setDialog] = useState<"import" | "export" | "account" | "newCategory" | "renameCategory" | null>(null);
  const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null);
  const [menu, setMenu] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const say = useCallback((text: string, bad = false) => {
    clearTimeout(timer.current);
    setToast({ text, bad });
    timer.current = setTimeout(() => setToast(null), bad ? 7000 : 3500);
  }, []);
  /** Chạy thao tác, lỗi thì báo lên màn hình. */
  const attempt = useCallback(async (fn: () => Promise<void>) => {
    try { await fn(); } catch (e) { say((e as Error).message, true); }
  }, [say]);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const cats = api<{ categories: Category[] }>("categories");
      cats.catch(() => {});
      const all: Prompt[] = [];
      let after: string | null = null;
      do {
        const page: { prompts: Prompt[]; next: string | null } = await api(`prompts${after ? `?after=${after}` : ""}`);
        all.push(...page.prompts);
        after = page.next;
      } while (after);
      setCategories((await cats).categories);
      setPrompts(all);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const list = useMemo(() => prompts ?? [], [prompts]);
  const catOf = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const classify = useMemo(() => createClassifier(categories, list), [categories, list]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of list) m.set(p.categoryId ?? "none", (m.get(p.categoryId ?? "none") ?? 0) + 1);
    return m;
  }, [list]);
  const knownTags = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of list) for (const t of p.tags) m.set(t, (m.get(t) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  }, [list]);

  const inView = useMemo(() => list.filter((p) =>
    view === "all" || view === "suggest" ? true : view === "favorite" ? p.favorite : view === "none" ? !p.categoryId : p.categoryId === view.slice(2)), [list, view]);
  const viewTags = useMemo(() => knownTags.filter((t) => inView.some((p) => p.tags.includes(t))).slice(0, 12), [knownTags, inView]);
  const visible = useMemo(() => {
    const out = inView.filter((p) => (!tag || p.tags.includes(tag)) && (!q.trim() || matches(p, catOf.get(p.categoryId ?? "")?.name ?? "", q.trim())));
    const by: Record<Sort, (a: Prompt, b: Prompt) => number> = {
      updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
      used: (a, b) => b.useCount - a.useCount || b.updatedAt.localeCompare(a.updatedAt),
      title: (a, b) => a.title.localeCompare(b.title, "vi"),
    };
    return out.sort(by[sort]);
  }, [inView, tag, q, sort, catOf]);

  const guesses = useMemo(() => (view !== "none" ? [] : inView.flatMap((p) => {
    const g = classify(p.title, p.content, p.tags);
    return g ? [{ id: p.id, categoryId: g.category.id }] : [];
  })), [view, inView, classify]);

  const open = list.find((p) => p.id === openId) ?? null;
  const category = view.startsWith("c:") ? catOf.get(view.slice(2)) : undefined;
  const viewName = { all: "Tất cả", favorite: "Yêu thích", none: "Chưa phân loại", suggest: "Gợi ý" }[view as "all"] ?? category?.name ?? "";

  const go = (v: View) => { setView(v); setTag(""); setShown(PAGE); setMenu(false); setOpenId(null); };
  const put = (p: Prompt) => setPrompts((l) => (l?.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? p : x)) : [p, ...(l ?? [])]));

  async function save(d: Draft) {
    const saved = await api<Prompt>(d.id ? `prompts/${d.id}` : "prompts", d.id ? "PUT" : "POST", d);
    put(saved);
    setDraft(null);
    if (!d.id && view !== "suggest") { setView("all"); setQ(""); setTag(""); }
    setOpenId(saved.id);
    say("Đã lưu prompt.");
  }
  const newDraft = (): Draft => ({ title: "", content: "", note: "", tags: [], favorite: view === "favorite", categoryId: category?.id ?? null });
  const favorite = (p: Prompt) => attempt(async () => put(await api<Prompt>(`prompts/${p.id}`, "PATCH", { favorite: !p.favorite })));
  const used = (p: Prompt) => { void api<Prompt>(`prompts/${p.id}/use`, "POST").then(put).catch(() => {}); };
  const remove = (p: Prompt) => {
    if (!confirm(`Xoá vĩnh viễn “${p.title}”? Không thể khôi phục.`)) return;
    void attempt(async () => {
      await api(`prompts/${p.id}`, "DELETE");
      setPrompts((l) => l!.filter((x) => x.id !== p.id));
      setOpenId(null);
      say("Đã xoá prompt.");
    });
  };
  const keep = (t: Template) => attempt(async () => {
    const c = categories.find((x) => fold(x.name) === fold(t.category));
    const saved = await api<Prompt>("prompts", "POST", { ...t, note: "", favorite: false, categoryId: c?.id ?? null });
    put(saved);
    setOpenId(saved.id);
    say("Đã lưu mẫu vào kho.");
  });
  const fileAll = () => attempt(async () => {
    const { updated } = await api<{ updated: number }>("prompts/bulk", "POST", { items: guesses });
    await load();
    say(`Đã xếp ${updated} prompt vào danh mục.`);
  });
  const removeCategory = (c: Category) => {
    const n = counts.get(c.id) ?? 0;
    if (!confirm(`Xoá danh mục “${c.name}”?${n ? ` ${n} prompt bên trong sẽ chuyển sang Chưa phân loại.` : ""}`)) return;
    void attempt(async () => {
      await api(`categories/${c.id}`, "DELETE");
      setCategories((l) => l.filter((x) => x.id !== c.id));
      setPrompts((l) => l!.map((p) => (p.categoryId === c.id ? { ...p, categoryId: null } : p)));
      go("all");
      say("Đã xoá danh mục.");
    });
  };
  function download(items: Prompt[]) {
    const url = URL.createObjectURL(new Blob([toFile(items, categories)], { type: "application/json" }));
    const d = new Date();
    const a = Object.assign(document.createElement("a"), {
      href: url, download: `kho-prompt-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`,
    });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setDialog(null);
    say(`Đã xuất ${items.length} prompt.`);
  }

  const nav = (v: View, label: string, n?: number, color?: number) => (
    <button key={v} className="nav" aria-current={view === v ? "page" : undefined} onClick={() => go(v)}>
      {color !== undefined && <i className={`dot c${color}`} />}<span>{label}</span>{n !== undefined && <b>{n}</b>}
    </button>
  );

  return (
    <div className={`app ${open ? "reading" : ""} ${view === "suggest" ? "suggesting" : ""}`}>
      <aside className={menu ? "side open" : "side"}>
        <p className="brand"><Mark /> Kho Prompt</p>
        <nav aria-label="Kho">
          {nav("all", "Tất cả", list.length)}
          {nav("suggest", "Gợi ý")}
          {nav("favorite", "Yêu thích", list.filter((p) => p.favorite).length)}
          {nav("none", "Chưa phân loại", counts.get("none") ?? 0)}
          <h2>Danh mục</h2>
          {categories.map((c) => nav(`c:${c.id}`, c.name, counts.get(c.id) ?? 0, c.color))}
          <button className="nav add" onClick={() => setDialog("newCategory")}>Thêm danh mục</button>
        </nav>
        <button className="nav account" onClick={() => setDialog("account")}><span>{email}</span></button>
      </aside>
      {menu && <button className="scrim" aria-label="Đóng danh mục" onClick={() => setMenu(false)} />}

      <section className="list" aria-label={viewName}>
        <header>
          <button className="menu-btn" onClick={() => setMenu(true)}>Danh mục</button>
          <h1>{viewName}</h1>
          <button className="primary" onClick={() => setDraft(newDraft())}>Thêm prompt</button>
          <div className="tools">
            <button onClick={() => setDialog("import")}>Nhập JSON</button>
            <button onClick={() => setDialog("export")} disabled={!list.length}>Xuất JSON</button>
            {category && <><button onClick={() => setDialog("renameCategory")}>Đổi tên</button><button onClick={() => removeCategory(category)}>Xoá danh mục</button></>}
          </div>
        </header>

        {loadError ? (
          <div className="empty"><p>{loadError}</p><button onClick={() => void load()}>Tải lại</button></div>
        ) : !prompts ? <p className="empty" role="status">Đang mở kho…</p>
        : view === "suggest" ? <Suggest prompts={list} catOf={catOf} onOpen={setOpenId} onKeep={keep} />
        : <>
          <div className="filters">
            <input type="search" placeholder="Tìm trong tiêu đề, nội dung, nhãn" aria-label="Tìm prompt" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} />
            <select aria-label="Sắp xếp" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="updated">Mới sửa</option><option value="used">Hay dùng</option><option value="title">Tên A–Z</option>
            </select>
            {viewTags.length > 0 && <div className="tags">{viewTags.map((t) => (
              <button key={t} className="tag" aria-pressed={tag === t} onClick={() => setTag(tag === t ? "" : t)}>{t}</button>))}</div>}
          </div>
          {guesses.length > 0 && <div className="notice"><p>Đoán được danh mục cho {guesses.length} trong {inView.length} prompt.</p><button onClick={() => void fileAll()}>Xếp vào danh mục</button></div>}
          <ul className="rows">
            {visible.slice(0, shown).map((p) => {
              const c = catOf.get(p.categoryId ?? "");
              return (
                <li key={p.id} className={`c${c?.color ?? "x"}`}>
                  <button className="row" aria-current={openId === p.id || undefined} onClick={() => setOpenId(p.id)}>
                    <strong>{p.title}</strong>
                    <span>{p.content.slice(0, 160)}</span>
                    <small>{c?.name ?? "Chưa phân loại"}{p.useCount > 0 && <em>Đã dùng {p.useCount} lần</em>}</small>
                  </button>
                  <Star on={p.favorite} title={p.title} onClick={() => void favorite(p)} />
                </li>
              );
            })}
          </ul>
          {visible.length > shown && <button className="more" onClick={() => setShown(shown + PAGE)}>Hiện thêm ({visible.length - shown})</button>}
          {!visible.length && <div className="empty">
            {!list.length ? <>
              <p>Kho đang trống. Thêm prompt đầu tiên, nhập từ tệp JSON, hoặc chọn một mẫu có sẵn.</p>
              <button onClick={() => go("suggest")}>Xem mẫu có sẵn</button>
            </> : q || tag ? <>
              <p>Không có prompt nào khớp.</p><button onClick={() => { setQ(""); setTag(""); }}>Bỏ bộ lọc</button>
            </> : <p>{view === "favorite" ? "Bấm ngôi sao cạnh một prompt để đưa vào đây." : view === "none" ? "Mọi prompt đều đã có danh mục." : "Danh mục này chưa có prompt."}</p>}
          </div>}
        </>}
      </section>

      <section className="reader" aria-label="Nội dung prompt">
        {open ? <Reader key={open.id} prompt={open} category={catOf.get(open.categoryId ?? "")} all={list}
          onBack={() => setOpenId(null)} onEdit={() => setDraft({ ...open })} onDelete={() => remove(open)} onOpen={setOpenId}
          onUsed={() => used(open)} say={say} star={<Star on={open.favorite} title={open.title} onClick={() => void favorite(open)} />} />
          : <p className="empty">Chọn một prompt để đọc và điền chỗ trống.</p>}
      </section>

      {draft && <Editor initial={draft} categories={categories} knownTags={knownTags} classify={classify} onSave={save} onClose={() => setDraft(null)} />}
      {dialog === "import" && <ImportDialog categories={categories} classify={classify} onClose={() => setDialog(null)} onDone={async (m) => { setDialog(null); await load(); go("all"); say(m); }} onPartial={load} />}
      {dialog === "export" && <Modal title="Xuất JSON" onClose={() => setDialog(null)}>
        <p>Tệp gồm tiêu đề, nội dung, ghi chú, danh mục, nhãn và dấu yêu thích. Có thể nhập lại vào app này.</p>
        <div className="actions">
          {view !== "suggest" && visible.length > 0 && visible.length < list.length && <button onClick={() => download(visible)}>Xuất {visible.length} prompt đang hiện</button>}
          <button className="primary" onClick={() => download(list)}>Xuất cả kho ({list.length})</button>
        </div>
      </Modal>}
      {(dialog === "newCategory" || (dialog === "renameCategory" && category)) && <NameDialog
        title={dialog === "newCategory" ? "Thêm danh mục" : "Đổi tên danh mục"} value={dialog === "newCategory" ? "" : category!.name}
        onClose={() => setDialog(null)} onSave={async (name) => {
          const c = await api<Category>(dialog === "newCategory" ? "categories" : `categories/${category!.id}`, dialog === "newCategory" ? "POST" : "PATCH", { name });
          setCategories((l) => (l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [...l, c]));
          setDialog(null);
          say("Đã lưu danh mục.");
        }} />}
      {dialog === "account" && <Account email={email} hasPassword={hasPassword} onClose={() => setDialog(null)} say={say} />}
      <div className={`toast ${toast ? "on" : ""} ${toast?.bad ? "bad" : ""}`} role="status">{toast?.text}</div>
    </div>
  );
}

function Star({ on, title, onClick }: { on: boolean; title: string; onClick: () => void }) {
  return (
    <button className="star" aria-pressed={on} aria-label={`Yêu thích: ${title}`} onClick={onClick}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.200 4.100 1 5.800-5.300-2.700-5.300 2.700 1-5.800L3.500 9.700l5.900-.9z" /></svg>
    </button>
  );
}

function NameDialog({ title, value, onSave, onClose }: { title: string; value: string; onSave: (n: string) => Promise<void>; onClose: () => void }) {
  const [error, setError] = useState("");
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={async (e) => {
        e.preventDefault();
        try { await onSave(String(new FormData(e.currentTarget).get("name"))); } catch (err) { setError((err as Error).message); }
      }}>
        <label>Tên danh mục<input name="name" defaultValue={value} maxLength={60} required autoFocus /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button className="primary">Lưu danh mục</button></div>
      </form>
    </Modal>
  );
}

function Account({ email, hasPassword, onClose, say }: { email: string; hasPassword: boolean; onClose: () => void; say: (t: string) => void }) {
  const [error, setError] = useState("");
  return (
    <Modal title="Tài khoản" onClose={onClose}>
      <p>{email}</p>
      <form onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          await api("auth/password", "POST", { current: f.get("current"), next: f.get("next") });
          onClose();
          if (!hasPassword) location.reload();
          else say("Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.");
        } catch (err) { setError((err as Error).message); }
      }}>
        <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
        {hasPassword ? <label>Mật khẩu hiện tại<input name="current" type="password" autoComplete="current-password" required /></label>
          : <p>Bạn đang đăng nhập bằng Google. Có thể đặt thêm mật khẩu để đăng nhập bằng email.</p>}
        <label>Mật khẩu mới<input name="next" type="password" autoComplete="new-password" minLength={8} required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" onClick={async () => { try { await api("auth/logout", "POST"); location.href = "/dang-nhap"; } catch (err) { setError((err as Error).message); } }}>Đăng xuất</button>
          <button className="primary">{hasPassword ? "Đổi mật khẩu" : "Đặt mật khẩu"}</button>
        </div>
      </form>
    </Modal>
  );
}
