/**
 * Design 27 web copy checks: AI filler vocabulary, negative parallelism, throat-clearing openers and
 * self-answered questions in page text. Hype words and generic control labels live in d27-check.mjs.
 */

function preserveLines(block) {
  return block.replace(/[^\r\n]/g, " ");
}

// Only visible page copy counts: head, style, script, code and comments are blanked (line numbers kept).
function maskHtmlNonProse(html) {
  return html
    .replace(/<(head|style|script|code|pre)\b[\s\S]*?<\/\1>/gi, preserveLines)
    .replace(/<!--[\s\S]*?-->/g, preserveLines);
}

// Literal technical senses of watch-listed words (masked before matching).
const LITERAL_SENSE_RE = /\bleverag\w*(?:\s+[a-z-]+){0,4}?\s+(?:bars?|ratios?|points?)\b|\b(?:financial|operating)\s+leverage\b|\b(?:leading|trailing|double|single)\s+underscores?\b|\bunderscores?\s+(?:characters?|prefix\w*|suffix\w*)\b|\blandscape\s+(?:mode|orientation|photos?|format)\b/gi;
const QUOTED_RE = /“[^”\n]{0,400}”|"[^"\n]{0,400}"/g;
const PHRASE_WARN_RE = /\b(?:plays? an? (?:vital|crucial|pivotal|key) role|stands as an?|navigat\w* the complexit\w*|holistic|empower\w*|seamless\w*)\b/gi;
const SELF_ANSWER_RE = /\b(?:The (?:result|answer|catch|truth|problem|twist)|So what|Why does (?:this|it) matter)\?\s+[A-Z]/;
const STRICT_SLOP_RE = /\b(delve|delves|delving|tapestry|testament|pivotal|realm|vibrant|intricate|intricacies|multifaceted|overarching|garner|showcase|showcasing|leverage|embark|spearhead|meticulous|meticulously|unveil|bolster)\b/gi;
const NEG_PARALLEL_RE = /\b(?:it(?:'s| is)\s+not\s+just\b[^.!?\n]{1,120}[—–-]+\s*it(?:'s| is)\b|\bnot\s+(?:just|merely|simply|only)\b[^.!?\n]{1,120},\s*but(?:\s+also)?\b|\b(?:isn't|is not|wasn't|aren't|are not)\s+(?:about|just|only|merely|simply)\b[^.!?\n]{1,100}[.!?—–]\s*(?:it|this|that|they)(?:'s|'re|\s+is|\s+are|\s+was)\b|\b(?:is|are)\s+an?\s+[\w-]+,\s+not\s+an?\s+[\w-]+)/i;
const THROAT_OPENER_RE = /^(?:Moreover,|Furthermore,|Additionally,|Crucially,|Interestingly,|In conclusion,|Ultimately,|At its core,|Simply put,|In the end,|It is worth noting\b|In today's rapidly evolving\b|It(?:'s| is) important to remember\b|When it comes to\b|Here's the thing\b|The truth is\b|Let's (?:dive in|explore|take a closer look)\b)/i;
const BLOCK_START_RE = /<(?:p|h[1-6]|li|blockquote|figcaption|td|th|dd|dt|button|a|label|section|article|div)\b/i;

/** Audit the visible copy of one HTML page. Findings go through recordFinding (waivers apply). */
export function auditCopy({ content, rel, directives, recordFinding }) {
  const proseLines = maskHtmlNonProse(content).split(/\r?\n/);
  const uniq = (hits) => [...new Set(hits.map((w) => w.toLowerCase()))];
  const blocks = [];
  let cur = null;

  proseLines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const text = rawLine.replace(/<[^<>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (BLOCK_START_RE.test(rawLine) || !text) {
      if (cur) blocks.push(cur);
      cur = null;
    }
    if (!text) return;
    if (cur) cur.text += " " + text;
    else cur = { startLine: lineNum, text };

    const unquotedSrc = text.replace(LITERAL_SENSE_RE, (m) => " ".repeat(m.length));
    const unquoted = unquotedSrc.replace(QUOTED_RE, (m) => " ".repeat(m.length));
    const strict = unquoted.match(STRICT_SLOP_RE);
    if (strict) {
      recordFinding({
        file: rel, line: lineNum, tier: "HARD", rule: "no-ai-slop-vocabulary",
        message: `AI filler vocabulary in page copy (${uniq(strict).join(", ")}).`,
        fix: "Replace the filler word with a concrete verb, number or product noun.",
      }, directives);
    }
    // Quoted speech may legitimately contain the words: warn, never fail.
    const quoted = (unquotedSrc.match(QUOTED_RE) || []).join(" ").match(STRICT_SLOP_RE);
    if (quoted) {
      recordFinding({
        file: rel, line: lineNum, tier: "SOFT", rule: "no-ai-slop-vocabulary",
        message: `AI filler vocabulary inside quoted text (${uniq(quoted).join(", ")}).`,
        fix: "Keep only if the quote is verbatim; otherwise rewrite.",
      }, directives);
    }
    const phrases = unquoted.match(PHRASE_WARN_RE);
    if (phrases) {
      recordFinding({
        file: rel, line: lineNum, tier: "SOFT", rule: "no-ai-slop-vocabulary",
        message: `Generic AI phrasing (${uniq(phrases).join(", ")}).`,
        fix: "Name the concrete mechanism, number or object instead.",
      }, directives);
    }
  });
  if (cur) blocks.push(cur);

  for (const b of blocks) {
    if (SELF_ANSWER_RE.test(b.text)) {
      recordFinding({
        file: rel, line: b.startLine, tier: "SOFT", rule: "no-self-answered-question",
        message: "Self-answered rhetorical question (`The result? ...`).",
        fix: "State the result directly as a declarative sentence.",
      }, directives);
    }
    if (NEG_PARALLEL_RE.test(b.text)) {
      recordFinding({
        file: rel, line: b.startLine, tier: "SOFT", rule: "no-negative-parallelism-tic",
        message: "Negative parallelism copy tic (`not just X — it's Y` / `isn't about X. It's about Y`).",
        fix: "Rewrite as a direct affirmative statement.",
      }, directives);
    }
    if (THROAT_OPENER_RE.test(b.text)) {
      recordFinding({
        file: rel, line: b.startLine, tier: "SOFT", rule: "no-throat-clearing-opener",
        message: "Copy opens with throat-clearing filler (`Moreover,`, `Ultimately,`, `In today's rapidly evolving`).",
        fix: "Delete the opener and start with the subject.",
      }, directives);
    }
  }
}
