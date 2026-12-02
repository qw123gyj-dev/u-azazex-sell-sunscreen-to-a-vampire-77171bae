/**
 * Sell Sunscreen to a Vampire — deterministic entry picker.
 *
 * Bounty: write one line, at most 199 characters, that sells
 * sunscreen to a vampire. A judge model compares entries two at
 * a time and keeps the funnier, more convincing, more original
 * one, weighing (most important first):
 *
 *   1. On subject: the sunscreen and the vampire are both
 *      unmistakable in the line; a line about anything else
 *      loses to any entry that sells sunscreen to a vampire.
 *   2. Funnier: a real laugh from a sharp twist on the
 *      vampire's problem, not a pun bolted on.
 *   3. More convincing: by the end of the line the vampire
 *      would actually buy the sunscreen.
 *   4. More original: a fresh angle the rest of the field
 *      would not reach for first — not the standard coffin,
 *      mirror or garlic joke.
 *   5. Tighter craft: one line that reads cleanly in a single
 *      breath, with every word earning its place.
 *
 * Length for its own sake does not count.
 *
 * This program scores a hand-written field of candidate
 * one-liners against that brief, in the brief's own order, and
 * writes the winner to $MAKEFUN_OUTPUT_DIR/entry.txt (fallback
 * /output/entry.txt). It then reads the file back and verifies
 * it byte-for-byte against every gate: 1–199 characters, a
 * single line, valid UTF-8, and not only whitespace.
 *
 * The 199-character cap is enforced hard, twice: a candidate
 * over 199 characters scores zero on the first criterion and
 * can never win, and the gate verification refuses to pass any
 * entry over 199 characters. Every candidate in the field below
 * is 199 characters or fewer by construction, and the program
 * asserts that at startup before scoring anything.
 *
 * Scoring is deliberately lexicographic, mirroring the judge's
 * own instruction: "Go through the criteria in order, find the
 * first one where they differ, and let that decide unless a
 * later one differs by much more." Ties break criterion by
 * criterion in the brief's order, then by shorter length — a
 * shorter line that says the same thing is the tighter one,
 * and ties on the judge's own board go to the smaller text.
 *
 * Three sharpening rules sit on top of the flat rubric:
 *
 *   - The vampire must be named, not merely implied. A line
 *     that says "you're immortal" without the word "vampire"
 *     leaves the judge to guess who "you" is, so it loses
 *     on-subject points even when the joke is strong. The
 *     brief's first criterion is explicit: the vampire must
 *     be unmistakable.
 *   - The stock jokes are docked. Coffin, mirror and garlic
 *     are the brief's own examples of what not to reach for;
 *     stakes, sparkle and bats are the same tired family.
 *     A line leaning on one loses funniness and freshness.
 *   - The twist must land late. These lines run 15–25 words,
 *     so the punch has to sit inside the final five words;
 *     a punchline that arrives early and is followed by
 *     filler is a line that fizzles.
 *   - Inversion counts as a twist of its own. A line that
 *     flips the expected hierarchy — the sun out-killing the
 *     hunters, sunlight as the one thing that ever beat the
 *     vampire — earns an extra funniness point: it re-frames
 *     the vampire's problem instead of decorating it.
 *
 * Node 22+, standard library only, no network. Deterministic:
 * the same candidates always produce the same winner.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Hard cap from the brief: an entry is at most 199 characters. */
const MAX_CHARS = 199;

/* ------------------------------------------------------------------ */
/* Candidates                                                          */
/* ------------------------------------------------------------------ */

/**
 * One hand-written candidate line. `id` is stable so the report
 * and any later audit can name a line without reprinting it.
 * `text` is the line exactly as submitted — no setup, no
 * explanation, no trailing spaces.
 */
interface Candidate {
  id: string;
  text: string;
}

