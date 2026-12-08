#!/usr/bin/env node
/**
 * API call ledgers (workflows/ta_usage.json, workflows/google_usage.json) as a git merge driver.
 *
 * Two chats that both spent API calls change the same ledger. A text merge would conflict or, worse,
 * drop calls, letting a later run believe more budget is left than really is. This driver takes the
 * UNION of both sides' calls (deduplicated, sorted by time), so merging can only make the budget
 * stricter, never looser. Registered for the ledgers in .gitattributes (`merge=ledger`); the Integrate
 * workflow enables it with:
 *
 *   git config merge.ledger.driver "node scripts/merge_ledger.mjs %O %A %B"
 *
 * Modes:
 *   node scripts/merge_ledger.mjs <base> <ours> <theirs>   merge driver: writes the union into <ours>
 *   node scripts/merge_ledger.mjs --covers <ledger> <other> exit 0 if <ledger> holds every call of <other>
 *
 * Fails closed (exit 1 = git reports a conflict) on an unreadable or malformed ledger.
 */
import fs from 'node:fs';

const KEY_FIELDS = ['at', 'endpoint', 'location_id', 'query'];
export const callKey = (c) => JSON.stringify(KEY_FIELDS.map((k) => c?.[k] ?? null));

function load(file) {
  if (!file || !fs.existsSync(file) || fs.statSync(file).size === 0) return null; // side added/deleted the file
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(data.calls) || data.calls.some((c) => !Number.isFinite(Date.parse(c?.at)))) {
    throw new Error(`${file}: malformed ledger (calls[].at must be dates)`);
  }
  return data;
}

/** Union of calls; header fields (limit, window) come from the first ledger that has them. */
export function unionLedgers(...ledgers) {
  const present = ledgers.filter(Boolean);
  const seen = new Map();
  for (const l of present) for (const c of l.calls) seen.set(callKey(c), c);
  const { calls: _calls, ...header } = present[0] ?? {};
  return { ...header, calls: [...seen.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)) };
}

/** True if every call of `other` is recorded in `ledger`. */
export const covers = (ledger, other) => {
  const have = new Set((ledger?.calls ?? []).map(callKey));
  return (other?.calls ?? []).every((c) => have.has(callKey(c)));
};

const isCli = process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url).pathname);
if (isCli) {
  try {
    const args = process.argv.slice(2);
    if (args[0] === '--covers') {
      const ok = covers(load(args[1]), load(args[2]));
      console.log(ok ? `✓ ${args[1]} holds every call of ${args[2]}` : `✗ ${args[2]} has calls missing from ${args[1]}`);
      process.exit(ok ? 0 : 1);
    }
    const [base, ours, theirs] = args;
    if (!ours || !theirs) { console.error('usage: merge_ledger.mjs <base> <ours> <theirs> | --covers <ledger> <other>'); process.exit(2); }
    const merged = unionLedgers(load(ours), load(theirs), load(base)); // base too: a call is never forgotten
    fs.writeFileSync(ours, `${JSON.stringify(merged, null, 1)}\n`);
    console.log(`ledger merged: ${merged.calls.length} calls`);
  } catch (e) {
    console.error(`✗ ledger merge refused: ${e.message}`);
    process.exit(1);
  }
}
