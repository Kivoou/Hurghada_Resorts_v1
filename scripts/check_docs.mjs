#!/usr/bin/env node
/**
 * Documentation reference check: every repository path a Markdown file mentions (in `backticks` or as a
 * relative link) must exist. Catches docs that rot after files move. Part of `npm run check`.
 *
 * Skipped on purpose: docs/archive/ (frozen history), generated reports (checked by their generators),
 * globs and placeholders (*, NNN, <…>, …), URLs, and paths inside fenced code blocks.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const tracked = execSync('git ls-files -co --exclude-standard', { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
const mdFiles = tracked.filter((f) => f.endsWith('.md') && !f.startsWith('docs/archive/') && !f.startsWith('docs/generated/') && !f.startsWith('node_modules/') && fs.existsSync(path.join(ROOT, f)));
const EXT = /\.(md|json|mjs|js|jsx|yml|yaml|css|html|svg|png|csv)$/;
const ROOTS = /^(src|docs|workflows|scripts|schema|tests|public|exports|assets|build|ios|\.github)\//;
const ignored = (p) => { try { execSync(`git check-ignore -q ${JSON.stringify(p)}`, { cwd: ROOT }); return true; } catch { return false; } };
const placeholder = /[*<>…]|NNN|NN\b|\{|\$/;

const problems = [];
for (const f of mdFiles) {
  const text = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/```[\s\S]*?```/g, '');
  const refs = new Set();
  for (const m of text.matchAll(/`([^`\s]+)`/g)) refs.add(m[1]);
  for (const m of text.matchAll(/\]\((?!https?:|#|mailto:)([^)\s#]+)/g)) refs.add(path.relative(ROOT, path.resolve(path.dirname(path.join(ROOT, f)), m[1])));
  for (let ref of refs) {
    ref = ref.replace(/[),.;:]+$/, '').replace(/:\d+(-\d+)?$/, '');
    if (placeholder.test(ref) || /^https?:/.test(ref)) continue;
    const isPath = ROOTS.test(ref) || (EXT.test(ref) && ref.includes('/')) || /^[A-Z_]+\.md$/.test(ref);
    if (!isPath) continue;
    if (ignored(ref)) continue; // git-ignored paths (e.g. raw API output) legitimately do not exist in a checkout
    const candidates = [ref, path.join(path.dirname(f), ref)];
    if (!candidates.some((c) => fs.existsSync(path.join(ROOT, c)))) problems.push(`${f}: \`${ref}\` does not exist`);
  }
}
for (const p of problems) console.error(`✗ ${p}`);
console.log(`${problems.length ? '✗' : '✓'} docs: ${mdFiles.length} files checked · ${problems.length} broken reference(s)`);
process.exit(problems.length ? 1 : 0);
