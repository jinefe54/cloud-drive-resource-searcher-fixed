export interface DriveMeta {
  name: string;
  short: string;
  color: string;
}

/** 各网盘的展示信息（颜色仅用于前端标识） */
export const DRIVE_META: Record<string, DriveMeta> = {
  baidu: { name: "百度网盘", short: "百", color: "#3b82f6" },
  quark: { name: "夸克网盘", short: "夸", color: "#8b5cf6" },
  aliyun: { name: "阿里云盘", short: "阿", color: "#f97316" },
  xunlei: { name: "迅雷云盘", short: "迅", color: "#0ea5e9" },
  tianyi: { name: "天翼云盘", short: "天", color: "#ef4444" },
  uc: { name: "UC网盘", short: "UC", color: "#f59e0b" },
  "115": { name: "115网盘", short: "115", color: "#10b981" },
  "123": { name: "123云盘", short: "123", color: "#14b8a6" },
  mobile: { name: "移动云盘", short: "移", color: "#06b6d4" },
  pikpak: { name: "PikPak", short: "PP", color: "#84cc16" },
  lanzou: { name: "蓝奏云", short: "蓝", color: "#6366f1" },
  weiyun: { name: "腾讯微云", short: "微", color: "#2563eb" },
  ctfile: { name: "城通网盘", short: "城", color: "#d946ef" },
  jianguo: { name: "坚果云", short: "坚", color: "#a16207" },
  gdrive: { name: "Google Drive", short: "G", color: "#22c55e" },
  onedrive: { name: "OneDrive", short: "OD", color: "#0284c7" },
  mega: { name: "MEGA", short: "M", color: "#dc2626" },
  magnet: { name: "磁力链接", short: "磁", color: "#64748b" },
  ed2k: { name: "电驴 ed2k", short: "驴", color: "#78716c" },
};

export function driveMeta(id: string, fallbackName?: string): DriveMeta {
  return DRIVE_META[id] ?? { name: fallbackName ?? id, short: "?", color: "#64748b" };
}
