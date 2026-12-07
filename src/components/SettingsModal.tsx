import { useState } from "react";
import type { Settings } from "../lib/api";

type Tab = "settings" | "help";

export function SettingsModal({
  value,
  onSave,
  onClose,
}: {
  value: Settings;
  onSave: (s: Settings) => void;
  onClose: () => void;
}) {
  const [s, setS] = useState<Settings>(value);
  const [tab, setTab] = useState<Tab>("settings");

  const field = "w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-cyan-400/60";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-white/10 bg-slate-950 p-5 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex gap-1 rounded-xl bg-white/5 p-1 text-sm">
            {(
              [
                ["settings", "设置"],
                ["help", "使用 & 部署"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`rounded-lg px-3 py-1.5 transition ${tab === k ? "bg-white/15 text-white" : "text-slate-400 hover:text-slate-200"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="关闭">
            ✕
          </button>
        </div>

        {tab === "settings" ? (
          <div className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-200">后端地址</span>
              <input
                className={field}
                placeholder="留空 = 与本页面同域（推荐）。例：https://pan-search.pages.dev"
                value={s.apiBase}
                onChange={(e) => setS({ ...s, apiBase: e.target.value })}
              />
              <span className="mt-1 block text-xs text-slate-500">前端和后端分开部署时才需要填写。</span>
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-200">访问口令</span>
              <input
                className={field}
                type="password"
                placeholder="后端设置了 ACCESS_TOKEN 时填写"
                value={s.token}
                onChange={(e) => setS({ ...s, token: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-200">自定义 Telegram 频道</span>
              <textarea
                className={field + " h-20 resize-none"}
                placeholder={"留空 = 使用后端默认频道\n多个用逗号或换行分隔，例：jiaocheng, fuliziyuan"}
                value={s.channels}
                onChange={(e) => setS({ ...s, channels: e.target.value })}
              />
              <span className="mt-1 block text-xs text-slate-500">只填频道用户名（t.me/s/ 后面那段），频道需开启网页预览。</span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <input type="checkbox" className="mt-1 size-4 accent-cyan-400" checked={s.deep} onChange={(e) => setS({ ...s, deep: e.target.checked })} />
              <span>
                <span className="block text-sm font-medium text-slate-200">深度搜索</span>
                <span className="block text-xs text-slate-500">每个频道多翻一页，结果更多但更慢；Cloudflare 免费版会相应减少频道数量。</span>
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={onClose} className="rounded-xl px-4 py-2 text-sm text-slate-400 hover:bg-white/10">
                取消
              </button>
              <button
                onClick={() => onSave(s)}
                className="rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 px-5 py-2 text-sm font-semibold text-white hover:brightness-110"
              >
                保存
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-sm leading-relaxed text-slate-300">
            <section>
              <h4 className="mb-1 font-semibold text-white">怎么搜更准</h4>
              <ul className="list-disc space-y-1 pl-5 text-slate-400">
                <li>多个关键词用空格分开，结果必须同时包含所有词，例如 <code className="text-cyan-300">剪映 教程</code>。</li>
                <li>先用「大类词」（如 <code className="text-cyan-300">PS 教程</code>），再用右侧的网盘标签与「结果内过滤」缩小范围。</li>
                <li>链接失效很常见：同一资源多个网盘 / 多个来源，换一个试试；点「↗ 原帖」可以看到评论与失效反馈。</li>
              </ul>
            </section>
            <section>
              <h4 className="mb-1 font-semibold text-white">部署到 Cloudflare（约 5 分钟，免费）</h4>
              <ol className="list-decimal space-y-1 pl-5 text-slate-400">
                <li>把本项目代码推送到你的 GitHub 仓库。</li>
                <li>登录 Cloudflare → Workers &amp; Pages → Create → Pages → Connect to Git，选择该仓库。</li>
                <li>构建命令填 <code className="text-cyan-300">npm run build</code>，输出目录填 <code className="text-cyan-300">dist</code>，保存并部署。</li>
                <li>项目里的 <code className="text-cyan-300">functions/</code> 目录会被自动识别为后端接口，无需额外配置。</li>
                <li>可选：在 Settings → Variables 里添加 <code className="text-cyan-300">ACCESS_TOKEN</code>（防盗刷）、<code className="text-cyan-300">TG_CHANNELS</code>（自定义频道）、<code className="text-cyan-300">PANSOU_API</code>（接入更多站点源）。</li>
              </ol>
              <p className="mt-2 text-xs text-slate-500">完整步骤见项目根目录 README.md。</p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
