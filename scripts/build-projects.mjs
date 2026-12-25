// Draws the Projects rows in README.md (assets/projects/*.svg).
// Versions come from GitHub releases and npm; run daily by .github/workflows/projects.yml.
import { mkdir, writeFile } from "node:fs/promises";

const OUT = new URL("../assets/projects/", import.meta.url);

async function json(url, headers = {}) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.json();
}

async function githubRelease(repo) {
  const token = process.env.GITHUB_TOKEN;
  const release = await json(
    `https://api.github.com/repos/${repo}/releases/latest`,
    token ? { authorization: `Bearer ${token}` } : {},
  );
  return { version: release.tag_name, date: release.published_at };
}

async function npmRelease(name) {
  const pkg = await json(`https://registry.npmjs.org/${name}`);
  const latest = pkg["dist-tags"].latest;
  return { version: `v${latest}`, date: pkg.time[latest] };
}

const projects = [
  { slug: "marven", name: "Marven", text: "AI desktop assistant and coding agent", release: () => githubRelease("ahomsi0/Marven") },
  { slug: "benos", name: "Benos", text: "Fine-grained TypeScript framework", release: () => npmRelease("@benosjs/core") },
  { slug: "explain-this-website", name: "Explain This Website", text: "Any website, explained in plain English" },
  { slug: "pixel-forge", name: "Pixel Forge", text: "Turns images into animated pixel art" },
  { slug: "boo", name: "Boo", text: "Shopify storefront for a kids' brand" },
];

const themes = {
  dark: { ink: "#e6edf3", muted: "#8b949e", line: "#30363d", accent: "#2dd4bf" },
  light: { ink: "#1f2328", muted: "#59636e", line: "#d1d9e0", accent: "#0f766e" },
};

function shortDate(iso) {
  const date = new Date(iso);
  const sameYear = date.getUTCFullYear() === new Date().getUTCFullYear();
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

// No viewBox on purpose: the text keeps its size at any width, and the
// media query (which sees the image's own width) stacks the row on phones.
function row({ name, text, status, released, first }, t) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="58" role="img" aria-label="${name}: ${text}. ${status}">
<style>
text{font:400 14px -apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;fill:${t.muted}}
.name{font-size:16px;font-weight:700;fill:${t.ink}}
.status{font-size:13px;text-anchor:end}
.new{font-weight:600;fill:${t.ink}}
@media(max-width:600px){.name{transform:translateY(-10px)}.text{transform:translate(-190px,11px);font-size:13px}.end{transform:translateY(-10px)}}
</style>
${first ? "" : `<path d="M0 .5H4000" stroke="${t.line}"/>\n`}<text class="name" x="0" y="35">${name}</text>
<text class="text" x="190" y="35">${text}</text>
<g class="end"><svg x="100%" overflow="visible"><text class="status${released ? " new" : ""}" x="-24" y="35">${status}</text><path d="M-12 35l8-8m-6.500 0h6.500v6.500" fill="none" stroke="${t.accent}" stroke-width="2"/></svg></g>
</svg>
`;
}

// Fetch everything before writing, so a failed request leaves the old rows alone.
const rows = await Promise.all(
  projects.map(async (project, i) => {
    const release = await project.release?.();
    return {
      ...project,
      first: i === 0,
      released: Boolean(release),
      status: release ? `${release.version} · ${shortDate(release.date)}` : "Live",
    };
  }),
);

await mkdir(OUT, { recursive: true });
for (const project of rows) {
  for (const [theme, colors] of Object.entries(themes)) {
    await writeFile(new URL(`${project.slug}-${theme}.svg`, OUT), row(project, colors));
  }
  console.log(`${project.name}: ${project.status}`);
}