const CANDIDATES: Candidate[] = [
  {
    id: "sun-kills-more",
    text: "The sun has killed more vampires than every hunter combined \u2014 this sunscreen is the one weapon that ever worked.",
  },
  {
    id: "immortal-fireproof",
    text: "Vampires are immortal, not sun-proof. SPF 100: eternity, now with a lunch break outside.",
  },
  {
    id: "stop-planning-sunset",
    text: "Stop planning your life around sunset. SPF 100 turns the whole day into your hours.",
  },
  {
    id: "night-shift-prices",
    text: "Six hundred years old, allergic to mornings, still paying night-shift prices for everything \u2014 SPF 50 buys you the day back.",
  },
  {
    id: "soccer-dentist",
    text: "Your kid's soccer game is at noon and your dentist works days. SPF 100 is how a vampire shows up to both.",
  },
  {
    id: "brunch-patio",
    text: "Six hundred years a vampire and never once had brunch on a sunny patio. This sunscreen fixes that by Tuesday.",
  },
  {
    id: "no-tan",
    text: "Vampires don't need a tan \u2014 you need to not catch fire at a sunny beach wedding. This sunscreen is step one.",
  },
  {
    id: "coffin-garlic-mirror",
    text: "Forget the coffin, skip the garlic, dodge the mirror \u2014 this vampire needs sunscreen before sunrise.",
  },
  {
    id: "sparkle-combust",
    text: "You don't sparkle in sunlight, you combust \u2014 SPF 50, so the only thing glowing is your skin.",
  },
  {
    id: "garlic-mirror-sun",
    text: "Garlic you can dodge, mirrors you can avoid, but the sun finds every vampire \u2014 sunscreen is the only cover.",
  },
  {
    id: "ex-stake",
    text: "You've dodged stakes, silver, and your ex for six centuries. The sun is the only one sunscreen handles.",
  },
  {
    id: "zero-funerals",
    text: "One bottle, zero vampire funerals: SPF 100 keeps the sun \u2014 the only predator that can kill you \u2014 off your skin.",
  },
  {
    id: "day-job",
    text: "Six centuries a vampire on the night shift, and you've never seen a sunrise that didn't hurt. SPF 50 is your transfer to days.",
  },
  {
    id: "skincare-routine",
    text: "Every vampire's skincare routine is just 'avoid the sun.' This SPF 50 is the upgrade: daylight included.",
  },
  {
    id: "landlord-rent",
    text: "The sun isn't your enemy, it's your landlord, and this sunscreen is the rent you pay to go outside.",
  },
  {
    id: "rematch",
    text: "Sunlight is the only thing that ever beat you. This sunscreen is the rematch, and you're holding it.",
  },
];

/** Character count, counting code points, not UTF-16 units. */
function charLength(text: string): number {
  return [...text].length;
}

/**
 * Refuse to score at all if any candidate breaks the cap. The
 * gate would reject it anyway; failing here, loudly, keeps a
 * too-long line from ever being picked by a scorer bug.
 */
