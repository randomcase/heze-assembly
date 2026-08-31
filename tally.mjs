#!/usr/bin/env node
/* tally.mjs — the teller.
 *
 *   node tally.mjs ballots/*.txt          # count a folder of cast ballots
 *   node tally.mjs --demo                 # count the worked example
 *   node tally.mjs --html result.html     # also write the published result
 *
 * WHY THIS IS A SEPARATE PROGRAM FROM THE BALLOT
 * ballot.html cannot count. It has no script and it never will, because a
 * ballot that can see a running total is a ballot you can vote against a
 * total. Marking and counting are two jobs, and in every system where they are
 * done by the same party in the same place, that is the finding rather than an
 * implementation detail.
 *
 * WHAT THIS PROGRAM PROMISES
 *   · it prints its working. Every number below is reproducible by hand from
 *     the ballots, and the point of printing it is that somebody will.
 *   · it is deterministic. No clock, no randomness, no network. Same ballots
 *     in, same result out, forever.
 *   · it refuses rather than guesses. A malformed ballot is rejected and named,
 *     never repaired into a vote nobody cast.
 *   · it counts abstentions as abstentions. Never as noes.
 *   · one member, one ballot. A duplicate seat number voids BOTH and says so —
 *     because the teller cannot know which was the real one, and picking is
 *     the moment a teller stops being a teller.
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/* ------------------------------------------------------------------- rules
 * Stated here, in one place, and printed with every result. A method you have
 * to read the source to discover is not a method anybody agreed to. */
export const RULES = {
  roll: 30,              // members entitled to vote
  quorumFraction: 0.5,   // ballots required before anything is decided at all
  thresholdFraction: 2 / 3, // of the ADMIT+REJECT cast on that candidate
  singleVeto: false,     // no blackball. See README.
  abstentionCountsAgainst: false,
  sponsorRecusal: true,   // a sponsor does not vote on their own candidate
};

const MARKS = new Set(['admit', 'reject', 'abstain']);

/* Sponsor recusal. Nobody votes on the candidate they put up.
 * This is the 'better vote' fix and it is the cheapest anti-capture rule
 * there is: without it, a member can sponsor a candidate and then supply the
 * vote that carries them, which is one person acting twice in one decision. */
export const SPONSORS = { vane: 'M-003', brannock: 'M-009', okonkwo: 'M-014' };

/* ------------------------------------------------------------------ parse
 * A ballot is the query string the browser produced, one per file or one per
 * line. Anything else is refused by name. */
export function parseBallot(raw, source) {
  const errs = [];
  const text = raw.trim().replace(/^[^?]*\?/, ''); // tolerate a full URL
  if (!text) return { source, errs: ['empty'] };

  let params;
  try { params = new URLSearchParams(text); }
  catch { return { source, errs: ['not a query string'] }; }

  const member = (params.get('member') || '').trim().toUpperCase();
  if (!/^M-\d{3}$/.test(member)) errs.push(`member "${member || '(blank)'}" is not of the form M-000`);

  const marks = {};
  for (const [k, v] of params) {
    if (!k.startsWith('c_')) continue;
    const cand = k.slice(2);
    const mark = v.trim().toLowerCase();
    if (!MARKS.has(mark)) { errs.push(`candidate ${cand}: mark "${v}" is not admit/reject/abstain`); continue; }
    if (cand in marks) { errs.push(`candidate ${cand} marked twice`); continue; }
    marks[cand] = mark;
  }
  if (Object.keys(marks).length === 0) errs.push('no candidate marks');

  return { source, member, marks, errs };
}

