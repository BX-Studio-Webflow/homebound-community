/**
 * Downloads exterior renders from Air share links listed in the Altadena
 * exterior-scheme request document.
 *
 * Air share pages are public. Each page embeds its render as an imgix URL
 * (`air-prod.imgix.net` / `air-original.imgix.net`), keyed by the color-scheme
 * id in the link (`/c/<schemeId>`). Project-level links (no `/c/`) embed the
 * default render for that project.
 *
 * Usage:
 *   node scripts/download-air-exteriors.mjs [path-to-request.md]
 *
 * Output:
 *   src/example-assets/ADU/exteriors-input/<Plan>/<Style>/Sch N - <Name>.jpg
 *   src/example-assets/Altadena/exteriors-input/craftsman-classic-cream/<Plan>.png
 *   src/example-assets/ADU/exteriors-input/air-download-manifest.json
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_REQUEST = path.resolve(
  'C:/Users/user/.cursor/projects/c-Users-user-projects-homebound-community/attachments/550a8939-c2b0-4bc9-a591-2645739dd288/BX___HB_Altadena_Exterior_Schemes_Request.md',
);
const requestPath = path.resolve(process.argv[2] ?? DEFAULT_REQUEST);
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const aduOut = path.join(repoRoot, 'src/example-assets/ADU/exteriors-input');
const mainOut = path.join(repoRoot, 'src/example-assets/Altadena/exteriors-input/craftsman-classic-cream');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) homebound-asset-download/1.0';
const IMG_RE = /https:\/\/air-(prod|original)\.imgix\.net\/([0-9a-f-]{36})\.(jpe?g|png|webp)/gi;

const ADU_PLAN_DIRS = {
  'Studio ADU': 'Studio ADU',
  '2 Story ADU': 'Two-Story ADU',
  'ADU Carriage House (AB)': 'Carriage House ADU',
};

const STYLE_DIRS = {
  Craftsman: 'Craftsman',
  "Janes Cottage": 'Janes Cottage',
  Spanish: 'Spanish',
};

/** Parse the request document into jobs. */
async function parseJobs(file) {
  const lines = (await fs.readFile(file, 'utf8')).split(/\r?\n/);
  const jobs = [];
  let plan = null;
  let style = null;
  let mainSection = false;

  for (const raw of lines) {
    const line = raw.trim();

    const planMatch = line.match(/^\*\*(.+?):\*\*/);
    if (planMatch && ADU_PLAN_DIRS[planMatch[1]]) {
      plan = ADU_PLAN_DIRS[planMatch[1]];
      style = null;
      mainSection = false;
      continue;
    }
    if (/^!?\[\]\[image2\]/.test(line) || /Craftsman Scheme 1 Classic Cream/i.test(line)) {
      mainSection = true;
      plan = null;
      style = null;
      continue;
    }

    const styleMatch = line.match(/^\*\*(Craftsman|Janes Cottage|Spanish):\*\*/);
    if (styleMatch && plan) {
      style = STYLE_DIRS[styleMatch[1]];
      continue;
    }

    const schemeMatch = line.match(
      /^\[Scheme (\d) ([^\]]+)\]\((https:\/\/app\.air\.inc\/a\/[^)]+\/b\/[^)]+\/c\/[^)]+)\)/,
    );
    if (schemeMatch && plan && style) {
      const [, num, name, url] = schemeMatch;
      jobs.push({
        kind: 'scheme',
        plan,
        style,
        schemeNumber: Number(num),
        schemeName: name.trim(),
        sourceUrl: url,
        outDir: path.join(aduOut, plan, style),
        outBase: `Sch ${num} - ${name.trim()}`,
      });
      continue;
    }

    const mainMatch = line.match(/^\[([^\]]+)\]\((https:\/\/app\.air\.inc\/a\/[a-z0-9]+)\)$/i);
    if (mainMatch && mainSection) {
      const [, label, url] = mainMatch;
      jobs.push({
        kind: 'main',
        plan: label.trim(),
        sourceUrl: url,
        outDir: mainOut,
        outBase: label.trim(),
      });
    }
  }
  return jobs;
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return { text: await res.text(), finalUrl: res.url };
}

async function fetchBytes(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Try the full-resolution host first, then the web-optimized host. */
async function downloadRender(id, ext) {
  const hosts = ['air-original', 'air-prod'];
  for (const host of hosts) {
    const url = `https://${host}.imgix.net/${id}.${ext}`;
    try {
      const bytes = await fetchBytes(url);
      return { url, bytes };
    } catch {
      // try next host
    }
  }
  throw new Error(`No downloadable render for ${id}.${ext}`);
}

async function resolveJob(job) {
  const { text, finalUrl } = await fetchText(job.sourceUrl);
  const title = (text.match(/alt="([^"]+)"[^>]*src="https:\/\/air-(?:prod|original)\.imgix\.net/) ?? [])[1] ?? '';

  let imageId;
  let ext;
  if (job.kind === 'scheme') {
    const schemeId = job.sourceUrl.split('/c/')[1]?.split(/[/?#]/)[0];
    const matches = [...text.matchAll(IMG_RE)].map((m) => ({ id: m[2], ext: m[3].toLowerCase() }));
    const hit = matches.find((m) => m.id === schemeId) ?? null;
    if (!hit) throw new Error(`Scheme ${schemeId} image not found on page`);
    imageId = hit.id;
    ext = hit.ext === 'jpeg' ? 'jpg' : hit.ext;
  } else {
    const hit = [...text.matchAll(IMG_RE)][0];
    if (!hit) throw new Error(`No render found on project page ${job.sourceUrl}`);
    imageId = hit[2];
    ext = hit[3].toLowerCase() === 'jpeg' ? 'jpg' : hit[3].toLowerCase();
  }

  const { url, bytes } = await downloadRender(imageId, ext);
  const outFile = path.join(job.outDir, `${job.outBase}.${ext}`);
  await fs.mkdir(job.outDir, { recursive: true });
  await fs.writeFile(outFile, bytes);

  return {
    plan: job.plan,
    style: job.style ?? null,
    scheme: job.schemeNumber ?? null,
    schemeName: job.schemeName ?? null,
    airAlt: title,
    sourceUrl: job.sourceUrl,
    resolvedUrl: finalUrl,
    renderUrl: url,
    file: path.relative(repoRoot, outFile).replaceAll('\\', '/'),
    bytes: bytes.length,
  };
}

async function main() {
  const jobs = await parseJobs(requestPath);
  console.log(`Parsed ${jobs.length} jobs from ${requestPath}`);

  const manifest = [];
  const failures = [];
  for (const job of jobs) {
    try {
      const entry = await resolveJob(job);
      manifest.push(entry);
      console.log(`OK  ${entry.file} (${entry.bytes} bytes)`);
    } catch (err) {
      failures.push({ job: job.outBase, plan: job.plan, error: err.message });
      console.error(`ERR ${job.plan} ${job.style ?? ''} ${job.outBase}: ${err.message}`);
    }
  }

  await fs.mkdir(aduOut, { recursive: true });
  await fs.writeFile(
    path.join(aduOut, 'air-download-manifest.json'),
    JSON.stringify({ downloadedAt: new Date().toISOString(), manifest, failures }, null, 2),
  );
  console.log(`\nDone: ${manifest.length} downloaded, ${failures.length} failed.`);
  if (failures.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
