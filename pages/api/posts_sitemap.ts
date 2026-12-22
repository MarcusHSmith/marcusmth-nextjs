import { loadPosts } from "../../lib/load-posts";
import fs from "fs";
import escape from "escape-html";
import matter from "gray-matter";
import path from "path";
import { READING_BASE_SLUG } from "../../utils/constants";

function dateOnly(value: unknown): string | undefined {
  if (!value) return undefined;
  if (value instanceof Date) return value.toISOString().split("T")[0];
  const text = String(value).trim();
  return text ? text.split("T")[0] : undefined;
}

async function generateSiteMap() {
  const today = new Date().toISOString().split("T")[0];
  const posts = await loadPosts();

  // Also load reading series files from subfolder
  const readingDir = path.resolve(process.cwd(), "content/blog/reading");
  let readingPosts: Array<{ slug: string; isReading: boolean }> = [];
  try {
    const readingFiles = fs.readdirSync(readingDir);
    readingPosts = readingFiles
      .filter((fileName) => fileName.endsWith(".md"))
      .map((fileName) => ({
        slug: fileName.replace(".md", ""),
        isReading: true,
      }));
  } catch (error) {
    // Reading directory doesn't exist, skip
  }

  // Tag regular posts with isReading: false
  const allPosts: Array<{ slug: string; isReading: boolean }> = [
    ...posts.map((slug) => ({ slug, isReading: false })),
    ...readingPosts,
  ];

  const postsWithDates = allPosts
    .map(({ slug, isReading }) => {
      try {
        const filePath = isReading
          ? path.resolve(process.cwd(), `content/blog/reading/${slug}.md`)
          : path.resolve(process.cwd(), `content/blog/${slug}.md`);
        const file = fs.readFileSync(filePath, "utf-8");
        const { data: frontmatter } = matter(file);

        // Only include published posts
        if (frontmatter.isPublished === false) {
          return null;
        }

        const urlSlug = isReading ? `${READING_BASE_SLUG}/${slug}` : slug;
        // Prefer the edit date, then publish date. Only fall back to today
        // when frontmatter has neither, so unchanged posts do not look fresh.
        const lastmod =
          dateOnly(frontmatter.lastUpdated) ??
          dateOnly(frontmatter.date) ??
          today;

        return { slug: urlSlug, lastmod };
      } catch (error) {
        // Fallback: assume it's a regular post
        return null;
      }
    })
    .filter((post) => post !== null);

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${postsWithDates
  .map(({ slug, lastmod }) => {
    return `  <url>
    <loc>${escape(`https://www.marcusmth.com/${slug}`)}</loc>
    <lastmod>${escape(lastmod)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`;
  })
  .join("\n")}
</urlset>`;
}

export default async function sitemap(req, res) {
  const sitemap = await generateSiteMap();
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/xml");
  res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=3600");
  res.setHeader("X-Sitemap-Version", Date.now().toString());
  res.end(sitemap);

  return undefined;
}
