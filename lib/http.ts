export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Ctx = { params: Promise<Record<string, string>> };

/** Bọc mọi API: chặn gọi chéo trang, đổi lỗi thành JSON. */
export function route(fn: (req: Request, params: Record<string, string>) => Promise<unknown>) {
  return async (req: Request, ctx: Ctx) => {
    try {
      if (req.method !== "GET") {
        const origin = req.headers.get("origin");
        if (origin && new URL(origin).host !== req.headers.get("host")) throw new HttpError(403, "Yêu cầu bị từ chối.");
      }
      const params = (await ctx.params) ?? {};
      if (params.id && !/^[0-9a-f-]{36}$/i.test(params.id)) throw new HttpError(404, "Không tìm thấy.");
      return Response.json((await fn(req, params)) ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      console.error(req.method, new URL(req.url).pathname, e);
      return Response.json({ error: "Máy chủ gặp lỗi. Hãy thử lại sau ít phút." }, { status: 500 });
    }
  };
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== "object" || Array.isArray(b)) throw new HttpError(400, "Dữ liệu gửi lên không hợp lệ.");
  return b;
}
