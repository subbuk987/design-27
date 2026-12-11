/** Design 27 — the 3-line receipt every command ends with (plus a fetched line when the network was used). */
export function formatReceipt({ made = [], checks = [], next = "", fetched = [] }) {
  const lines = [
    `made:   ${made.length ? made.join(", ") : "nothing"}`,
    `checks: ${checks.length ? checks.join(", ") : "none"}`,
    `next:   ${next || "/design27 check"}`,
  ];
  if (fetched.length) lines.push(`fetched: ${fetched.join(", ")}`);
  return lines.join("\n");
}