/* ------------------------------------------------------------------ count */
export function tally(ballots) {
  const rejected = ballots.filter((b) => b.errs.length);
  const clean = ballots.filter((b) => !b.errs.length);

  // one member, one ballot — a duplicate voids every ballot from that seat
  const seen = new Map();
  for (const b of clean) seen.set(b.member, (seen.get(b.member) || 0) + 1);
  const dupes = [...seen.entries()].filter(([, n]) => n > 1).map(([m]) => m);
  const counted = clean.filter((b) => !dupes.includes(b.member));
  const voided = clean.filter((b) => dupes.includes(b.member));

  const returned = counted.length;
  const quorumNeeded = Math.ceil(RULES.roll * RULES.quorumFraction);
  const quorumMet = returned >= quorumNeeded;

  const candidates = [...new Set(counted.flatMap((b) => Object.keys(b.marks)))].sort();
  const results = candidates.map((c) => {
    const sponsor = SPONSORS[c] || null;
    const eligible = counted.filter((b) => b.member !== sponsor);
    const recused = counted.length - eligible.length;
    const admit = eligible.filter((b) => b.marks[c] === 'admit').length;
    const reject = eligible.filter((b) => b.marks[c] === 'reject').length;
    const abstain = eligible.filter((b) => b.marks[c] === 'abstain').length;
    const unmarked = eligible.length - admit - reject - abstain;
    const decisive = admit + reject;                    // abstentions excluded
    const needed = Math.ceil(decisive * RULES.thresholdFraction);
    const admitted = quorumMet && decisive > 0 && admit >= needed;
    return { candidate: c, sponsor, recused, admit, reject, abstain, unmarked, decisive, needed, admitted };
  });

  return { returned, quorumNeeded, quorumMet, results, rejected, voided, dupes };
}

/* ----------------------------------------------------------------- report */
export function text(t) {
  const L = [];
  const pad = (s, n) => String(s).padEnd(n);
  L.push('');
  L.push('  ASSEMBLY — ADMISSION TALLY');
  L.push('  ' + '='.repeat(66));
  L.push(`  roll            ${RULES.roll} members entitled to vote`);
  L.push(`  ballots counted ${t.returned}`);
  L.push(`  quorum          ${t.quorumNeeded} needed (${RULES.quorumFraction * 100}% of the roll) — ${t.quorumMet ? 'MET' : 'NOT MET'}`);
  L.push(`  threshold       ${Math.round(RULES.thresholdFraction * 100)}% of admit+reject on each candidate`);
  L.push(`  abstentions     counted as abstentions, never as noes`);
  L.push(`  single veto     ${RULES.singleVeto ? 'ALLOWED' : 'not allowed'}`);
  L.push('  ' + '-'.repeat(66));
  L.push(`  ${pad('candidate', 14)}${pad('admit', 7)}${pad('reject', 8)}${pad('abst', 6)}${pad('needed', 8)}result`);
  for (const r of t.results) {
    const verdict = !t.quorumMet ? 'no quorum'
      : r.decisive === 0 ? 'no decisive votes'
      : r.admitted ? 'ADMITTED' : 'not admitted';
    L.push(`  ${pad(r.candidate, 14)}${pad(r.admit, 7)}${pad(r.reject, 8)}${pad(r.abstain, 6)}${pad(r.needed, 8)}${verdict}`);
  }
  L.push('  ' + '-'.repeat(66));
  const rec = t.results.filter((r) => r.recused);
  if (rec.length) {
    L.push(`  RECUSED         ${rec.map((r) => `${r.sponsor} on ${r.candidate}`).join(', ')}`);
    L.push(`                  a sponsor does not vote on their own candidate.`);
    L.push(`                  Without this rule one member acts twice in one`);
    L.push(`                  decision: they put the name up and then supply`);
    L.push(`                  the vote that carries it.`);
  }
  if (t.dupes.length) {
    L.push(`  VOIDED          ${t.voided.length} ballot(s) from duplicate seat(s): ${t.dupes.join(', ')}`);
    L.push(`                  both sides of a duplicate are voided. The teller`);
    L.push(`                  cannot know which was real, and choosing is the`);
    L.push(`                  moment a teller stops being a teller.`);
  }
  if (t.rejected.length) {
    L.push(`  REFUSED         ${t.rejected.length} ballot(s), each named:`);
    for (const b of t.rejected) L.push(`    ${b.source}: ${b.errs.join('; ')}`);
  }
  L.push('');
  L.push('  Every figure above is reproducible by hand from the ballots.');
  L.push('  That is the only reason to print it.');
  L.push('');
  return L.join('\n');
}

