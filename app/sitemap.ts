import type { MetadataRoute } from "next";

export const dynamic = "force-static";

/** The pages worth finding in a search. Change the date when a page's words change. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://askmywallet.com/", lastModified: "2026-12-29" },
    { url: "https://askmywallet.com/privacy", lastModified: "2026-12-28" },
    { url: "https://askmywallet.com/data-policy", lastModified: "2026-12-28" },
    { url: "https://askmywallet.com/delete-data", lastModified: "2026-12-25" },
  ];
}
