/**
 * 网盘资源聚合搜索 —— 核心逻辑（可同时运行在 Cloudflare Workers / Node 中）
 *
 * 数据来源：
 *  1. Telegram 公开频道网页预览 https://t.me/s/<频道>?q=<关键词>（无需 API Key）
 *  2. 可选：PanSou 兼容接口（环境变量 PANSOU_API），可接入大量网站插件源
 */

export interface DriveDef {
  id: string;
  name: string;
  test: RegExp;
}

/** 支持识别的网盘（顺序即展示顺序） */
export const DRIVES: DriveDef[] = [
  { id: "baidu", name: "百度网盘", test: /^https?:\/\/(pan|yun)\.baidu\.com\/(s\/|share\/|wap\/)/i },
  { id: "quark", name: "夸克网盘", test: /^https?:\/\/pan\.quark\.cn\/s\//i },
  { id: "aliyun", name: "阿里云盘", test: /^https?:\/\/(www\.)?(alipan|aliyundrive)\.com\/s\//i },
  { id: "xunlei", name: "迅雷云盘", test: /^https?:\/\/pan\.xunlei\.com\/s\//i },
  { id: "tianyi", name: "天翼云盘", test: /^https?:\/\/(h5\.)?cloud\.189\.cn\/(t\/|web\/share|main\.action)/i },
  { id: "uc", name: "UC网盘", test: /^https?:\/\/drive\.uc\.cn\/s\//i },
  { id: "115", name: "115网盘", test: /^https?:\/\/(115|115cdn|anxia)\.com\/s\//i },
  { id: "123", name: "123云盘", test: /^https?:\/\/(www\.)?123[a-z0-9]*\.(com|cn)\/s\//i },
  { id: "mobile", name: "移动云盘", test: /^https?:\/\/(caiyun|yun)\.139\.com\//i },
  { id: "pikpak", name: "PikPak", test: /^https?:\/\/(www\.)?mypikpak\.com\/s\//i },
  { id: "lanzou", name: "蓝奏云", test: /^https?:\/\/([a-z0-9-]+\.)?(lanzo[a-z]*|lanzn)\.com\//i },
  { id: "weiyun", name: "腾讯微云", test: /^https?:\/\/share\.weiyun\.com\//i },
  { id: "ctfile", name: "城通网盘", test: /^https?:\/\/([a-z0-9-]+\.)?(ctfile|545c|t00y|u062|089u)\.com\//i },
  { id: "jianguo", name: "坚果云", test: /^https?:\/\/(www\.)?jianguoyun\.com\/p\//i },
  { id: "gdrive", name: "Google Drive", test: /^https?:\/\/(drive|docs)\.google\.com\//i },
  { id: "onedrive", name: "OneDrive", test: /^https?:\/\/(1drv\.ms|onedrive\.live\.com|[a-z0-9-]+\.sharepoint\.com)\//i },
  { id: "mega", name: "MEGA", test: /^https?:\/\/mega\.nz\//i },
  { id: "magnet", name: "磁力链接", test: /^magnet:\?/i },
  { id: "ed2k", name: "电驴 ed2k", test: /^ed2k:\/\//i },
];

export const DRIVE_NAME: Record<string, string> = Object.fromEntries(DRIVES.map((d) => [d.id, d.name]));

/**
 * 默认搜索的 Telegram 频道。前面偏「教程 / 资料 / 综合」，后面偏影视与各网盘专区。
 * 都经过实测，网页预览可以搜索。可用环境变量 TG_CHANNELS 覆盖。
 */
export const DEFAULT_CHANNELS: string[] = [
  // 教程 / 资料 / 综合
  "YioveComplex",
  "doubaopojie",
  "fuliziyuan",
  "jiaocheng",
  "leoziyuan",
  "baicaoZY",
  "gotopan",
  "yydf_hzl",
  "tgsearchers7",
  // 各网盘专区
  "ucquark",
  "yunpanuc",
  "Lsp115",
  "vip115hot",
  "Channel_Shares_115",
  "xx123pan",
  "wp123zy",
  "yunpanxunlei",
  "yunpan139",
  "baidu_netdisk",
  "shareAliyun",
  "Quark_Movies",
  "tyypzhpd",
  "PikPak_Share_Channel",
  "XiangxiuNBB",
  "zyfb123",
];

export interface ResultItem {
  id: string;
  drive: string;
  url: string;
  password: string;
  title: string;
  content: string;
  tags: string[];
  source: string; // 来源：tg:频道 / pansou:xxx
  sourceName: string;
  post?: string; // 原帖链接
  time: string; // ISO
  score: number;
}

export interface SearchOptions {
  q: string;
  channels?: string[];
  pages?: number;
  types?: string[];
  pansou?: string[];
  maxSubrequests?: number;
  timeoutMs?: number;
  fetcher?: typeof fetch;
}

export interface SourceStat {
  source: string;
  ok: boolean;
  count: number;
  error?: string;
}

export interface SearchResponse {
  query: string;
  total: number;
  tookMs: number;
  groups: { id: string; name: string; count: number; items: ResultItem[] }[];
  sources: SourceStat[];
}

/* ------------------------------ 工具函数 ------------------------------ */

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, g: string) => {
    if (g[0] === "#") {
      const code = g[1].toLowerCase() === "x" ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10);
      try {
        return String.fromCodePoint(code);
      } catch {
        return m;
      }
    }
    return ENTITIES[g.toLowerCase()] ?? m;
  });
}

export function classify(url: string): string | null {
  for (const d of DRIVES) if (d.test.test(url)) return d.id;
  return null;
}

/** 去掉末尾标点，并拆掉 ?pwd= 之类的参数 */
export function cleanUrl(raw: string): { url: string; pwd: string } {
  let u = raw.trim().replace(/[)\]）】》>,.，。；;!！'"”’]+$/g, "");
  let pwd = "";
  if (/^https?:/i.test(u)) {
    try {
      const x = new URL(u);
      const p = x.searchParams.get("pwd") || x.searchParams.get("password") || x.searchParams.get("code") || "";
      if (p && /^[A-Za-z0-9]{3,8}$/.test(p)) {
        pwd = p;
        x.searchParams.delete("pwd");
        x.searchParams.delete("password");
        x.searchParams.delete("code");
      }
      x.hash = x.hash.startsWith("#/") ? x.hash : "";
      u = x.toString();
      if (u.endsWith("?")) u = u.slice(0, -1);
    } catch {
      /* ignore */
    }
  } else if (/^magnet:/i.test(u)) {
    // 只保留 btih 与 dn，减少体积
    const m = u.match(/^magnet:\?xt=urn:btih:([A-Za-z0-9]{32,40})/i);
    if (m) u = `magnet:?xt=urn:btih:${m[1]}`;
  }
  return { url: u, pwd };
}

const URL_RE = /(https?:\/\/[^\s<>"'，。（）【】《》「」]+|magnet:\?xt=urn:btih:[A-Za-z0-9]{32,40}[^\s<>"']*|ed2k:\/\/\|file\|[^\s<>"']+)/gi;
const PWD_RE = /(?:提取码|访问码|提取密码|密码|口令|pwd|passcode|password|code|pass)\s*[:：=是为]?\s*([A-Za-z0-9]{3,8})(?![A-Za-z0-9])/i;

/** 把 Telegram 消息 HTML 转为纯文本（链接替换为真实 href） */
export function htmlToText(html: string): string {
  let s = html;
  s = s.replace(/<a\s+[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, label: string) => {
    const h = decodeEntities(href);
    if (/^(https?:\/\/|magnet:|ed2k:)/i.test(h) && !/^https?:\/\/(t\.me|telegram\.me)\/(s\/)?[^/]*\?q=/i.test(h)) return ` ${h} `;
    return label;
  });
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<\/(p|div|pre)>/gi, "\n");
  s = s.replace(/<[^>]+>/g, "");
  s = decodeEntities(s);
  return s.replace(/[ \t\u00a0]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function extractTags(text: string): string[] {
  const tags = new Set<string>();
  for (const m of text.matchAll(/#([^\s#，。,.!！?？:：;；]{1,20})/g)) {
    tags.add(m[1]);
    if (tags.size >= 8) break;
  }
  return [...tags];
}

function extractTitle(text: string): string {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  for (const raw of lines) {
    let l = raw.replace(URL_RE, " ").replace(/#\S+/g, " ");
    l = l.replace(/^[\p{Extended_Pictographic}\u200d\ufe0f\s🔥📁📂🎬📌🔗⭐✅▶️]+/u, "");
    l = l.replace(/^(名称|标题|资源名称|资源|课程名称|课程|片名|书名|文件名)\s*[:：]\s*/, "");
    l = l.replace(/\s*(链接|百度云盘|百度网盘|夸克网盘|夸克|阿里云盘|迅雷|天翼|网盘|url|地址|网址|下载|资源)\s*[:：]?\s*$/i, "");
    l = l.replace(/[《》]/g, "").replace(/\s+/g, " ").trim();
    if (l.length >= 2 && !/^(链接|提取码|密码|描述|简介|大小|标签|来自|分享|投稿|频道|群组|📢)[:：]?/.test(l)) {
      return l.length > 120 ? l.slice(0, 120) + "…" : l;
    }
  }
  return "";
}

function extractContent(text: string, title: string): string {
  const lines = text
    .replace(URL_RE, " ")
    .replace(/#\S+/g, " ")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l && !/^(链接|提取码|密码|访问码|投稿|频道|群组|来自|分享|📢|🔍|👉)/.test(l) && !/^(百度|夸克|阿里|迅雷|天翼|UC|115|123|移动)\S{0,4}[:：]?$/.test(l));
  let out = lines.join(" · ");
  const t = title.replace(/…$/, "");
  if (t && out.startsWith(t)) out = out.slice(t.length).replace(/^[\s·]+/, "");
  return out.length > 240 ? out.slice(0, 240) + "…" : out;
}

/* ------------------------- Telegram 频道解析 ------------------------- */

interface TgMessage {
  id: number;
  channel: string;
  channelName: string;
  text: string;
  time: string;
}

function shortName(raw: string, fallback: string): string {
  const first = raw.split(/[#|｜]/)[0].replace(/^[^\p{L}\p{N}]+/u, "").trim();
  if (first.length < 2) return fallback;
  return first.length > 16 ? first.slice(0, 16) + "…" : first;
}

export function parseTelegramHtml(html: string, channel: string): TgMessage[] {
  const out: TgMessage[] = [];
  const parts = html.split("tgme_widget_message_wrap");
  for (let i = 1; i < parts.length; i++) {
    const p = parts[i];
    const post = p.match(/data-post="([^"]+)"/);
    if (!post) continue;
    const [ch, idStr] = post[1].split("/");
    const textM = p.match(/<div class="tgme_widget_message_text[^"]*js-message_text"[^>]*>([\s\S]*?)<\/div>/);
    if (!textM) continue;
    const time = p.match(/<time[^>]*datetime="([^"]+)"/);
    const name = p.match(/tgme_widget_message_owner_name"[^>]*>\s*<span[^>]*>([\s\S]*?)<\/span>/);
    out.push({
      id: parseInt(idStr, 10),
      channel: ch || channel,
      channelName: shortName(name ? decodeEntities(name[1].replace(/<[^>]+>/g, "")).trim() : "", ch || channel),
      text: htmlToText(textM[1]),
      time: time ? time[1] : "",
    });
  }
  return out;
}

/** 一条消息 → 若干 (网盘链接) 结果 */
export function messageToItems(m: TgMessage): ResultItem[] {
  const text = m.text;
  const found: { raw: string; index: number }[] = [];
  for (const mm of text.matchAll(URL_RE)) found.push({ raw: mm[0], index: mm.index ?? 0 });
  if (!found.length) return [];

  const title = extractTitle(text);
  const content = extractContent(text, title);
  const tags = extractTags(text);
  const items: ResultItem[] = [];
  const seen = new Set<string>();

  found.forEach((f, idx) => {
    const { url, pwd } = cleanUrl(f.raw);
    const drive = classify(url);
    if (!drive) return;
    if (seen.has(url)) return;
    seen.add(url);

    let password = pwd;
    if (!password && (drive !== "magnet" && drive !== "ed2k")) {
      const end = found[idx + 1] ? found[idx + 1].index : text.length;
      const win = text.slice(f.index + f.raw.length, Math.min(end, f.index + f.raw.length + 80));
      const pm = win.match(PWD_RE);
      if (pm) password = pm[1];
      else if (found.length === 1 || idx === 0) {
        // 提取码有时写在链接上方或同一行前面
        const before = text.slice(Math.max(0, f.index - 40), f.index).match(PWD_RE);
        if (before) password = before[1];
      }
    }
    items.push({
      id: `${m.channel}/${m.id}#${idx}`,
      drive,
      url,
      password,
      title: title || DRIVE_NAME[drive] + " 分享",
      content,
      tags,
      source: `tg:${m.channel}`,
      sourceName: m.channelName,
      post: `https://t.me/${m.channel}/${m.id}`,
      time: m.time,
      score: 0,
    });
  });
  return items;
}

async function fetchWithTimeout(f: typeof fetch, url: string, ms: number, init: RequestInit = {}): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await f(url, { ...init, signal: ctl.signal });
  } finally {
    clearTimeout(t);
  }
}

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

async function searchChannel(
  f: typeof fetch,
  channel: string,
  q: string,
  pages: number,
  timeoutMs: number,
): Promise<{ items: ResultItem[]; stat: SourceStat }> {
  const items: ResultItem[] = [];
  let before = 0;
  let msgCount = 0;
  try {
    for (let page = 0; page < pages; page++) {
      const url = `https://t.me/s/${encodeURIComponent(channel)}?q=${encodeURIComponent(q)}${before ? `&before=${before}` : ""}`;
      const res = await fetchWithTimeout(f, url, timeoutMs, {
        headers: { "User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9" },
        redirect: "follow",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      const msgs = parseTelegramHtml(html, channel);
      if (!msgs.length) break;
      msgCount += msgs.length;
      for (const m of msgs) items.push(...messageToItems(m));
      const minId = Math.min(...msgs.map((m) => m.id));
      if (msgs.length < 15 || !isFinite(minId)) break; // 没有更多页
      before = minId;
    }
    return { items, stat: { source: `tg:${channel}`, ok: true, count: items.length } };
  } catch (e) {
    return {
      items,
      stat: { source: `tg:${channel}`, ok: items.length > 0 || msgCount > 0, count: items.length, error: (e as Error).message },
    };
  }
}

/* ------------------------- PanSou 兼容上游 ------------------------- */

const PANSOU_TYPE_MAP: Record<string, string> = {
  baidu: "baidu",
  aliyun: "aliyun",
  quark: "quark",
  tianyi: "tianyi",
  uc: "uc",
  mobile: "mobile",
  "115": "115",
  pikpak: "pikpak",
  xunlei: "xunlei",
  "123": "123",
  magnet: "magnet",
  ed2k: "ed2k",
};

async function searchPanSou(
  f: typeof fetch,
  base: string,
  q: string,
  timeoutMs: number,
): Promise<{ items: ResultItem[]; stat: SourceStat }> {
  const name = (() => {
    try {
      return new URL(base).host;
    } catch {
      return base;
    }
  })();
  try {
    const url = `${base.replace(/\/+$/, "")}/api/search?kw=${encodeURIComponent(q)}&res=merge`;
    const res = await fetchWithTimeout(f, url, timeoutMs + 6000, { headers: { "User-Agent": UA, Accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as any;
    const merged = json?.data?.merged_by_type ?? json?.merged_by_type ?? {};
    const items: ResultItem[] = [];
    for (const [type, list] of Object.entries<any[]>(merged)) {
      for (const r of list || []) {
        const raw = String(r.url || "");
        const { url: u, pwd } = cleanUrl(raw);
        const drive = classify(u) || PANSOU_TYPE_MAP[type];
        if (!drive) continue;
        const src = String(r.source || "");
        const note = String(r.note || "").trim();
        items.push({
          id: `ps:${u}`,
          drive,
          url: u,
          password: String(r.password || pwd || ""),
          title: note.split("\n")[0].slice(0, 120) || DRIVE_NAME[drive] + " 分享",
          content: note.includes("\n") ? note.split("\n").slice(1).join(" · ").slice(0, 240) : "",
          tags: Array.isArray(r.tags) ? r.tags.slice(0, 8) : [],
          source: `pansou:${src}`,
          sourceName: src.replace(/^tg:/, "TG · ").replace(/^plugin:/, "站点 · "),
          post: src.startsWith("tg:") ? `https://t.me/s/${src.slice(3)}` : undefined,
          time: r.datetime && !String(r.datetime).startsWith("0001") ? String(r.datetime) : "",
          score: 0,
        });
      }
    }
    return { items, stat: { source: `pansou:${name}`, ok: true, count: items.length } };
  } catch (e) {
    return { items: [], stat: { source: `pansou:${name}`, ok: false, count: 0, error: (e as Error).message } };
  }
}

/* ------------------------------ 总入口 ------------------------------ */

function keywords(q: string): string[] {
  return q
    .toLowerCase()
    .split(/[\s,，+]+/)
    .filter(Boolean);
}

function normKey(it: ResultItem): string {
  return `${it.drive}|${it.url.toLowerCase().replace(/\/+$/, "")}`;
}

export async function search(opts: SearchOptions): Promise<SearchResponse> {
  const started = Date.now();
  const f = opts.fetcher ?? fetch;
  const q = opts.q.trim();
  const pages = Math.min(Math.max(opts.pages ?? 1, 1), 3);
  const timeoutMs = opts.timeoutMs ?? 8000;
  const pansouList = (opts.pansou ?? []).filter(Boolean);
  const budget = opts.maxSubrequests ?? 45;

  let channels = [...new Set((opts.channels?.length ? opts.channels : DEFAULT_CHANNELS).map((c) => c.trim().replace(/^@|^https?:\/\/t\.me\/(s\/)?/, "")).filter(Boolean))];
  // 子请求数量保护（Cloudflare 免费版 50 / 次）
  const perChannel = pages;
  const maxChannels = Math.max(1, Math.floor((budget - pansouList.length) / perChannel));
  channels = channels.slice(0, maxChannels);

  const tasks = [
    ...channels.map((c) => searchChannel(f, c, q, pages, timeoutMs)),
    ...pansouList.map((b) => searchPanSou(f, b, q, timeoutMs)),
  ];
  const settled = await Promise.all(tasks);

  const kws = keywords(q);
  const map = new Map<string, ResultItem>();
  for (const r of settled) {
    for (const it of r.items) {
      const hay = `${it.title} ${it.content} ${it.tags.join(" ")}`.toLowerCase();
      // 必须每个关键词都命中（Telegram 的搜索对中文分词较宽松）
      if (!kws.every((k) => hay.includes(k))) continue;
      if (opts.types?.length && !opts.types.includes(it.drive)) continue;

      const titleL = it.title.toLowerCase();
      let score = 0;
      for (const k of kws) {
        if (titleL.includes(k)) score += 10;
        else score += 3;
      }
      if (it.password) score += 1;
      const ts = it.time ? Date.parse(it.time) : 0;
      if (ts) {
        const ageDays = (Date.now() - ts) / 86400000;
        score += Math.max(0, 5 - ageDays / 120);
      }
      it.score = Math.round(score * 100) / 100;

      const key = normKey(it);
      const old = map.get(key);
      if (!old || it.score > old.score || (!old.password && it.password)) {
        map.set(key, old && !it.password && old.password ? { ...it, password: old.password } : it);
      }
    }
  }

  const byDrive = new Map<string, ResultItem[]>();
  for (const it of map.values()) {
    if (!byDrive.has(it.drive)) byDrive.set(it.drive, []);
    byDrive.get(it.drive)!.push(it);
  }
  const groups = DRIVES.filter((d) => byDrive.has(d.id)).map((d) => {
    const items = byDrive.get(d.id)!.sort((a, b) => b.score - a.score);
    return { id: d.id, name: d.name, count: items.length, items };
  });
  groups.sort((a, b) => b.count - a.count);

  return {
    query: q,
    total: map.size,
    tookMs: Date.now() - started,
    groups,
    sources: settled.map((s) => s.stat),
  };
}
