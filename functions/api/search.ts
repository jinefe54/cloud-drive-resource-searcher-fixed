import { search, DEFAULT_CHANNELS, DRIVES } from "../_lib/core";

/**
 * GET /api/search?q=关键词[&types=baidu,quark][&pages=1..3][&channels=a,b,c][&refresh=1]
 *
 * 环境变量（Cloudflare Pages → Settings → Variables and Secrets，均为可选）：
 *   TG_CHANNELS   逗号分隔的频道列表，覆盖内置默认频道
 *   PANSOU_API    PanSou 兼容接口地址，可多个，用逗号分隔，例如 https://your-pansou.example.com
 *   ACCESS_TOKEN  设置后，调用接口必须带上 ?token=xxx 或请求头 X-Token（防止被别人盗刷）
 *   MAX_SUBREQUESTS  单次搜索最大子请求数，免费版默认 45，付费版可调大（如 200）
 */

interface Env {
  TG_CHANNELS?: string;
  PANSOU_API?: string;
  ACCESS_TOKEN?: string;
  MAX_SUBREQUESTS?: string;
}

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Token",
};

function json(data: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS, ...extra },
  });
}

const list = (s?: string | null) =>
  (s ?? "")
    .split(/[,\s，]+/)
    .map((x) => x.trim())
    .filter(Boolean);

export const onRequest = async (context: { request: Request; env: Env; waitUntil?: (p: Promise<unknown>) => void }) => {
  const { request, env } = context;
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "GET") return json({ error: "Method Not Allowed" }, 405);

  const url = new URL(request.url);

  if (env.ACCESS_TOKEN) {
    const token = url.searchParams.get("token") || request.headers.get("X-Token") || "";
    if (token !== env.ACCESS_TOKEN) return json({ error: "unauthorized", message: "访问口令错误或缺失" }, 401);
  }

  const q = (url.searchParams.get("q") || "").trim();
  if (!q) return json({ error: "bad_request", message: "缺少关键词参数 q" }, 400);
  if (q.length > 80) return json({ error: "bad_request", message: "关键词过长" }, 400);

  const pages = parseInt(url.searchParams.get("pages") || "1", 10) || 1;
  const types = list(url.searchParams.get("types")).filter((t) => DRIVES.some((d) => d.id === t));
  const userChannels = list(url.searchParams.get("channels")).slice(0, 60);
  const channels = userChannels.length ? userChannels : env.TG_CHANNELS ? list(env.TG_CHANNELS) : DEFAULT_CHANNELS;
  const pansou = list(env.PANSOU_API);
  const maxSubrequests = parseInt(env.MAX_SUBREQUESTS || "45", 10) || 45;
  const refresh = url.searchParams.get("refresh") === "1";

  // 缓存 10 分钟（同一关键词 + 同参数）
  const cache: Cache | undefined = (globalThis as any).caches?.default;
  const cacheKey = new Request(
    `https://cache.local/search?${new URLSearchParams({
      q,
      pages: String(pages),
      types: types.join(","),
      channels: channels.join(","),
    }).toString()}`,
  );
  if (cache && !refresh) {
    const hit = await cache.match(cacheKey);
    if (hit) {
      const res = new Response(hit.body, hit);
      res.headers.set("X-Cache", "HIT");
      for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v);
      return res;
    }
  }

  try {
    const data = await search({ q, channels, pages, types, pansou, maxSubrequests });
    const res = json(data, 200, { "Cache-Control": "public, max-age=600", "X-Cache": "MISS" });
    if (cache && data.total > 0) {
      const p = cache.put(cacheKey, res.clone());
      context.waitUntil ? context.waitUntil(p) : await p;
    }
    return res;
  } catch (e) {
    return json({ error: "internal_error", message: (e as Error).message }, 500);
  }
};
