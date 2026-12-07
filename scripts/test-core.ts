/**
 * 后端核心逻辑测试：  npx tsx scripts/test-core.ts [关键词]
 * 1) 单元测试（离线）  2) 真实联网搜索（需要能访问 t.me）
 */
import { classify, cleanUrl, htmlToText, messageToItems, search } from "../functions/_lib/core";

let failed = 0;
function ok(name: string, cond: boolean, extra?: unknown) {
  console.log(`${cond ? "✅" : "❌"} ${name}${cond ? "" : "  → " + JSON.stringify(extra)}`);
  if (!cond) failed++;
}

// ---- 链接识别 ----
const cases: [string, string][] = [
  ["https://pan.baidu.com/s/1abcDEF?pwd=nll1", "baidu"],
  ["https://pan.quark.cn/s/abc123", "quark"],
  ["https://www.alipan.com/s/fznGLS6Y8Ex", "aliyun"],
  ["https://www.aliyundrive.com/s/xyz", "aliyun"],
  ["https://pan.xunlei.com/s/VOabc?pwd=1234", "xunlei"],
  ["https://cloud.189.cn/t/Aj2yEzBnayEj", "tianyi"],
  ["https://drive.uc.cn/s/abc", "uc"],
  ["https://115.com/s/swabc", "115"],
  ["https://115cdn.com/s/swabc", "115"],
  ["https://www.123pan.com/s/abc-def", "123"],
  ["https://www.123684.com/s/abc", "123"],
  ["https://caiyun.139.com/m/i?abc", "mobile"],
  ["https://mypikpak.com/s/VOxxx", "pikpak"],
  ["https://wwi.lanzoup.com/iabc", "lanzou"],
  ["magnet:?xt=urn:btih:0123456789abcdef0123456789abcdef01234567", "magnet"],
  ["https://t.me/abc/123", ""],
  ["https://example.com/s/abc", ""],
];
for (const [u, want] of cases) ok(`classify ${u}`, (classify(u) ?? "") === want, classify(u));

// ---- 链接清洗 / 提取码 ----
const c = cleanUrl("https://pan.baidu.com/s/1abc?pwd=nll1）");
ok("cleanUrl 提取 pwd 并移除参数", c.pwd === "nll1" && c.url === "https://pan.baidu.com/s/1abc", c);

// ---- 消息解析 ----
const html = `《Python 零基础教程 全套视频》<br/><br/><a href="?q=%23python">#python</a> <a href="?q=%23%E6%95%99%E7%A8%8B">#教程</a><br/><br/>
<i class="emoji"><b>🔗</b></i> <a href="https://pan.baidu.com/s/1AAA?pwd=ab12" target="_blank">https://pan.baidu.com/s/1AAA?pw…</a><br/>
夸克：<a href="https://pan.quark.cn/s/bbb">https://pan.quark.cn/s/bbb</a> 提取码：xY9z<br/>阿里：https://www.alipan.com/s/ccc 密码: 8888`;
const items = messageToItems({ id: 1, channel: "test", channelName: "测试频道", text: htmlToText(html), time: "2025-01-01T00:00:00+00:00" });
ok("解析出 3 个链接", items.length === 3, items.map((i) => i.url));
ok("标题正确", items[0]?.title === "Python 零基础教程 全套视频", items[0]?.title);
ok("百度提取码来自 pwd 参数", items.find((i) => i.drive === "baidu")?.password === "ab12");
ok("夸克提取码来自文字", items.find((i) => i.drive === "quark")?.password === "xY9z", items.find((i) => i.drive === "quark"));
ok("阿里提取码来自文字", items.find((i) => i.drive === "aliyun")?.password === "8888", items.find((i) => i.drive === "aliyun"));
ok("标签解析", items[0]?.tags.includes("python") && items[0]?.tags.includes("教程"), items[0]?.tags);

// ---- 联网测试 ----
const q = process.argv[2] || "python 教程";
console.log(`\n🌐 联网搜索：「${q}」...`);
const t0 = Date.now();
const r = await search({ q, pages: 1 });
console.log(`用时 ${Date.now() - t0}ms，共 ${r.total} 条，${r.groups.length} 个网盘分类`);
for (const g of r.groups) {
  console.log(`\n【${g.name}】${g.count} 条`);
  for (const it of g.items.slice(0, 3)) console.log(`  - ${it.title}  ${it.url}  ${it.password ? "码:" + it.password : ""}  (${it.sourceName})`);
}
const okSources = r.sources.filter((s) => s.ok).length;
console.log(`\n来源：${okSources}/${r.sources.length} 个频道请求成功`);
const bad = r.sources.filter((s) => !s.ok);
if (bad.length) console.log("失败：", bad.map((b) => `${b.source}(${b.error})`).join(", "));
ok("联网搜索有结果", r.total > 0, r.total);
ok("所有结果都包含关键词", r.groups.every((g) => g.items.every((i) => q.toLowerCase().split(/\s+/).every((k) => `${i.title} ${i.content} ${i.tags.join(" ")}`.toLowerCase().includes(k)))));

console.log(failed ? `\n❌ ${failed} 项失败` : "\n🎉 全部通过");
process.exit(failed ? 1 : 0);
