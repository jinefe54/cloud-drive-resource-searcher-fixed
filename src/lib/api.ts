import type { SearchResponse } from "./types";

export interface Settings {
  /** 后端地址，留空表示与网页同域（Cloudflare Pages 部署时就是这样） */
  apiBase: string;
  /** 访问口令（后端设置了 ACCESS_TOKEN 时需要） */
  token: string;
  /** 自定义 Telegram 频道，逗号 / 换行分隔；留空使用后端默认频道 */
  channels: string;
  /** 深度搜索：每个频道多翻一页 */
  deep: boolean;
}

export const DEFAULT_SETTINGS: Settings = { apiBase: "", token: "", channels: "", deep: false };

const KEY = "pan-search:settings";
const HISTORY_KEY = "pan-search:history";

export function loadSettings(): Settings {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function loadHistory(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(v) ? v.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export function pushHistory(q: string): string[] {
  const list = [q, ...loadHistory().filter((x) => x !== q)].slice(0, 10);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  return list;
}

export function clearHistory() {
  localStorage.removeItem(HISTORY_KEY);
}

export type ApiErrorKind = "no-backend" | "unauthorized" | "network" | "server";

export class ApiError extends Error {
  kind: ApiErrorKind;
  constructor(kind: ApiErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

function base(s: Settings) {
  return s.apiBase.trim().replace(/\/+$/, "");
}

export async function searchApi(q: string, s: Settings, signal?: AbortSignal): Promise<SearchResponse> {
  const params = new URLSearchParams({ q });
  if (s.deep) params.set("pages", "2");
  const chans = s.channels
    .split(/[,\s，]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (chans.length) params.set("channels", chans.join(","));
  if (s.token) params.set("token", s.token);

  let res: Response;
  try {
    res = await fetch(`${base(s)}/api/search?${params}`, { signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError("network", "无法连接到搜索接口，请检查网络或后端地址");
  }
  if (res.status === 401) throw new ApiError("unauthorized", "访问口令错误，请在「设置」中填写正确的口令");
  const type = res.headers.get("content-type") || "";
  if (!type.includes("json")) {
    throw new ApiError("no-backend", "未检测到搜索后端（/api/search）。请先按说明部署到 Cloudflare Pages，或在「设置」里填写后端地址");
  }
  const data = await res.json();
  if (!res.ok) throw new ApiError("server", data?.message || `服务异常（${res.status}）`);
  return data as SearchResponse;
}

export function openUrl(url: string, password: string): string {
  if (password && /pan\.baidu\.com\/s\//.test(url) && !/[?&]pwd=/.test(url)) {
    return `${url}${url.includes("?") ? "&" : "?"}pwd=${password}`;
  }
  return url;
}

export function formatTime(iso: string): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (!t) return "";
  const days = Math.floor((Date.now() - t) / 86400000);
  if (days < 0) return iso.slice(0, 10);
  if (days === 0) return "今天";
  if (days < 30) return `${days} 天前`;
  if (days < 365) return `${Math.floor(days / 30)} 个月前`;
  return new Date(t).toISOString().slice(0, 10);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  }
}
