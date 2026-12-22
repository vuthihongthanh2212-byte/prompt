import assert from "node:assert/strict";
import { test } from "node:test";
import { batches, parseFile, toFile } from "../lib/portable.ts";
import { createClassifier, fillVariables, matches, rank, variablesOf } from "../lib/text.ts";
import { LIBRARY } from "../lib/library.ts";
import type { Prompt } from "../lib/types.ts";

const cats = ["Viết lách", "Lập trình", "Nghiên cứu", "Giảng dạy & học tập", "Công việc", "Marketing", "Hình ảnh", "Dịch thuật"].map((name, i) => ({ id: String(i), name, color: i }));
const p = (o: Partial<Prompt>): Prompt => ({ id: "x", categoryId: null, title: "", content: "", note: "", tags: [], favorite: false, useCount: 0, lastUsedAt: null, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", ...o });

test("phân loại đúng phần lớn thư viện mẫu", () => {
  const c = createClassifier(cats, []);
  const wrong = LIBRARY.filter((t) => c(t.title, t.content, t.tags)?.category.name !== t.category).map((t) => `${t.title}: ${c(t.title, t.content, t.tags)?.category.name}`);
  assert.ok(wrong.length <= 2, wrong.join("\n"));
});
test("tiếng Anh không bị nhầm thành hình ảnh", () => {
  assert.equal(createClassifier(cats, [])("Dịch sang tiếng Anh", "Dịch đoạn này sang tiếng Anh")?.category.name, "Dịch thuật");
});
test("học danh mục tự tạo", () => {
  const mine = [...cats, { id: "nau", name: "Bếp núc", color: 0 }];
  const old = ["phở bò", "bún chả", "canh chua"].map((d) => p({ categoryId: "nau", title: `Công thức nấu ${d}`, content: "Liệt kê nguyên liệu và gia vị" }));
  assert.equal(createClassifier(mine, old)("Công thức nấu cá kho", "nguyên liệu và gia vị")?.category.id, "nau");
});
test("gợi ý và tìm kiếm chạy cả khi gõ không dấu", () => {
  assert.match(rank("tra loi phan bien tap chi", LIBRARY)[0].item.title, /phản biện/);
  assert.match(rank("sửa lỗi python", LIBRARY)[0].item.title, /lỗi/);
  assert.ok(matches(p({ title: "Phản biện bài báo" }), "", "bai bao"));
  assert.ok(!matches(p({ title: "tiếng anh" }), "", "ảnh"));
});
test("chỗ trống", () => {
  assert.deepEqual(variablesOf("{{a}} {{ b }} {{a}}"), ["a", "b"]);
  assert.equal(fillVariables("{{a}} $& {{constructor}}", { a: "$1 {{b}}" }), "$1 {{b}} $& {{constructor}}");
});
test("xuất rồi nhập lại giữ nguyên dữ liệu", () => {
  const src = p({ title: "Tổng hợp “A”", content: "Dòng 1\n{{x}} 🎓", tags: ["bài báo"], favorite: true, categoryId: "2", note: "n", useCount: 3 });
  assert.deepEqual(parseFile(toFile([src], cats)).prompts[0], { title: src.title, content: src.content, note: "n", category: "Nghiên cứu", tags: ["bài báo"], favorite: true, useCount: 3, createdAt: src.createdAt });
});
test("đọc nhiều dạng JSON", () => {
  assert.equal(parseFile('\uFEFF[{"act":"T","prompt":"C","tags":"a, #b"}]').prompts[0].tags[1], "b");
  assert.equal(parseFile('{"Tên A":"nội dung A","Tên B":"nội dung B"}').prompts[1].title, "Tên B");
  assert.equal(parseFile('["chỉ có nội dung"]').prompts[0].title, "chỉ có nội dung");
  assert.equal(parseFile('{"data":[{"tiêu đề":"T","nội dung":"C","danh mục":"X"}]}').prompts[0].category, "X");
  assert.equal(parseFile('[{"title":"a"},{"content":"b"}]').rejected[0].at, 1);
  assert.throws(() => parseFile("{oops"), /JSON hợp lệ/);
  assert.throws(() => parseFile("[]"), /không chứa/);
});
test("chia lô", () => assert.deepEqual(batches(Array(700).fill(parseFile('["x"]').prompts[0])).map((b) => b.length), [300, 300, 100]));
