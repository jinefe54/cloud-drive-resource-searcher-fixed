import { copyText, formatTime, openUrl } from "../lib/api";
import { driveMeta } from "../lib/drives";
import type { ResultItem } from "../lib/types";

export function DriveBadge({ id, size = 36 }: { id: string; size?: number }) {
  const m = driveMeta(id);
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-xl font-bold text-white shadow-lg"
      style={{
        width: size,
        height: size,
        fontSize: m.short.length > 1 ? size * 0.3 : size * 0.45,
        background: `linear-gradient(135deg, ${m.color}, ${m.color}aa)`,
        boxShadow: `0 6px 18px -6px ${m.color}`,
      }}
    >
      {m.short}
    </span>
  );
}

function highlight(text: string, kws: string[]) {
  if (!kws.length) return text;
  const esc = kws.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${esc.join("|")})`, "gi");
  return text.split(re).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="rounded bg-amber-400/20 px-0.5 text-amber-200">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export function ResultCard({
  item,
  kws,
  demo,
  onToast,
}: {
  item: ResultItem;
  kws: string[];
  demo: boolean;
  onToast: (msg: string) => void;
}) {
  const copy = async (text: string, msg: string) => {
    onToast((await copyText(text)) ? msg : "复制失败，请手动复制");
  };
  const full = item.password ? `${item.url}\n提取码：${item.password}` : item.url;

  return (
    <article className="group rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-white/25 hover:bg-white/[0.07]">
      <h3 className="text-[15px] font-semibold leading-snug text-slate-100">{highlight(item.title, kws)}</h3>
      {item.content && <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-400">{highlight(item.content, kws)}</p>}

      <div className="mt-2 break-all font-mono text-xs text-slate-500">{item.url}</div>

      {item.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {item.tags.slice(0, 6).map((t) => (
            <span key={t} className="rounded-md bg-white/5 px-1.5 py-0.5 text-[11px] text-slate-400">
              #{t}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {item.password && (
          <button
            onClick={() => copy(item.password, `已复制提取码 ${item.password}`)}
            className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-xs font-medium text-amber-200 transition hover:bg-amber-400/20"
            title="点击复制提取码"
          >
            提取码 {item.password}
          </button>
        )}
        {demo ? (
          <span className="rounded-lg bg-white/5 px-3 py-1.5 text-xs text-slate-500">示例数据 · 链接不可用</span>
        ) : (
          <a
            href={openUrl(item.url, item.password)}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="rounded-lg bg-gradient-to-r from-cyan-500 to-violet-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow transition hover:brightness-110"
          >
            打开链接
          </a>
        )}
        <button
          onClick={() => copy(full, "已复制链接" + (item.password ? "和提取码" : ""))}
          className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-300 transition hover:bg-white/10"
        >
          复制{item.password ? "链接+码" : "链接"}
        </button>
        <div className="ml-auto flex items-center gap-2 text-xs text-slate-500">
          {item.post && !demo ? (
            <a href={item.post} target="_blank" rel="noopener noreferrer" className="max-w-[10rem] truncate hover:text-slate-300" title="查看原帖">
              {item.sourceName} ↗
            </a>
          ) : (
            <span className="max-w-[10rem] truncate">{item.sourceName}</span>
          )}
          {item.time && <span>· {formatTime(item.time)}</span>}
        </div>
      </div>
    </article>
  );
}
