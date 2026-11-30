import type { MetadataRoute } from "next";
import { getFindings, getPrograms } from "@/lib/data";
import { siteUrl } from "@/lib/seo";

// Static export: build sitemap.xml once at build time.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, lastModified?: string): MetadataRoute.Sitemap[number] =>
    ({ url: siteUrl(path), ...(lastModified ? { lastModified } : {}) });
  return [
    page("/"),
    page("/findings/"),
    page("/programs/"),
    page("/documents/"),
    page("/methodology/"),
    page("/about/"),
    ...getFindings().map((f) => page(`/findings/${f.id}/`, f.updatedAt)),
    ...getPrograms().map((p) => page(`/programs/${p.id}/`)),
  ];
}
