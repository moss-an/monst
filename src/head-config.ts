/**
 * @file head-config.ts
 * @description 各ページのheadタグ定義
 */

import { siteConfig, type PageKey, type SiteConfig } from "./site-config";

export interface HeadSiteConfig extends SiteConfig {
  commonHeadTags: string[];
}

export interface PageHeadConfig {
  path: string;
  title: string;
  description: string;
  ogImage?: string;
  extraHeadTags?: string[];
}

export const headSiteConfig: HeadSiteConfig = {
  ...siteConfig,
  // 全ページ共通の <head> 要素
  // 配信ベース（base）やページ階層に応じて自動置換したい箇所には {prefix} を使えます
  commonHeadTags: [
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    '<link rel="icon" type="image/svg+xml" href="{prefix}favicon.svg" />',
    '<link rel="icon" href="{prefix}favicon.ico" sizes="32x32" />',
    '<link rel="apple-touch-icon" sizes="180x180" href="{prefix}apple-touch-icon.png" />',
  ],
};

export const pagesHeadConfig: Record<string, PageHeadConfig> = {
  main: {
    path: "",
    title: "モンスト 便利ツール集",
    description: "モンスターストライクをより楽しむためのツール集です。",
    // このページ固有で <head> に追加したいタグがあればここに記述（{prefix} 使用可）
    extraHeadTags: [],
  },
  privacy: {
    path: "privacy/",
    title: "プライバシーポリシー",
    description: "「モンスト 便利ツール集」のプライバシーポリシーです。",
    extraHeadTags: [],
  },
  terms: {
    path: "terms/",
    title: "利用規約",
    description: "「モンスト 便利ツール集」の利用規約です。",
    extraHeadTags: [],
  },
  "event-calendar": {
    path: "event-calendar/",
    title: "モンスト イベントカレンダー",
    description:
      "モンスターストライクの開催イベントを確認できるカレンダーです。クエスト・キャンペーン・ガチャなどの期間をチェックできます。",
    extraHeadTags: [],
  },
  "shot-skill-search": {
    path: "shot-skill-search/",
    title: "モンスト ショットスキル検索",
    description:
      "モンスターストライクのショットスキル検索ツールです。ショットスキル内容やモンスター名から、対象を検索できます。",
    extraHeadTags: [],
  },
  "assist-skill-search": {
    path: "assist-skill-search/",
    title: "モンスト アシストスキル検索",
    description:
      "モンスターストライクのアシストスキル検索ツールです。アシストスキル内容やモンスター名から、対象を検索できます。",
    extraHeadTags: [],
  },
  "rank-calc": {
    path: "rank-calc/",
    title: "モンスト ランク上げ計算",
    description:
      "モンスターストライクにおけるノマクエ等の周回数・経験値シミュレーターです。累計経験値からのランク計算・ランク上限を超えた経験値テーブルの編集・クエスト経験値や経験値倍率の自由設定など、細かく条件を指定できます。",
    extraHeadTags: [],
  },
  "score-calc": {
    path: "score-calc/",
    title: "モンスト スコア計算",
    description:
      "モンスターストライクにおける獲得メダル数シミュレーターです。クエスト1周あたりのマジックストーン数・メダル数を簡単に計算できます。",
    extraHeadTags: [],
  },
  "status-calc": {
    path: "status-calc/",
    title: "モンスト ステータス計算",
    description:
      "モンスターストライクにおけるモンスターのステータス（HP・攻撃力・スピード）シミュレーターです。ステータスの許容範囲・モンスポット・実の種類や等級などの条件指定から、それを満たすわくわくの実の組み合わせパターンを一覧で検索できます。",
    extraHeadTags: [],
  },
};
