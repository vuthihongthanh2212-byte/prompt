import type { Category, Prompt } from "./types.ts";

/* ---------- Tách từ ---------- */

export const fold = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

const words = (s: string) => s.normalize("NFC").toLowerCase().match(/[\p{L}\p{N}+#]+/gu) ?? [];

const STOP = new Set(
  ("và là của cho các những một này đó với trong được có không tôi bạn hãy khi để từ theo thì mà ra vào về như hoặc cần muốn giúp " +
    "the a an and or of to in for with is are be on as at by it this that you your i me my please can want need").split(" "));
const STOP_FOLDED = new Set([...STOP].map(fold));

const hasMarks = (s: string) => fold(s) !== s.toLowerCase();

/** Có dấu thì so có dấu ("ảnh" khác "anh"); gõ không dấu thì so không dấu. */
function tokenizer(folded: boolean) {
  return (s: string) => {
    const w = words(folded ? fold(s) : s);
    const stop = folded ? STOP_FOLDED : STOP;
    const single = w.filter((t) => t.length > 1 && !stop.has(t));
    // Tiếng Việt nhiều từ ghép: cặp âm tiết liền nhau mang nghĩa rõ hơn từng âm tiết.
    const pairs = w.slice(1).flatMap((t, i) => (stop.has(t) || stop.has(w[i]) ? [] : [`${w[i]} ${t}`]));
    return [...single, ...pairs];
  };
}

/* ---------- Biến {{...}} ---------- */

const VAR = /\{\{\s*([^{}\n]{1,60}?)\s*\}\}/g;

export type Part = { text: string } | { variable: string };

export function splitVariables(content: string): Part[] {
  const out: Part[] = [];
  let at = 0;
  for (const m of content.matchAll(VAR)) {
    if (m.index > at) out.push({ text: content.slice(at, m.index) });
    out.push({ variable: m[1] });
    at = m.index + m[0].length;
  }
  if (at < content.length) out.push({ text: content.slice(at) });
  return out;
}

export const variablesOf = (content: string) => [...new Set([...content.matchAll(VAR)].map((m) => m[1]))];

export const fillVariables = (content: string, values: Record<string, string>) =>
  content.replace(VAR, (raw, name: string) => (Object.hasOwn(values, name) && values[name].trim() ? values[name] : raw));

/* ---------- Tìm và xếp hạng ---------- */

type Doc = { title: string; content: string; note?: string; tags?: string[] };

/** BM25 trên tiêu đề, nhãn (nặng hơn) và nội dung. Trả về các mục khớp, tốt nhất trước. */
export function rank<T extends Doc>(need: string, docs: T[], limit = 5): { item: T; score: number }[] {
  const tok = tokenizer(!hasMarks(need));
  const query = [...new Set(tok(need))].slice(0, 60);
  if (!query.length || !docs.length) return [];
  const bags = docs.map((d) => {
    const bag = new Map<string, number>();
    const add = (s: string, w: number) => tok(s).forEach((t) => bag.set(t, (bag.get(t) ?? 0) + w));
    add(d.title, 4);
    add((d.tags ?? []).join(" . "), 3);
    add(d.note ?? "", 1.5);
    add(d.content.slice(0, 6000), 1);
    let len = 0;
    for (const n of bag.values()) len += n;
    return { bag, len };
  });
  const avg = bags.reduce((s, b) => s + b.len, 0) / bags.length || 1;
  const idf = new Map(query.map((q) => {
    const df = bags.filter((b) => b.bag.has(q)).length;
    return [q, Math.log(1 + (docs.length - df + 0.5) / (df + 0.5))];
  }));
  return docs
    .map((item, i) => {
      const { bag, len } = bags[i];
      let score = 0;
      for (const q of query) {
        const f = bag.get(q);
        if (f) score += (idf.get(q)! * f * 2.2) / (f + 1.2 * (0.25 + (0.75 * len) / avg));
      }
      return { item, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .filter((r, _i, all) => r.score >= all[0].score * 0.3)
    .slice(0, limit);
}

/** Lọc danh sách: mọi từ gõ vào đều phải xuất hiện. */
export function matches(p: Prompt, category: string, q: string) {
  const folded = !hasMarks(q);
  const f = (s: string) => (folded ? fold(s) : s.normalize("NFC").toLowerCase());
  const hay = f([p.title, p.content, p.note, p.tags.join(" "), category].join("\n"));
  return f(q).split(/\s+/).every((w) => hay.includes(w));
}

/* ---------- Tự phân loại ---------- */

const KEYWORDS: Record<string, string> = {
  "Viết lách": "viết bài, bài viết, viết lại, biên tập, câu chuyện, truyện, kịch bản, văn phong, giọng văn, blog, thơ, tiểu thuyết, nhân vật, essay, story, writer, rewrite, proofread, chính tả, ngữ pháp, đoạn văn, novelist, poem, poet, screenwriter",
  "Lập trình": "code, lập trình, mã nguồn, hàm, python, javascript, typescript, java, c++, c#, sql, api, bug, debug, sửa lỗi, refactor, regex, git, docker, linux, terminal, html, css, react, unit test, kiểm thử, thuật toán, developer, programmer, software, function, script, database, cơ sở dữ liệu",
  "Nghiên cứu": "nghiên cứu, bài báo, tạp chí, khoa học, luận văn, luận án, tổng quan, tài liệu tham khảo, trích dẫn, phản biện, giả thuyết, phương pháp, thí nghiệm, mô phỏng, abstract, tóm tắt bài báo, latex, research, paper, literature review, scientific, hypothesis, reviewer, vật lý, định lý, chứng minh, academic, journal",
  "Giảng dạy & học tập": "giảng dạy, bài giảng, giáo án, giáo trình, sinh viên, học sinh, học viên, giáo viên, giảng viên, đề thi, câu hỏi trắc nghiệm, trắc nghiệm, bài tập, ôn tập, ôn thi, giải thích, học tập, môn học, đề cương, teacher, student, quiz, lesson, tutor, explain, exam, teach",
  "Công việc": "email, thư, cuộc họp, họp, biên bản, báo cáo, kế hoạch, công việc, dự án, đồng nghiệp, khách hàng, hợp đồng, cv, phỏng vấn, tuyển dụng, đề xuất, tờ trình, meeting, report, project, resume, interview, manager, business, công văn, recruiter, interviewer",
  "Marketing": "marketing, quảng cáo, bán hàng, thương hiệu, khách hàng mục tiêu, seo, facebook, tiktok, chiến dịch, slogan, landing page, sản phẩm, content plan, copywriting, brand, campaign, ads, social media, youtube, advertiser, advertising, hashtag",
  "Hình ảnh": "hình ảnh, bức ảnh, ảnh, tranh, minh họa, minh hoạ, vẽ, logo, poster, midjourney, dall e, stable diffusion, photo, image, illustration, render, cinematic, ánh sáng, góc máy, phong cách ảnh, 4k, 8k, icon, camera",
  "Dịch thuật": "dịch, biên dịch, phiên dịch, bản dịch, dịch thuật, dịch sang, tiếng anh, tiếng việt, tiếng trung, tiếng nhật, tiếng hàn, translate, translation, translator, song ngữ, thuật ngữ",
};
const RULES = Object.entries(KEYWORDS).map(([name, list]) => [fold(name), list.split(", ")] as const);

export type Guess = { category: Category; reasons: string[] };

/**
 * Đoán danh mục từ hai nguồn: từ khoá của các danh mục mặc định, và các prompt
 * người dùng đã tự xếp trước đó (nên danh mục tự tạo cũng được học dần).
 */
export function createClassifier(categories: Category[], prompts: Prompt[]) {
  const tok = tokenizer(false);
  const filed = prompts.filter((p) => p.categoryId).slice(0, 2000);
  const df = new Map<string, number>();
  const learned = new Map<string, { n: number; terms: Map<string, number> }>();
  for (const p of filed) {
    const c = learned.get(p.categoryId!) ?? { n: 0, terms: new Map() };
    learned.set(p.categoryId!, c);
    c.n++;
    for (const t of new Set(tok(`${p.title} . ${p.tags.join(" . ")} . ${p.content.slice(0, 3000)}`))) {
      df.set(t, (df.get(t) ?? 0) + 1);
      c.terms.set(t, (c.terms.get(t) ?? 0) + 1);
    }
  }

  return (title: string, content: string, tags: string[] = []): Guess | null => {
    const head = ` ${words(`${title} . ${tags.join(" . ")}`).join(" ")} `;
    const text = ` ${words(content.slice(0, 6000)).join(" ")} `;
    const terms = new Set(tok(`${title} . ${tags.join(" . ")} . ${content.slice(0, 3000)}`));
    let best: (Guess & { score: number }) | null = null;
    let second = 0;
    for (const category of categories) {
      let score = 0;
      const reasons: string[] = [];
      const rule = RULES.find(([n]) => n === fold(category.name))?.[1] ?? [fold(category.name) && category.name.toLowerCase()];
      for (const k of rule) {
        const inHead = head.includes(` ${k} `);
        if (!inHead && !text.includes(` ${k} `)) continue;
        score += (inHead ? 2.5 : 1) * (k.includes(" ") ? 1.4 : 1);
        reasons.push(k);
      }
      const l = learned.get(category.id);
      if (l) {
        let s = 0;
        for (const t of terms) {
          const n = l.terms.get(t);
          // Chỉ tính từ đặc trưng: xuất hiện chủ yếu trong danh mục này.
          if (n && n >= 2 && n / df.get(t)! > 0.6) { s += Math.min(1, n / l.n + 0.3); if (reasons.length < 3) reasons.push(t); }
        }
        score += Math.min(6, s);
      }
      if (!best || score > best.score) { second = best?.score ?? 0; best = { category, reasons: [...new Set(reasons)].slice(0, 3), score }; }
      else second = Math.max(second, score);
    }
    return best && best.score >= 1 && best.score > second ? { category: best.category, reasons: best.reasons } : null;
  };
}

/** Gợi ý nhãn: ưu tiên nhãn đã dùng trong kho có mặt trong văn bản. */
export function suggestTags(title: string, content: string, current: string[], known: string[]) {
  const text = ` ${words(`${title} . ${content}`).join(" ")} `;
  const have = new Set(current.map((t) => t.toLowerCase()));
  const generic = ["python", "latex", "email", "sql", "excel", "javascript", "git", "tóm tắt", "tiếng anh", "phản biện", "trắc nghiệm", "dàn ý", "báo cáo", "bài báo", "giáo án", "logo", "seo", "code", "kế hoạch"];
  return [...new Set([...known, ...generic])].filter((t) => !have.has(t.toLowerCase()) && text.includes(` ${words(t).join(" ")} `) && words(t).length).slice(0, 5);
}

/* ---------- Gợi ý cải thiện ---------- */

export type Tip = { id: string; label: string; insert: string; where: "start" | "end" };

export function reviewPrompt(content: string): Tip[] {
  const c = content.trim();
  if (c.length < 15) return [];
  const has = (re: RegExp) => re.test(c.normalize("NFC").toLowerCase());
  const tips: Tip[] = [];
  if (!has(/bạn là|đóng vai|vai trò|act as|you are|với tư cách/)) tips.push({ id: "role", label: "Nêu vai trò", insert: "Bạn là {{vai trò, ví dụ: biên tập viên khoa học}}.\n\n", where: "start" });
  if (!has(/bối cảnh|ngữ cảnh|context|đối tượng|người đọc|độc giả|dành cho|audience/)) tips.push({ id: "context", label: "Thêm bối cảnh", insert: "\n\nBối cảnh: {{người đọc là ai, dùng vào việc gì}}", where: "end" });
  if (!has(/định dạng|trình bày|bảng|gạch đầu dòng|danh sách|json|markdown|latex|format|table|bullet|cấu trúc/)) tips.push({ id: "format", label: "Chọn định dạng kết quả", insert: "\n\nTrình bày kết quả dưới dạng {{bảng, danh sách hay đoạn văn}}.", where: "end" });
  if (!has(/không quá|tối đa|khoảng \d|ngắn gọn|\d+\s*(từ|chữ|câu|đoạn|words)|chi tiết|concise|độ dài/)) tips.push({ id: "length", label: "Giới hạn độ dài", insert: "\n\nĐộ dài: khoảng {{số}} từ.", where: "end" });
  if (!has(/không được|đừng|tránh|không bịa|chỉ dùng|nếu không chắc|avoid|do not|don't|nếu thiếu/)) tips.push({ id: "limit", label: "Nêu điều cần tránh", insert: "\n\nNếu thiếu thông tin thì hỏi lại, không tự bịa.", where: "end" });
  return tips.slice(0, 4);
}
