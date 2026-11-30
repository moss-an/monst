/**
 * @file site-config.ts
 * @description サイト共通の基本情報定義
 */

export type PageKey = string;

export interface SiteBaseConfig {
  siteName: string;
  siteUrl: string;
  defaultOgImage: string;
  twitterCard: string;
}

export const siteBaseConfig: SiteBaseConfig = {
  siteName: "モンスト 便利ツール集",
  siteUrl: "https://monst.moss-an.workers.dev/",
  defaultOgImage: "https://monst.moss-an.workers.dev/ogp.png",
  twitterCard: "summary_large_image",
};
