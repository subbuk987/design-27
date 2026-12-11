# Contributing

Run the contract tests before you open a pull request:

```bash
node evals/run-eval.mjs
```

Keep the checker at zero runtime dependencies, zero downloads and zero outbound network. An eval enforces this.

## Release steps (maintainers)

1. Run `node evals/run-eval.mjs`. Make sure that all checks pass.
2. Make sure that the version is the same in `SKILL.md`, `scripts/lib/version.mjs`, `package.json`, `.claude-plugin/plugin.json` and `.codex-plugin/plugin.json`.
3. Tag the release: `git tag v5.0.0`.
4. Push the tag: `git push origin v5.0.0`.
