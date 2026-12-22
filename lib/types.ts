export type Category = { id: string; name: string; color: number };

export type Prompt = {
  id: string;
  categoryId: string | null;
  title: string;
  content: string;
  note: string;
  tags: string[];
  favorite: boolean;
  useCount: number;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Prompt ở dạng trao đổi: dùng trong tệp JSON và API nhập. */
export type PortablePrompt = {
  title: string;
  content: string;
  note: string;
  category: string;
  tags: string[];
  favorite: boolean;
  useCount?: number;
  createdAt?: string;
};

export const LIMITS = { title: 200, content: 50_000, note: 2_000, tag: 40, tags: 20, category: 60, importBatch: 300 };
export const COLOR_COUNT = 8;

export const DEFAULT_CATEGORIES = [
  "Viết lách", "Lập trình", "Nghiên cứu", "Giảng dạy & học tập", "Công việc", "Marketing", "Hình ảnh", "Dịch thuật",
];
