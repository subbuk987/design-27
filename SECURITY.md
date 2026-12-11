# Security

Design 27 reads web pages that can be hostile. This file says what the checker protects, how it does it, and what risk stays.

## Threat model

The checker treats every page, brief and hook input as untrusted. A hostile page can try to:

- send data out over the network,
- read files outside its own folder (for example `~/.ssh` or `.env`),
- write through a symlink,
- tamper with the audit that grades it,
- pose as instructions to the agent in the hook output.

```mermaid
flowchart LR
  P[Untrusted page] --> S[Loopback server<br/>127.0.0.1, page folder only]
  S --> C[Chrome<br/>sandbox on, offline profile]
  C -->|http and https| F[Fetch interception: refused]
  C -->|ws and wss| B[setBlockedURLs: refused]
  C -->|DNS for any other host| D[host-resolver-rules: NOTFOUND]
  C -->|UDP via WebRTC| W[WebRTC policy + RTC constructors deleted]
  C --> A[Audit script<br/>isolated world]
  A --> R[Receipt<br/>tagged as untrusted data]
```

## Two parts, two promises

- **The checker process (Node).** It has zero runtime dependencies, makes zero downloads and opens zero outbound connections. An eval scans `scripts/` and fails on any network module or remote URL.
- **The page under check (JavaScript in Chrome).** Page JavaScript does run. It runs inside a sandboxed Chrome with a fresh, offline profile. Each egress channel below is blocked one by one. "No network" is a claim about the checker, not a claim that page JavaScript cannot try.

## Blocked egress channels

| Channel | How it is blocked |
|---|---|
| `http://` and `https://` to any host but the jail | CDP `Fetch` interception refuses the request |
| `ws://` and `wss://` | CDP `Network.setBlockedURLs` |
| DNS for any host name | `--host-resolver-rules` maps every host except `127.0.0.1` to "not found" |
| UDP through WebRTC | A WebRTC IP-handling policy that allows no non-proxied UDP, and the RTC constructors are deleted before page scripts run |
| `file://` | Pages load over the loopback server. Chrome gets no `--allow-file-access-from-files` |

The server also sends a CSP: `connect-src 'self'; frame-src 'self'; worker-src 'self'`.

## What else the checker does

- **Folder jail.** The server binds to `127.0.0.1` on a random port. It serves only the folder of the page under check. It resolves the real path of each request and refuses paths outside that folder, `..` in any encoding, and symlinks that point out.
- **No dotfiles.** The server never serves `.env`, `.ssh`, `.git` or any other dotfile.
- **Isolated-world audit.** The render audit runs in a Chrome isolated world. Page scripts cannot see or patch the audit's globals, so a page cannot fake its own grade.
- **Safe writes.** The checker writes through a temp file and a rename, so a write does not follow a symlink.
- **No writes to agent settings.** `hook --print` prints a snippet. You paste it yourself.
- **Hook output is tagged.** Page text in hook output is marked as untrusted data, so it cannot pose as agent instructions.
- **`--prompt-file`.** User text goes in a file, not through a shell string.

## Residual risk

Page JavaScript runs inside a sandboxed, offline Chrome. A Chrome bug that escapes the sandbox is out of scope for the checker. Keep Chrome up to date. Check pages you do not trust in a container or a throwaway VM.

## `--unsafe-no-sandbox`

This flag (or `D27_UNSAFE_NO_SANDBOX=1`) starts Chrome with `--no-sandbox`. Some containers need it because they cannot run the Chrome sandbox. Without the sandbox, a Chrome bug in a hostile page can reach your machine. Use the flag only in a throwaway container. Never use it on your own machine.

## Install a pinned release

Pin the tag, so that the code you run is the code you read:

```bash
npx skills add Subbuk987/design-27#v5.0.0 -g
```

## Report a bug

Do not open a public issue for a security bug. Use GitHub private vulnerability reporting: open the repository, go to **Security**, then **Report a vulnerability**. Include the steps, the page or file that shows the bug, and the version (`node scripts/d27-cli.mjs --help` prints it).
