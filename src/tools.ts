/**
 * @file tools.ts
 * @description アプリケーション内のツール一覧定義
 */

export interface ToolItem {
  name: string;
  path: string;
  description: string;
}

export const TOOLS: ToolItem[] = [
  {
    name: "イベントカレンダー",
    path: "event-calendar/",
    description:
      "開催中・開催予定のクエストやキャンペーン、ガチャなどのスケジュールを確認できます。",
  },
  {
    name: "ランク上げ計算",
    path: "rank-calc/",
    description: "目標ランクまでの必要経験値や周回数を計算します。",
  },
  {
    name: "スコア計算",
    path: "score-calc/",
    description:
      "クエスト1周あたりのマジックストーン数・メダル数を計算します。",
  },
  {
    name: "ステータス計算",
    path: "status-calc/",
    description:
      "目標のHP・攻撃力・スピード範囲に収まるわくわくの実の組み合わせを計算します。",
  },
  {
    name: "ショットスキル検索",
    path: "shot-skill-search/",
    description: "ショットスキル内容やモンスター名から対象を検索します。",
  },
  {
    name: "アシストスキル検索",
    path: "assist-skill-search/",
    description: "アシストスキル内容やモンスター名から対象を検索します。",
  },
];