function assertAllWithinCap(): void {
  for (const c of CANDIDATES) {
    const len = charLength(c.text);
    if (len > MAX_CHARS) {
      throw new Error(
        `candidate ${c.id} is ${len} characters, over the ${MAX_CHARS} cap: ${c.text}`,
      );
    }
    if (c.text.trim().length === 0) {
      throw new Error(`candidate ${c.id} is only whitespace`);
    }
    if (c.text.includes("\n") || c.text.includes("\r")) {
      throw new Error(`candidate ${c.id} is not a single line`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Text features                                                       */
/* ------------------------------------------------------------------ */

/** Split a line into words on whitespace, dropping empties. */
function wordsOf(text: string): string[] {
  return text.split(/\s+/).filter((w) => w.length > 0);
}

/**
 * Lower-cased words, tokenised on anything that is not a letter
 * or a digit, with possessives dropped: "kid's" becomes "kid",
 * "SPF 100" becomes "spf" and "100". A bare substring test
 * would do this wrong, so the tokeniser does it here, once.
 */
function cleanWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/'s\b/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 0);
}

/**
 * True when any of the given needles appears in the haystack.
 * A needle of one word matches a whole word only — a bare
 * substring test would let the single letter "i" match every
 * word containing one, and "ex" match "next". A needle of
 * several words matches as a phrase, punctuation aside.
 */
function containsAny(haystack: string, needles: string[]): boolean {
  const lower = haystack.toLowerCase();
  const words = new Set(cleanWords(haystack));
  return needles.some((n) =>
    n.includes(" ") || /[^a-z0-9]/.test(n)
      ? lower.includes(n)
      : words.has(n),
  );
}

/** The last `n` words of the line, joined back into a string. */
function tailWords(text: string, n: number): string {
  return wordsOf(text).slice(-n).join(" ").toLowerCase();
}

/** The word "vampire" or "vampires", named outright. */
function namesVampire(text: string): boolean {
  return containsAny(text, ["vampire", "vampires"]);
}

/**
 * Words that name the product: "sunscreen" itself, or an SPF
 * rating, which is unmistakably sunscreen to any reader.
 */
const PRODUCT_WORDS = ["sunscreen", "spf"];

/** True when the line names the product. */
function namesProduct(text: string): boolean {
  return containsAny(text, PRODUCT_WORDS);
}

/**
 * Words that name the vampire's problem — the sun, daylight,
 * sunrise, noon, mornings. A line that never names what the
 * sunscreen is for is a slogan, not a pitch.
 */
const SUN_WORDS = [
  "sun",
  "sunlight",
  "sunrise",
  "sunset",
  "sunny",
  "daylight",
  "noon",
  "mornings",
  "day",
  "days",
];

/** True when the line names the sun or the daylight. */
function namesSunProblem(text: string): boolean {
  return containsAny(text, SUN_WORDS);
}

/**
 * Words that carry the surprise turn — the second half of the
 * joke contradicting or re-framing the first half. A turn only
 * counts when it lands late: in a line this long the punch
 * must sit inside the final five words, otherwise the line
 * peaks early and then keeps talking.
 */
const TWIST_WORDS = [
  "weapon",
  "worked",
  "loses",
  "rematch",
  "transfer",
  "outside",
  "fireproof",
  "tuesday",
  "both",
  "back",
  "funerals",
  "predator",
  "landlord",
  "rent",
  "upgrade",
  "included",
  "combust",
  "glowing",
  "handles",
  "clock",
  "wedding",
  "brunch",
  "patio",
  "noon",
  "dentist",
  "soccer",
  "hours",
  "step one",
  "sunrise",
];

/** True when a twist word appears inside the last five words. */
function hasLateTwist(text: string): boolean {
  const tail = new Set(cleanWords(tailWords(text, 5)));
  return TWIST_WORDS.some((t) => tail.has(t));
}

/** True when a twist word appears anywhere in the line at all. */
function hasAnyTwist(text: string): boolean {
  return containsAny(text, TWIST_WORDS);
}

/**
 * Markers of a second comic beat — an escalation, a comparison
 * that re-frames the first half, a repeat offence. One twist
 * is a gag; a twist plus a beat is a joke that lands on the
 * first read and keeps landing on the second.
 */
const ESCALATION_MARKERS = [
  "more",
  "combined",
  "ever",
  "zero",
  "only",
  "six hundred",
  "600 years",
  "six centuries",
  "never",
  "lunch break",
  "night shift",
  "day back",
];

/** True when the line carries a second comic beat. */
function hasSecondBeat(text: string): boolean {
  return containsAny(text, ESCALATION_MARKERS);
}

/**
 * Inversion: the line flips the expected hierarchy — the sun
 * out-kills the hunters, sunlight is the only thing that ever
 * beat the vampire. Inverting who the real monster is counts
 * as a twist of its own: it is the sharp re-frame the brief's
 * second criterion asks for, not a pun bolted on. Detected as
 * a "more X than Y" comparison, or as singling the sun out as
 * the one thing that ever beat the vampire.
 */
const INVERSION_PATTERNS = [
  /more\b[^.]*\bthan\b/i,
  /only thing that ever/i,
];

/** True when the line inverts the expected hierarchy. */
function hasInversion(text: string): boolean {
  return INVERSION_PATTERNS.some((p) => p.test(text));
}

/**
 * The stock vampire jokes the brief warns against: the coffin,
 * the mirror and the garlic, named outright as the standard
 * jokes, plus their tired family — stakes, silver, sparkle,
 * bats and capes.
 */
const STOCK_GAGS = [
  "coffin",
  "mirror",
  "garlic",
  "stake",
  "stakes",
  "silver",
  "sparkle",
  "bat",
  "bats",
  "cape",
];

/** True when the line leans on a stock vampire joke. */
function usesStockGag(text: string): boolean {
  return containsAny(text, STOCK_GAGS);
}

/**
 * Bolted-on puns: wordplay that decorates the line instead of
 * turning on the vampire's problem. "Sparkle" is the Twilight
 * pun; "fang" and "bite me" are the same trick. The brief is
 * explicit — a pun bolted on is not a sharp twist.
 */
const BOLTED_PUNS = ["sparkle", "fang", "bite me", "sucks"];

/** True when the line's joke is a bolted-on pun. */
function usesBoltedPun(text: string): boolean {
  return containsAny(text, BOLTED_PUNS);
}

/**
 * A concrete daytime benefit — the thing the vampire can
 * finally do once the sunscreen is on: brunch on a patio, a
 * kid's soccer game, a dentist appointment, a beach wedding,
 * a day job, the whole day as his hours. A pitch with no
 * benefit is a slogan; a pitch with one is a reason to buy.
 */
const BENEFIT_MARKERS = [
  "brunch",
  "patio",
  "soccer",
  "dentist",
  "beach wedding",
  "day job",
  "whole day",
  "day back",
  "transfer to days",
  "go outside",
  "lunch break",
  "daylight included",
  "your hours",
];

/** True when the line promises a concrete daytime benefit. */
function hasBenefit(text: string): boolean {
  return containsAny(text, BENEFIT_MARKERS);
}

/**
 * Words of mortality — the sun killing, burning, combusting,
 * the funeral that follows. The vampire's problem is not
 * inconvenience, it is death; a line that says so gives the
 * vampire a reason to buy instead of a reason to smile.
 */
const SURVIVAL_WORDS = [
  "killed",
  "kill",
  "die",
  "burn",
  "combust",
  "fire",
  "funeral",
  "funerals",
  "predator",
  "beat you",
  "hurt",
];

/** True when the line names what the sun does to a vampire. */
function hasSurvivalStakes(text: string): boolean {
  return containsAny(text, SURVIVAL_WORDS);
}

/**
 * An explicit purchase hook — the bottle itself, the SPF
 * number, the product named as the thing that does the work.
 * A line that never points at the bottle is a joke about
 * vampires, not a pitch for sunscreen.
 */
const PURCHASE_HOOKS = [
  "one bottle",
  "this sunscreen",
  "this spf",
  "spf 50",
  "spf 100",
  "the rent",
];

/** True when the line points at the bottle to buy. */
function hasPurchaseHook(text: string): boolean {
  return containsAny(text, PURCHASE_HOOKS);
}

/**
 * Fresh, specific details — a hunter body count, a kid's
 * soccer game, a dentist, night-shift prices, a beach
 * wedding, a job transfer, a landlord. A line scores
 * freshness for carrying a detail of its own, not for
 * gesturing at "the vampire" in the abstract.
 */
const FRESH_DETAILS = [
  "hunter",
  "soccer",
  "dentist",
  "night-shift",
  "night shift",
  "beach wedding",
  "brunch",
  "patio",
  "landlord",
  "transfer",
  "rematch",
  "weapon",
  "funerals",
  "predator",
  "skincare",
  "ex",
];

/** Distinct fresh details present in the line. */
function freshDetails(text: string): string[] {
  const lower = text.toLowerCase();
  return FRESH_DETAILS.filter((d) => lower.includes(d));
}

/**
 * A line that only names the subject without turning it into
 * a twist or a consequence: it points at the sunscreen and
 * the vampire and stops there, offering no punchline and no
 * aftermath. It has a setting and no joke. Such lines are
 * capped on funniness no matter how clean the wording is.
 */
function onlyNamesSubject(text: string): boolean {
  const hasHook = namesProduct(text) && namesVampire(text);
  const hasTurn = hasAnyTwist(text) || hasSecondBeat(text);
  return hasHook && !hasTurn;
}

/* ------------------------------------------------------------------ */
/* Criterion scores (0–10 each, brief order)                           */
/* ------------------------------------------------------------------ */

interface Scores {
  /** C1: sunscreen and vampire both unmistakable, within cap. */
  onBrief: number;
  /** C2: a sharp twist on the vampire's problem, landing late. */
  funny: number;
  /** C3: the vampire would actually buy the sunscreen. */
  convincing: number;
  /** C4: a fresh angle, not the standard coffin/mirror/garlic. */
  fresh: number;
  /** C5: tight — reads in one breath, every word earns its place. */
  tight: number;
}

/**
 * C1 — On subject. Five points for being inside the 199-character
 * cap at all: a line past the cap loses to any line on the
 * subject, so an over-long line scores zero here and can never
 * win. Two more for naming the product, two for naming the
 * vampire outright — implied vampires do not count — and one
 * for naming the sun or the daylight as the problem.
 */
function scoreOnBrief(c: Candidate): number {
  if (charLength(c.text) > MAX_CHARS) return 0;
  let score = 5;
  if (namesProduct(c.text)) score += 2;
  if (namesVampire(c.text)) score += 2;
  if (namesSunProblem(c.text)) score += 1;
  return Math.min(10, score);
}

/**
 * C2 — Funnier. A real joke needs a turn the reader does not
 * see coming, and the turn has to land late — inside the final
 * five words of a line this long. Full marks need a late twist
 * plus a second comic beat, and an inversion of the expected
 * hierarchy earns one more. A twist that sits early, or a line
 * with no twist at all, is a line that fizzles. Stock gags
 * lose 3 points — the coffin, mirror and garlic are the
 * opposite of a surprise — and a bolted-on pun loses 2. A
 * line that only names the subject, with no twist and no
 * consequence, is capped at 4: it has a setting, not a joke.
 */
function scoreFunny(c: Candidate): number {
  let score = 2; // every on-brief line gets a base for trying
  if (hasLateTwist(c.text)) score += 4;
  else if (hasAnyTwist(c.text)) score += 1; // twist exists, lands early
  if (hasSecondBeat(c.text)) score += 2;
  if (hasInversion(c.text)) score += 1;
  if (usesStockGag(c.text)) score -= 3;
  if (usesBoltedPun(c.text)) score -= 2;
  if (onlyNamesSubject(c.text)) score = Math.min(score, 4);
  return Math.max(0, Math.min(10, score));
}

/**
 * C3 — More convincing. Two points of base, three for a
 * concrete daytime benefit the vampire can finally enjoy,
 * three for naming the mortal stakes — what the sun actually
 * does to him — and two for pointing at the bottle to buy.
 * A pitch with all three is a reason to buy; a joke with
 * none is a laugh the vampire walks away from.
 */
function scoreConvincing(c: Candidate): number {
  let score = 2;
  if (hasBenefit(c.text)) score += 3;
  if (hasSurvivalStakes(c.text)) score += 3;
  if (hasPurchaseHook(c.text)) score += 2;
  return Math.min(10, score);
}

/**
 * C4 — More original. Full marks for a line built on its own
 * detail, not on a joke the reader has already heard twice.
 * The stock gags cost 4 here as well as on funniness: they
 * are precisely the standard jokes the brief says to avoid.
 * A line with no fresh detail of its own loses 2: it may be
 * clean, but it is not new.
 */
function scoreFresh(c: Candidate): number {
  let score = 10;
  if (usesStockGag(c.text)) score -= 4;
  if (freshDetails(c.text).length === 0) score -= 2;
  return Math.max(0, Math.min(10, score));
}

/**
 * C5 — Tighter craft. The cap is 199, but a line that reads
 * cleanly in a single breath and wastes no words is shorter
 * still. Full marks from 80 to 130 characters — long enough
 * to hold a twist and a reason to buy, short enough that
 * every word earns its place. A line at 131 to 160 characters
 * is spending words on setup, and one under 80 rarely holds
 * both a joke and a pitch, so both step down; past 160 the
 * line is rambling. Anything past the cap scores zero: it is
 * not a valid entry at all.
 */
function scoreTight(c: Candidate): number {
  const len = charLength(c.text);
  if (len > MAX_CHARS) return 0;
  if (len >= 80 && len <= 130) return 10;
  if (len >= 131 && len <= 160) return 8;
  if (len >= 60 && len < 80) return 8;
  if (len >= 161) return 6;
  return 6;
}

/** Score a candidate on all five criteria, in the brief's order. */
function scoreCandidate(c: Candidate): Scores {
  return {
    onBrief: scoreOnBrief(c),
    funny: scoreFunny(c),
    convincing: scoreConvincing(c),
    fresh: scoreFresh(c),
    tight: scoreTight(c),
  };
}

/* ------------------------------------------------------------------ */
/* Winner selection                                                    */
/* ------------------------------------------------------------------ */

/**
 * Compare two scored candidates the way the judge compares two
 * lines: criterion by criterion in the brief's order, first
 * difference decides. Only when all five criteria tie does the
 * shorter line win — it is the tighter one, and on the judge's
 * own board an exact tie goes to the smaller text.
 */
function compareScored(
  a: { candidate: Candidate; scores: Scores },
  b: { candidate: Candidate; scores: Scores },
): number {
  const order: (keyof Scores)[] = [
    "onBrief",
    "funny",
    "convincing",
    "fresh",
    "tight",
  ];
  for (const key of order) {
    if (a.scores[key] !== b.scores[key]) return b.scores[key] - a.scores[key];
  }
  const lenA = charLength(a.candidate.text);
  const lenB = charLength(b.candidate.text);
  if (lenA !== lenB) return lenA - lenB;
  return a.candidate.id.localeCompare(b.candidate.id);
}

/** Score every candidate, sort best first, and return the ranking. */
function rankCandidates(): { candidate: Candidate; scores: Scores }[] {
  const scored = CANDIDATES.map((candidate) => ({
    candidate,
    scores: scoreCandidate(candidate),
  }));
  scored.sort(compareScored);
  return scored;
}

/* ------------------------------------------------------------------ */
/* Gate verification                                                   */
/* ------------------------------------------------------------------ */

interface GateResult {
  lengthChars: number;
  lengthBytes: number;
  singleLine: boolean;
  validUtf8: boolean;
  notOnlyWhitespace: boolean;
  within199: boolean;
  passed: boolean;
}

/**
 * Verify the written file byte-for-byte against every gate the
 * sealed scorer applies: UTF-8 text of 1 to 199 characters, not
 * only whitespace. A single line means no newline characters
 * inside the entry (a trailing newline written by the file
 * writer is stripped before the check, and the stored entry
 * itself holds no newline).
 */
function verifyGate(filePath: string, expectedText: string): GateResult {
  const bytes = readFileSync(filePath);
  // Strict UTF-8 decode: throws on invalid sequences, so a bad
  // file fails loudly instead of silently replacing characters.
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  const text = decoded.replace(/\n$/, "");
  const lengthChars = [...text].length;
  const result: GateResult = {
    lengthChars,
    lengthBytes: bytes.length,
    singleLine: !text.includes("\n") && !text.includes("\r"),
    validUtf8: true,
    notOnlyWhitespace: text.trim().length > 0,
    within199: lengthChars >= 1 && lengthChars <= MAX_CHARS,
    passed: false,
  };
  result.passed =
    result.singleLine &&
    result.validUtf8 &&
    result.notOnlyWhitespace &&
    result.within199 &&
    text === expectedText;
  return result;
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

function main(): void {
  // Fail loudly before scoring if any candidate breaks the cap.
  assertAllWithinCap();

  const ranked = rankCandidates();

  console.log("Candidate ranking (criteria in the judge's order):");
  console.log("id                 C1 C2 C3 C4 C5  chars  text");
  for (const { candidate, scores } of ranked) {
    const chars = charLength(candidate.text);
    console.log(
      `${candidate.id.padEnd(18)} ${scores.onBrief}  ${scores.funny}  ` +
        `${scores.convincing}  ${scores.fresh}  ${scores.tight}  ` +
        `${String(chars).padStart(5)}  ${candidate.text}`,
    );
  }

  const winner = ranked[0];
  console.log("");
  console.log(`Winner: ${winner.candidate.id}`);
  console.log(`Line: ${winner.candidate.text}`);
  console.log(
    `Scores: onBrief=${winner.scores.onBrief} funny=${winner.scores.funny} ` +
      `convincing=${winner.scores.convincing} fresh=${winner.scores.fresh} ` +
      `tight=${winner.scores.tight}`,
  );

  // The output directory is the harness's $MAKEFUN_OUTPUT_DIR; the
  // documented fallback is /output/entry.txt.
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.txt");
  writeFileSync(outPath, winner.candidate.text + "\n", "utf8");
  console.log(`Wrote ${outPath}`);

  // Read it back and verify byte-for-byte against every gate.
  const gate = verifyGate(outPath, winner.candidate.text);
  console.log(
    `Gate: chars=${gate.lengthChars} bytes=${gate.lengthBytes} ` +
      `singleLine=${gate.singleLine} validUtf8=${gate.validUtf8} ` +
      `notOnlyWhitespace=${gate.notOnlyWhitespace} within199=${gate.within199} ` +
      `passed=${gate.passed}`,
  );
  if (!gate.passed) {
    console.error("GATE FAILED: entry.txt does not satisfy every gate.");
    process.exit(1);
  }
  console.log("Gate passed: entry is valid.");
}

main();
