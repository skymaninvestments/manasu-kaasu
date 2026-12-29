import type { MetadataRoute } from "next";

export const dynamic = "force-static";

/** /test is not listed here: a search engine must be able to open it to read that it should stay out. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: "https://askmywallet.com/sitemap.xml" };
}
