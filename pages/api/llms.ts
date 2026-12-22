import fs from "fs";
import matter from "gray-matter";
import path from "path";

const SITE_URL = "https://www.marcusmth.com";

type LlmsPost = {
  slug: string;
  title: string;
  description?: string;
  date?: string;
  lastUpdated?: string;
};

function clean(value: unknown): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function dateOnly(value: unknown): string | undefined {
  const text = clean(value);
  return text ? text.split("T")[0] : undefined;
}

function loadPublishedPosts(): LlmsPost[] {
  const dir = path.resolve(process.cwd(), "content/blog");
  return fs
    .readdirSync(dir)
    .filter((fileName) => fileName.endsWith(".md"))
    .map((fileName): LlmsPost | null => {
      const slug = fileName.replace(/\.md$/, "");
      const file = fs.readFileSync(path.join(dir, fileName), "utf-8");
      const { data: frontmatter } = matter(file);
      if (frontmatter.isPublished === false) return null;
      return {
        slug,
        title: clean(frontmatter.title) || slug,
        description: clean(frontmatter.description) || undefined,
        date: dateOnly(frontmatter.date),
        lastUpdated: dateOnly(frontmatter.lastUpdated),
      };
    })
    .filter((post): post is LlmsPost => post !== null)
    .sort((a, b) =>
      (b.lastUpdated ?? b.date ?? "").localeCompare(a.lastUpdated ?? a.date ?? "")
    );
}

function generateLlmsTxt() {
  const posts = loadPublishedPosts();
  const postLines = posts.map((post) => {
    const details = [
      post.description,
      post.lastUpdated ? `Updated ${post.lastUpdated}.` : undefined,
    ]
      .filter(Boolean)
      .join(" ");
    return `- [${post.title}](${SITE_URL}/${post.slug})${
      details ? `: ${details}` : ""
    }`;
  });

  return [
    "# Marcus Smith",
    "",
    "> Personal site of Marcus Smith, software engineer and engineering manager. Writing on software engineering, AI, startups, YouTube, travel, and tools.",
    "",
    "## Key pages",
    "",
    `- [Home](${SITE_URL}/): Latest posts and site overview.`,
    `- [About](${SITE_URL}/about): About Marcus Smith.`,
    `- [Resume](${SITE_URL}/about/resume/engineering-manager): Engineering manager resume.`,
    `- [Sitemap](${SITE_URL}/sitemap.xml): XML sitemap index.`,
    "",
    "## Posts",
    "",
    ...postLines,
    "",
  ].join("\n");
}

export default function llms(req, res) {
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=3600");
  res.end(generateLlmsTxt());
  return undefined;
}
