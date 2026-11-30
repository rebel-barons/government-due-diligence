import type { Metadata } from "next";

export const SITE_NAME = "政府デューデリジェンス";

/** Full public URL of the site root, e.g. https://<owner>.github.io/<repo> (set in the Pages workflow). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

/** Absolute URL of a site path such as "/findings/". */
export const siteUrl = (path: string) => `${SITE_URL}${path}`;

/** Search snippets are cut around 120 Japanese characters; keep whole and end with … when cut. */
export function clip(s: string, n = 120): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length <= n ? t : t.slice(0, n - 1) + "…";
}

/** Title, description, canonical URL and Open Graph for one page. */
export function pageMeta(path: string, title: string | null, description: string): Metadata {
  const url = siteUrl(path);
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: SITE_NAME, locale: "ja_JP", url, title: title ? `${title} | ${SITE_NAME}` : SITE_NAME, description },
    twitter: { card: "summary", title: title ? `${title} | ${SITE_NAME}` : SITE_NAME, description },
  };
}
