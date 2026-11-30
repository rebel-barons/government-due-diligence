import type { MetadataRoute } from "next";
import { getFindings, getPrograms } from "@/lib/data";

// Static export: build sitemap.xml once at build time.
export const dynamic = "force-static";

// Full public URL of the site root, e.g. https://<owner>.github.io/<repo> (set in the Pages workflow).
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, lastModified?: string): MetadataRoute.Sitemap[number] =>
    ({ url: `${SITE}${path}`, ...(lastModified ? { lastModified } : {}) });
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
