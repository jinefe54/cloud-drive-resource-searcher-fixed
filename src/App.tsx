import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, clearHistory, loadHistory, loadSettings, pushHistory, saveSettings, searchApi, type Settings } from "./lib/api";
import { demoResponse } from "./lib/demo";
import { driveMeta } from "./lib/drives";
import type { ResultItem, SearchResponse } from "./lib/types";
import { DriveBadge, ResultCard } from "./components/ResultCard";
import { SettingsModal } from "./components/SettingsModal";

const HOT = ["Python 教程", "剪映 教程", "PS 教程", "考研 资料", "英语 学习", "AI 绘画", "副业 教程", "电子书 合集", "设计 素材", "Excel 教程"];
const PAGE = 10;

type Sort = "score" | "time";

function readQuery() {
  return new URLSearchParams(window.location.search).get("q")?.trim() ?? "";
}

export default function App() {
  const [input, setInput] = useState(readQuery());
  const [query, setQuery] = useState("");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [demo, setDemo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | Error | null>(null);
  const [active, setActive] = useState("all");
  const [sort, setSort] = useState<Sort>("score");
  const [filter, setFilter] = useState("");
  const [shown, setShown] = useState<Record<string, number>>({});
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const [history, setHistory] = useState<string[]>(loadHistory);
  const [toast, setToast] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 1800);
  }, []);

  const run = useCallback(
    async (raw: string, s: Settings) => {
      const q = raw.trim();
      if (!q) return;
      abortRef.current?.abort();
      const ctl = new AbortController();
      abortRef.current = ctl;
      setInput(q);
      setQuery(q);
      setLoading(true);
      setError(null);
      setDemo(false);
      setActive("all");
      setFilter("");
      setShown({});
      setHistory(pushHistory(q));
      const url = new URL(window.location.href);
      url.searchParams.set("q", q);
      window.history.replaceState(null, "", url);
      try {
        const res = await searchApi(q, s, ctl.signal);
        setData(res);
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setData(null);
        setError(e as Error);
      } finally {
        if (abortRef.current === ctl) setLoading(false);
      }
    },
    [],
  );

  // 通过链接 ?q=xxx 进入时自动搜索
  useEffect(() => {
    const q = readQuery();
    if (q) void run(q, settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const kws = useMemo(() => query.toLowerCase().split(/[\s,，+]+/).filter(Boolean), [query]);

  const groups = useMemo(() => {
    if (!data) return [];
    const f = filter.trim().toLowerCase();
    return data.groups
      .map((g) => {
        let items: ResultItem[] = g.items;
        if (f) items = items.filter((it) => `${it.title} ${it.content} ${it.tags.join(" ")} ${it.sourceName}`.toLowerCase().includes(f));
        items = [...items].sort((a, b) => (sort === "time" ? (Date.parse(b.time) || 0) - (Date.parse(a.time) || 0) : b.score - a.score));
        return { ...g, items, count: items.length };
      })
      .filter((g) => g.count > 0);
  }, [data, filter, sort]);

  const totalShown = groups.reduce((n, g) => n + g.count, 0);
  const visible = active === "all" ? groups : groups.filter((g) => g.id === active);
  const searched = Boolean(query) || loading;

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    void run(input, settings);
  };

  const SearchBox = (
    <form onSubmit={submit} className="relative w-full">
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        autoFocus={!searched}
        placeholder="输入关键词，例如：Python 教程 / 考研 资料 / 剪映 教程"
        className="w-full rounded-2xl border border-white/15 bg-slate-900/80 py-4 pl-5 pr-28 text-base text-white shadow-2xl shadow-cyan-500/5 outline-none backdrop-blur placeholder:text-slate-500 focus:border-cyan-400/70 focus:ring-4 focus:ring-cyan-400/10"
        enterKeyHint="search"
      />
      <button
        type="submit"
        disabled={loading || !input.trim()}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
      >
        {loading ? "搜索中…" : "搜索"}
      </button>
    </form>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200" style={{ fontFamily: "ui-sans-serif, system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif" }}>
      <div className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 size-[34rem] rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="absolute -right-40 top-20 size-[30rem] rounded-full bg-violet-600/15 blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-4 pb-24">
        {/* 顶栏 */}
        <header className="flex items-center justify-between py-5">
          <button
            onClick={() => {
              setQuery("");
              setData(null);
              setError(null);
              setInput("");
              window.history.replaceState(null, "", window.location.pathname);
            }}
            className="flex items-center gap-2.5"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 text-lg shadow-lg shadow-cyan-500/30">🔎</span>
            <span className="text-lg font-bold tracking-tight text-white">
              网盘搜 <span className="font-normal text-slate-500">PanSearch</span>
            </span>
          </button>
          <button
            onClick={() => setShowSettings(true)}
            className="rounded-xl border border-white/10 px-3.5 py-2 text-sm text-slate-300 transition hover:bg-white/10"
          >
            ⚙ 设置 / 部署说明
          </button>
        </header>

        {/* 首页 */}
        {!searched && (
          <section className="mx-auto max-w-2xl pt-10 text-center sm:pt-20">
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              一次搜遍
              <span className="bg-gradient-to-r from-cyan-300 to-violet-400 bg-clip-text text-transparent"> 全网网盘 </span>
              的分享资料
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-slate-400">
              聚合多个 Telegram 资源频道，自动识别 19 类网盘链接与提取码，按网盘分类展示。教程、课程、资料一网打尽。
            </p>
            <div className="mt-8 text-left">{SearchBox}</div>

            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {HOT.map((h) => (
                <button
                  key={h}
                  onClick={() => run(h, settings)}
                  className="rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-sm text-slate-300 transition hover:border-cyan-400/40 hover:bg-cyan-400/10 hover:text-white"
                >
                  {h}
                </button>
              ))}
            </div>

            {history.length > 0 && (
              <div className="mt-8 text-left">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
                  <span>最近搜索</span>
                  <button
                    onClick={() => {
                      clearHistory();
                      setHistory([]);
                    }}
                    className="hover:text-slate-300"
                  >
                    清空
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {history.map((h) => (
                    <button key={h} onClick={() => run(h, settings)} className="rounded-lg bg-white/5 px-3 py-1 text-sm text-slate-400 hover:bg-white/10 hover:text-white">
                      {h}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-14 grid gap-3 text-left sm:grid-cols-3">
              {[
                ["📂", "按网盘分类", "百度、夸克、阿里、迅雷、天翼、115、123、UC、移动、PikPak 等一目了然"],
                ["🔑", "自动提取密码", "识别链接里的 pwd 与正文里的“提取码”，一键复制链接+码"],
                ["☁️", "免费自建", "GitHub + Cloudflare Pages，无需服务器，5 分钟上线"],
              ].map(([icon, t, d]) => (
                <div key={t} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="text-2xl">{icon}</div>
                  <div className="mt-2 font-semibold text-white">{t}</div>
                  <div className="mt-1 text-sm text-slate-500">{d}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 结果页 */}
        {searched && (
          <>
            <div className="sticky top-0 z-20 -mx-4 bg-slate-950/80 px-4 pb-3 pt-1 backdrop-blur">{SearchBox}</div>

            {loading && (
              <div className="mt-16 flex flex-col items-center gap-4 text-slate-400">
                <div className="size-10 animate-spin rounded-full border-2 border-white/10 border-t-cyan-400" />
                <p>正在并行搜索多个频道…</p>
              </div>
            )}

            {!loading && error && (
              <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-rose-400/20 bg-rose-500/5 p-6 text-center">
                <div className="text-3xl">{error instanceof ApiError && error.kind === "no-backend" ? "🛠️" : "⚠️"}</div>
                <p className="mt-3 font-medium text-rose-200">{error.message}</p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <button onClick={() => setShowSettings(true)} className="rounded-xl border border-white/15 px-4 py-2 text-sm hover:bg-white/10">
                    打开设置 / 部署说明
                  </button>
                  <button onClick={() => run(query, settings)} className="rounded-xl border border-white/15 px-4 py-2 text-sm hover:bg-white/10">
                    重试
                  </button>
                  {error instanceof ApiError && error.kind === "no-backend" && (
                    <button
                      onClick={() => {
                        setData(demoResponse(query));
                        setDemo(true);
                        setError(null);
                      }}
                      className="rounded-xl bg-white/10 px-4 py-2 text-sm hover:bg-white/15"
                    >
                      先看看界面（示例数据）
                    </button>
                  )}
                </div>
              </div>
            )}

            {!loading && data && (
              <div className="mt-2">
                {demo && (
                  <div className="mb-4 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">
                    当前展示的是<strong>示例数据</strong>，仅用于预览界面。部署后端后会显示真实搜索结果。
                  </div>
                )}

                <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-400">
                  <span>
                    「<span className="text-white">{data.query}</span>」共找到 <span className="font-semibold text-cyan-300">{data.total}</span> 条分享
                    {data.groups.length > 0 && <>，分布在 {data.groups.length} 个网盘</>}
                  </span>
                  {!demo && (
                    <button onClick={() => setShowSources((v) => !v)} className="text-xs text-slate-500 hover:text-slate-300">
                      {(data.tookMs / 1000).toFixed(1)}s · {data.sources.filter((s) => s.ok).length}/{data.sources.length} 个来源 {showSources ? "▲" : "▼"}
                    </button>
                  )}
                  <div className="ml-auto flex items-center gap-2">
                    <input
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                      placeholder="结果内过滤…"
                      className="w-36 rounded-lg border border-white/10 bg-slate-900/70 px-3 py-1.5 text-sm outline-none placeholder:text-slate-600 focus:border-cyan-400/50"
                    />
                    <div className="flex rounded-lg bg-white/5 p-0.5 text-xs">
                      {(
                        [
                          ["score", "相关度"],
                          ["time", "最新"],
                        ] as const
                      ).map(([k, l]) => (
                        <button key={k} onClick={() => setSort(k)} className={`rounded-md px-2.5 py-1.5 ${sort === k ? "bg-white/15 text-white" : "text-slate-400"}`}>
                          {l}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {showSources && (
                  <div className="mb-4 flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs">
                    {data.sources.map((s) => (
                      <span
                        key={s.source}
                        title={s.error}
                        className={`rounded-md px-2 py-1 ${s.ok ? "bg-emerald-400/10 text-emerald-300" : "bg-rose-400/10 text-rose-300"}`}
                      >
                        {s.source.replace(/^tg:/, "")} · {s.ok ? s.count : "失败"}
                      </span>
                    ))}
                  </div>
                )}

                {data.total === 0 ? (
                  <div className="mt-16 text-center text-slate-400">
                    <div className="text-5xl">🫥</div>
                    <p className="mt-4">没有找到相关分享，试试更短的关键词、换个说法，或在设置里开启「深度搜索」。</p>
                  </div>
                ) : (
                  <div className="grid gap-6 lg:grid-cols-[13rem_1fr]">
                    {/* 网盘导航 */}
                    <nav className="lg:sticky lg:top-24 lg:self-start">
                      <div className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
                        <TabBtn active={active === "all"} onClick={() => setActive("all")} label="全部" count={totalShown} />
                        {groups.map((g) => (
                          <TabBtn key={g.id} active={active === g.id} onClick={() => setActive(g.id)} label={driveMeta(g.id, g.name).name} count={g.count} id={g.id} />
                        ))}
                      </div>
                    </nav>

                    {/* 分类结果 */}
                    <div className="min-w-0 space-y-8">
                      {visible.length === 0 && <p className="text-slate-500">当前过滤条件下没有结果。</p>}
                      {visible.map((g) => {
                        const limit = shown[g.id] ?? (active === "all" ? 5 : PAGE);
                        return (
                          <section key={g.id}>
                            <div className="mb-3 flex items-center gap-3">
                              <DriveBadge id={g.id} size={34} />
                              <h2 className="text-lg font-bold text-white">{driveMeta(g.id, g.name).name}</h2>
                              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-slate-300">{g.count}</span>
                            </div>
                            <div className="grid gap-3">
                              {g.items.slice(0, limit).map((it) => (
                                <ResultCard key={it.id} item={it} kws={kws} demo={demo} onToast={notify} />
                              ))}
                            </div>
                            {g.count > limit && (
                              <div className="mt-3 flex gap-2">
                                <button
                                  onClick={() => setShown((p) => ({ ...p, [g.id]: limit + PAGE }))}
                                  className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/10"
                                >
                                  展开更多（还有 {g.count - limit} 条）
                                </button>
                                {active === "all" && (
                                  <button onClick={() => setActive(g.id)} className="rounded-xl px-4 py-2 text-sm text-cyan-300 hover:bg-cyan-400/10">
                                    只看{driveMeta(g.id, g.name).name} →
                                  </button>
                                )}
                              </div>
                            )}
                          </section>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        <footer className="mt-20 text-center text-xs leading-relaxed text-slate-600">
          本工具仅聚合公开网页中的分享链接，不存储任何文件。请遵守当地法律法规，尊重版权，下载后 24 小时内删除。
        </footer>
      </div>

      {toast && (
        <div className="fixed bottom-8 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-white px-5 py-2 text-sm font-medium text-slate-900 shadow-2xl">{toast}</div>
      )}

      {showSettings && (
        <SettingsModal
          value={settings}
          onClose={() => setShowSettings(false)}
          onSave={(s) => {
            setSettings(s);
            saveSettings(s);
            setShowSettings(false);
            notify("设置已保存");
            if (query) void run(query, s);
          }}
        />
      )}
    </div>
  );
}

function TabBtn({ active, onClick, label, count, id }: { active: boolean; onClick: () => void; label: string; count: number; id?: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm transition lg:w-full ${
        active ? "bg-white/15 text-white" : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
      }`}
    >
      {id ? <DriveBadge id={id} size={22} /> : <span className="flex size-[22px] items-center justify-center text-base">🗂</span>}
      <span className="whitespace-nowrap">{label}</span>
      <span className="ml-auto rounded-full bg-white/10 px-2 text-xs">{count}</span>
    </button>
  );
}
