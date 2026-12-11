// All values below are sample data for the demo panel.
const circuits = [
  { name: "web-app", trend: [2,1,3,2,1,2,1,1,2,3,1,2], last: "6 days ago" },
  { name: "api-gateway", trend: [1,2,1,1,2,1,2,2,1,1,2,1], last: "3 days ago" },
  { name: "auth", trend: [0,1,0,0,1,0,0,1,0,0,0,1], last: "19 days ago" },
  {
    name: "checkout", trend: [1,1,2,1,1,2,1,3,9,22,31,40], tripped: true,
    issue: {
      title: "TypeError: Cannot read properties of undefined (reading 'currency')",
      events: "214 in the last hour", first: "14:07, release 2.14.0", host: "app-02",
      users: "61 sessions", release: "2.14.0",
      trace: [
        ["mine", "", "at formatTotals (src/cart/totals.ts:88:34)"],
        ["hit", "88", "const symbol = cart.region.currency.symbol;"],
        ["mine", "", "at buildOrder (src/cart/order.ts:23:17)"],
        ["mine", "", "at async POST /api/checkout (src/routes/checkout.ts:41:5)"],
        ["lib", "", "at processTicksAndRejections (node:internal/process/task_queues:95:5)"],
      ],
    },
  },
  { name: "worker-queue", trend: [2,2,3,2,4,3,5,6,6,7,8,9], last: "yesterday", warm: true },
  { name: "billing-cron", trend: [0,0,0,1,0,0,0,0,0,1,0,0], last: "12 days ago" },
  { name: "search", trend: [1,0,1,2,1,1,0,1,1,1,2,1], last: "8 days ago" },
  { name: "mailer", trend: [0,1,0,0,0,1,0,0,1,0,0,0], last: "4 days ago" },
];

const rail = document.getElementById("rail");
const detail = document.getElementById("detail");
const log = document.getElementById("log");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let selected = 3;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const label = (c) => (c.tripped ? "Tripped" : c.warm ? "Warming" : "On");

function renderRail() {
  rail.innerHTML = circuits.map((c, i) => {
    const max = Math.max(...c.trend, 1);
    const bars = c.trend.map((v, j) => `<b class="${j > 7 ? "hot" : ""}" style="height:${Math.max(4, (v / max) * 100)}%"></b>`).join("");
    return `<button class="br" type="button" data-i="${i}" data-state="${c.tripped ? "tripped" : "on"}"
      aria-current="${i === selected}" aria-controls="detail" aria-label="Circuit ${i + 1}, ${c.name}, ${label(c)}">
      <span class="mod">
        <span class="no"><span>${String(i + 1).padStart(2, "0")}</span><span>C${i + 1}</span></span>
        <span class="name">${esc(c.name)}</span>
        <span class="slot"><span class="handle"></span></span>
        <span class="trend" aria-hidden="true">${bars}</span>
        <span class="state"><i></i>${label(c)}</span>
      </span>
    </button>`;
  }).join("");
}

function renderDetail() {
  const c = circuits[selected];
  if (c.tripped) {
    const t = c.issue;
    detail.innerHTML = `
      <div class="c-meta">
        <span class="c-tag trip"><i></i>Circuit ${selected + 1} tripped, ${esc(c.name)}</span>
        <h2 class="c-title" id="d-title">${esc(t.title)}</h2>
        <dl class="fields">
          <dt>Events</dt><dd>${t.events}</dd>
          <dt>First seen</dt><dd>${t.first}</dd>
          <dt>Host</dt><dd>${t.host}</dd>
          <dt>Affected</dt><dd>${t.users}</dd>
        </dl>
        <div class="c-actions">
          <label class="vh" for="assign">Assign to</label>
          <select id="assign"><option>Unassigned</option><option>Me</option><option>Teammate (sample)</option></select>
          <button class="btn-reset" type="button" id="reset">Resolve and reset</button>
        </div>
      </div>
      <div class="c-trace">
        <h3>Stack trace, failing frame first</h3>
        <pre class="trace">${t.trace.map(([k, n, s]) => `<span class="fr ${k}"><span class="ln">${n}</span>${esc(s)}</span>`).join("")}</pre>
      </div>`;
    document.getElementById("reset").addEventListener("click", reset);
  } else {
    detail.innerHTML = `
      <div class="c-meta">
        <span class="c-tag"><i></i>Circuit ${selected + 1}, ${esc(c.name)}</span>
        <h2 class="c-title ok" id="d-title">${c.warm ? "Warming, not tripped" : "No open issues"}</h2>
        <dl class="fields">
          <dt>Last trip</dt><dd>${c.last}</dd>
          <dt>Trend</dt><dd>${c.warm ? "rising for 6 hours" : "steady"}</dd>
        </dl>
      </div>
      <div class="c-trace">
        <p class="ok-copy">${c.warm
          ? "Events on this circuit are climbing but have not crossed its threshold. Nobody gets an alert until it trips."
          : "This circuit is quiet. Errors here still arrive and are grouped. The breaker trips only when a new issue appears or an old one comes back."}</p>
        ${circuits.some((x) => x.tripped) ? "" : `<p style="margin-top:1rem"><button class="btn-ghost" type="button" id="again">Trip checkout again</button></p>`}
      </div>`;
    document.getElementById("again")?.addEventListener("click", trip);
  }
}

function select(i) {
  selected = i;
  rail.querySelectorAll(".br").forEach((b, j) => b.setAttribute("aria-current", j === i));
  renderDetail();
}

function stamp() {
  return new Date().toTimeString().slice(0, 5);
}

function addLog(html) {
  const li = document.createElement("li");
  li.innerHTML = `<time>${stamp()}</time><span>${html}</span>`;
  log.prepend(li);
}

function setState(i, tripped) {
  circuits[i].tripped = tripped;
  const b = rail.querySelector(`[data-i="${i}"]`);
  b.dataset.state = tripped ? "tripped" : "on";
  b.setAttribute("aria-label", `Circuit ${i + 1}, ${circuits[i].name}, ${label(circuits[i])}`);
  b.querySelector(".state").innerHTML = `<i></i>${label(circuits[i])}`;
}

function reset() {
  const who = document.getElementById("assign").value;
  setState(3, false);
  circuits[3].last = "just now";
  addLog(`checkout reset by ${who === "Unassigned" ? "you" : who.toLowerCase()}, fix expected in 2.14.1`);
  renderDetail();
}

function trip() {
  setState(3, true);
  addLog(`<span class="r">checkout tripped</span>, new issue in release 2.14.0 on app-02`);
  select(3);
}

rail.addEventListener("click", (e) => {
  const b = e.target.closest(".br");
  if (b) select(Number(b.dataset.i));
});

renderRail();
renderDetail();
// Static earlier entries for the sample log.
log.innerHTML = `<li><time>yday</time><span>worker-queue reset by teammate, retry limit raised</span></li>
<li><time>3d</time><span>api-gateway reset by you, timeout fixed in 2.13.2</span></li>`;
addLog(`<span class="r">checkout tripped</span>, new issue in release 2.14.0 on app-02`);

// One authored moment: the panel loads on, then checkout trips. Without JS motion it is simply tripped.
if (!reduce) {
  setState(3, false);
  setTimeout(() => setState(3, true), 700);
}

document.getElementById("copy").addEventListener("click", async () => {
  const l = document.getElementById("copy-l");
  try {
    await navigator.clipboard.writeText(document.getElementById("inst").innerText);
    l.textContent = "Copied";
  } catch {
    l.textContent = "Select and copy the text above";
  }
  setTimeout(() => (l.textContent = "Copy the commands"), 2200);
});