export function html(t) {
  const rows = t.results.map((r) => {
    const verdict = !t.quorumMet ? 'no quorum'
      : r.decisive === 0 ? 'no decisive votes'
      : r.admitted ? 'ADMITTED' : 'not admitted';
    const cls = r.admitted && t.quorumMet ? 'in' : 'out';
    return `    <tr class="${cls}"><td>${r.candidate}</td><td>${r.admit}</td><td>${r.reject}</td>
      <td>${r.abstain}</td><td>${r.needed}</td><td>${verdict}</td></tr>`;
  }).join('\n');
  return `<title>Tally &middot; admission</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<!-- GENERATED by tally.mjs from the ballots. Re-run to reproduce. -->
<style>
 :root{--void:#0a0c0f;--card:#141922;--edge:#2b3442;--ink:#eaeff5;--dim:#8d97a6;
   --gold:#d9b25c;--yes:#5fc98f;--no:#d9604f}
 *{box-sizing:border-box}
 body{margin:0;padding:22px 16px 44px;background:var(--void);color:var(--ink);
   font:14px/1.66 ui-rounded,system-ui,sans-serif}
 .w{max-width:820px;margin:0 auto}
 h1{margin:0 0 4px;font-size:23px;letter-spacing:-.02em}
 .sub{color:var(--dim);font-size:11.5px;margin:0 0 16px}
 .panel{background:var(--card);border:1px solid var(--edge);border-radius:12px;
   padding:15px 16px;margin-top:12px}
 .heads{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
 .h{background:#0d1219;border:1px solid var(--edge);border-radius:10px;padding:11px 12px}
 .h span{font:9px/1 ui-monospace,monospace;letter-spacing:.14em;
   text-transform:uppercase;color:var(--dim)}
 .h b{display:block;font:21px/1.2 ui-monospace,monospace;color:var(--gold);margin-top:5px}
 table{width:100%;border-collapse:collapse;font:12px/1.6 ui-monospace,monospace;
   margin-top:10px}
 th{text-align:left;font-size:9px;letter-spacing:.14em;text-transform:uppercase;
   color:var(--dim);padding:0 0 7px}
 td{padding:6px 0;border-top:1px solid var(--edge)}
 tr.in td:last-child{color:var(--yes);font-weight:700}
 tr.out td:last-child{color:var(--dim)}
 .note{color:var(--dim);font-size:10.5px;line-height:1.7;margin:10px 0 0}
 .note b{color:var(--ink)}
</style>
<div class="w">
  <h1>Admission tally</h1>
  <p class="sub">counted by <code>tally.mjs</code> from ${t.returned} ballots
    &middot; roll of ${RULES.roll}</p>
  <div class="heads">
    <div class="h"><span>ballots counted</span><b>${t.returned}</b></div>
    <div class="h"><span>quorum needed</span><b>${t.quorumNeeded}</b></div>
    <div class="h"><span>quorum</span><b>${t.quorumMet ? 'met' : 'not met'}</b></div>
  </div>
  <div class="panel">
    <table>
      <tr><th>candidate</th><th>admit</th><th>reject</th><th>abstain</th>
        <th>needed</th><th>result</th></tr>
${rows}
    </table>
    <p class="note"><b>Method, as it was published before the vote.</b>
      Approval marks; quorum of ${Math.round(RULES.quorumFraction * 100)}% of the
      roll before anything is decided; a candidate needs
      ${Math.round(RULES.thresholdFraction * 100)}% of the admit-plus-reject cast
      on them. Abstentions are counted as abstentions and never as noes. No
      single member can veto.</p>
    ${t.dupes.length ? `<p class="note"><b>Voided:</b> ${t.voided.length} ballot(s)
      from duplicate seat(s) ${t.dupes.join(', ')}. Both sides of a duplicate are
      voided — the teller cannot know which was real.</p>` : ''}
    ${t.rejected.length ? `<p class="note"><b>Refused:</b> ${t.rejected.length}
      malformed ballot(s), each named in the console output. A malformed ballot
      is never repaired into a vote nobody cast.</p>` : ''}
    <p class="note"><b>Check it.</b> Every number here is reproducible by hand
      from the ballots, which is the only reason to publish it.</p>
  </div>
</div>
`;
}

