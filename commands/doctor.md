---
verb: doctor
family: system
summary: Check setup and drift: Node, Chrome render, token files and stale exports.
aliases: [setup, health, diagnose, is it installed, chrome, drift, environment, broken setup]
writes: []
network: none
---

# /design27 doctor

Check that Design 27 can run here, and that the generated files still agree with the tokens. Doctor reads only. It changes nothing.

Analogy: doctor is a car's dashboard check before a trip. It tells you which lights are on. You decide what to fix.

## Run

1. Run `npx design27 doctor`. Read the JSON:
   - `node.ok`: Node 18 or later.
   - `chromeCdp.available`: the render checks can run. If false, `check` reports render rules as `PASS-UNVERIFIED`. Tell the user to install Chrome or set `D27_CHROME` to its path.
2. Check the tokens: open each `.design27/tokens/*.tokens.json`. Each file must be valid JSON with `$value` leaves. Report a broken file by name.
3. Check for drift: for each file in `.design27/export/`, run `npx design27 export <format>` without `--yes`.
   - `(unchanged)`: the export matches the tokens.
   - Refused with the `--yes` hint: the export is stale or has hand edits. Show the user. Do not add `--yes` without a yes from the user.
4. Check `.design27/brief.json` exists. If not, the next step is `/design27 brief`.
5. Fix only the mechanical parts: re-export after a yes, re-run a generator that left a broken file. Report the rest.

## Report

End with the 3-line receipt: `made: nothing`, the checks you ran, and the next command.
