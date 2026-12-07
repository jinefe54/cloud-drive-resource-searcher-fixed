export interface ResultItem {
  id: string;
  drive: string;
  url: string;
  password: string;
  title: string;
  content: string;
  tags: string[];
  source: string;
  sourceName: string;
  post?: string;
  time: string;
  score: number;
}

export interface Group {
  id: string;
  name: string;
  count: number;
  items: ResultItem[];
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
  groups: Group[];
  sources: SourceStat[];
}