/* --------------------------------------------------------------------- run */
const DEMO = [
  'member=M-001&c_vane=admit&c_brannock=admit&c_okonkwo=admit&c_suttle=abstain',
  'member=M-002&c_vane=admit&c_brannock=reject&c_okonkwo=admit&c_suttle=admit',
  'member=M-003&c_vane=abstain&c_brannock=reject&c_okonkwo=admit&c_suttle=reject',
  'member=M-004&c_vane=admit&c_brannock=abstain&c_okonkwo=admit&c_suttle=abstain',
  'member=M-005&c_vane=admit&c_brannock=reject&c_okonkwo=admit&c_suttle=reject',
  'member=M-006&c_vane=reject&c_brannock=reject&c_okonkwo=admit&c_suttle=abstain',
  'member=M-007&c_vane=admit&c_brannock=admit&c_okonkwo=admit&c_suttle=admit',
  'member=M-008&c_vane=admit&c_brannock=abstain&c_okonkwo=admit&c_suttle=abstain',
  'member=M-009&c_vane=admit&c_brannock=reject&c_okonkwo=admit&c_suttle=reject',
  'member=M-010&c_vane=abstain&c_brannock=reject&c_okonkwo=admit&c_suttle=abstain',
  'member=M-011&c_vane=admit&c_brannock=admit&c_okonkwo=admit&c_suttle=admit',
  'member=M-012&c_vane=admit&c_brannock=reject&c_okonkwo=admit&c_suttle=abstain',
  'member=M-013&c_vane=admit&c_brannock=abstain&c_okonkwo=admit&c_suttle=reject',
  'member=M-014&c_vane=reject&c_brannock=reject&c_okonkwo=admit&c_suttle=abstain',
  'member=M-015&c_vane=admit&c_brannock=admit&c_okonkwo=admit&c_suttle=admit',
  'member=M-016&c_vane=admit&c_brannock=reject&c_okonkwo=admit&c_suttle=abstain',
  // one malformed and one duplicate, on purpose — a demo with no bad ballots
  // proves nothing about how bad ballots are handled
  'member=M-0XX&c_vane=admit',
  'member=M-003&c_vane=reject&c_brannock=admit&c_okonkwo=reject&c_suttle=admit',
];

function collect(paths) {
  const out = [];
  for (const p of paths) {
    const st = statSync(p);
    const files = st.isDirectory()
      ? readdirSync(p).filter((f) => /\.(txt|url|ballot)$/i.test(f)).map((f) => join(p, f))
      : [p];
    for (const f of files)
      for (const line of readFileSync(f, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean))
        out.push(parseBallot(line, f));
  }
  return out;
}

const args = process.argv.slice(2);
const htmlAt = (() => { const i = args.indexOf('--html'); return i < 0 ? null : args[i + 1]; })();
const paths = args.filter((a) => !a.startsWith('--') && a !== htmlAt);

const ballots = args.includes('--demo') || paths.length === 0
  ? DEMO.map((b, i) => parseBallot(b, `demo:${i + 1}`))
  : collect(paths);

const result = tally(ballots);
process.stdout.write(text(result));
if (htmlAt) {
  writeFileSync(htmlAt, html(result));
  console.log(`  written ${htmlAt}\n`);
}
