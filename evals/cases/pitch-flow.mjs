import fs from "node:fs";
import path from "node:path";

// Pitch flow: a page with visible placeholder text fails, a filled page passes, and the docs teach the rubric and type rules.
export default async function ({ assert, checkJson, ruleSet, fx, root }) {
  const fail = await checkJson([fx("pitch-flow/fail-placeholder.html")]);
  const pass = await checkJson([fx("pitch-flow/pass-filled.html")]);
  assert("Pitch flow: a visible placeholder fails (no-visible-placeholder), a filled page passes",
    fail.code === 2 && ruleSet(fail.json).has("no-visible-placeholder") && pass.code === 0 && !ruleSet(pass.json).has("no-visible-placeholder"),
    `fail exit ${fail.code} [${[...ruleSet(fail.json)]}] | pass exit ${pass.code} [${[...ruleSet(pass.json)]}]`);

  const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
  const skill = read("SKILL.md"), page = read("commands/page.md"), pages = read("references/pages.md"), type = read("commands/type.md");
  const docs = {
    skillRule: /no-visible-placeholder/.test(skill) && !/label missing material as a slot/.test(skill),
    rubric: ["World", "Object", "Typical", "Plain"].every((k) => page.includes(`**${k}:**`)) && /1-5/.test(page) && /rubric:/.test(page),
    noPlaceholderRecipe: !/captioned "Placeholder/.test(pages),
    typeRules: /over 6 words/.test(type) && /0\.5em/.test(type),
  };
  assert("Pitch flow: docs carry the rubric, the no-placeholder rule and the H1 type rules",
    Object.values(docs).every(Boolean), JSON.stringify(docs));
}
