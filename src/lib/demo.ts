import type { ResultItem, SearchResponse } from "./types";

/** 仅用于「未部署后端时预览界面」的示例数据，链接均为占位，不可访问 */
function mk(i: number, drive: string, title: string, content: string, tags: string[], source: string, daysAgo: number, password = ""): ResultItem {
  const sample: Record<string, string> = {
    baidu: "https://pan.baidu.com/s/1demo",
    quark: "https://pan.quark.cn/s/demo",
    aliyun: "https://www.alipan.com/s/demo",
    xunlei: "https://pan.xunlei.com/s/demo",
    tianyi: "https://cloud.189.cn/t/demo",
    "115": "https://115.com/s/demo",
    "123": "https://www.123pan.com/s/demo",
    uc: "https://drive.uc.cn/s/demo",
  };
  return {
    id: `demo-${i}`,
    drive,
    url: `${sample[drive]}${i}`,
    password,
    title,
    content,
    tags,
    source: `tg:demo`,
    sourceName: source,
    time: new Date(Date.now() - daysAgo * 86400000).toISOString(),
    score: 20 - i,
  };
}

export function demoResponse(q: string): SearchResponse {
  const items: ResultItem[] = [
    mk(1, "quark", `${q}｜零基础到实战 全套视频教程`, "含课件源码 · 共 86 节 · 持续更新", ["教程", "视频课", "实战"], "示例频道 A", 2),
    mk(2, "quark", `${q} 进阶精讲（附资料包）`, "课程视频 + 讲义笔记 + 练习题", ["进阶", "资料"], "示例频道 B", 9),
    mk(3, "quark", `【合集】${q} 入门笔记与思维导图`, "PDF 版本，适合打印", ["笔记", "合集"], "示例频道 A", 40),
    mk(4, "baidu", `${q} 完整课程 2025 最新版`, "高清 1080P · 含配套代码", ["2025", "完整版"], "示例频道 C", 1, "ab12"),
    mk(5, "baidu", `${q} 学习资料大全`, "电子书 · 速查表 · 真题", ["资料", "电子书"], "示例频道 D", 18, "x9k2"),
    mk(6, "aliyun", `${q} 训练营录屏`, "共 12 周 · 含作业讲评", ["训练营"], "示例频道 E", 6),
    mk(7, "aliyun", `${q} 实战项目合集`, "8 个项目源码 + 讲解视频", ["项目", "源码"], "示例频道 B", 33),
    mk(8, "xunlei", `${q} 超清教程 4K 录制`, "分 P 命名清晰，方便学习", ["高清"], "示例频道 F", 12, "1234"),
    mk(9, "tianyi", `${q} 公开课资料`, "含课件与课后习题", ["公开课"], "示例频道 G", 70, "c7d8"),
    mk(10, "115", `${q} 教程合集`, "按章节整理", ["合集"], "示例频道 H", 5),
    mk(11, "123", `${q} 资源整理 · 每周更新`, "社区共享，长期有效", ["更新中"], "示例频道 I", 3),
    mk(12, "uc", `${q} 速成教程`, "三天入门", ["速成"], "示例频道 J", 15),
  ];
  const by = new Map<string, ResultItem[]>();
  for (const it of items) by.set(it.drive, [...(by.get(it.drive) ?? []), it]);
  const names: Record<string, string> = { quark: "夸克网盘", baidu: "百度网盘", aliyun: "阿里云盘", xunlei: "迅雷云盘", tianyi: "天翼云盘", "115": "115网盘", "123": "123云盘", uc: "UC网盘" };
  const groups = [...by.entries()]
    .map(([id, list]) => ({ id, name: names[id], count: list.length, items: list }))
    .sort((a, b) => b.count - a.count);
  return { query: q, total: items.length, tookMs: 0, groups, sources: [] };
}
