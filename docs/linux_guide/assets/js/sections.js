/* ==========================================================================
   sections.js — renders fundamentals, integration, bug catalog,
   requirements, mapping, and roadmap from the data files (no network,
   no dependencies)
   ========================================================================== */

(function () {
  "use strict";
  const S = window.SOCG;
  const $ = (sel, root) => (root || document).querySelector(sel);

  /* ---------- bugs ---------- */

  function catLabel(cat) {
    const c = S.bugCategories.find(x => x.key === cat);
    return c ? c.label : cat;
  }

  function renderBugCards() {
    const grid = $("#bug-grid");
    grid.innerHTML = S.bugs.map(b => `
      <details class="bug-card" data-cat="${b.cat}" data-sev="${b.sev}" data-new="${b.isNew ? 1 : 0}" data-bug="${b.id}" id="bug-${b.id}">
        <summary>
          <span class="bug-id">${b.id}</span><span class="sev sev-${b.sev}">${b.sev}</span>${b.isNew ? `<span class="sev sev-new">new</span>` : ""}
          <span class="bug-title">${b.title}</span>
          <span class="bug-loc">${b.loc}</span>
        </summary>
        <div class="bug-body">
          <div class="bug-field"><h5>What is broken</h5><p>${b.what}</p></div>
          <div class="bug-field"><h5>Why it matters</h5><p>${b.why}</p></div>
          ${b.proof ? `<div class="bug-field"><h5>${b.ev === "sim" ? "What the simulation showed" : "Notes"}</h5><p>${b.proof}</p></div>` : ""}
          <div class="bug-field fix"><h5>Fix</h5><p>${b.fix}</p></div>
          <div class="bug-actions">
            <button class="btn btn-sm btn-primary" data-locate="${b.id}">Show on diagram</button>
            <span class="bug-phase"><b>${b.phase}</b> · lane ${b.owner} · ${b.ev === "sim" ? "reproduced" : "by reading"}</span>
          </div>
        </div>
      </details>`).join("");
  }

  function inFilter(key, cat, sev, isNew) {
    return key === "all" || key === cat || key === sev || (key === "new" && isNew);
  }

  function renderBugFilters() {
    const wrap = $("#bug-filters");
    wrap.innerHTML = S.bugCategories.map(c => {
      const n = S.bugs.filter(b => inFilter(c.key, b.cat, b.sev, b.isNew)).length;
      return `<button class="chip${c.key === "all" ? " is-active" : ""}" data-bug-filter="${c.key}" title="${c.desc}">
        ${c.label} <span class="n">${n}</span></button>`;
    }).join("");
  }

  function bindBugFilters() {
    const wrap = $("#bug-filters");
    wrap.addEventListener("click", e => {
      const btn = e.target.closest("[data-bug-filter]");
      if (!btn) return;
      const key = btn.dataset.bugFilter;
      wrap.querySelectorAll(".chip").forEach(c => c.classList.toggle("is-active", c === btn));
      document.querySelectorAll("#bug-grid .bug-card").forEach(card => {
        card.style.display = inFilter(key, card.dataset.cat, card.dataset.sev, card.dataset.new === "1") ? "" : "none";
      });
    });
  }

  /* ---------- requirements ---------- */

  function renderRequirements() {
    const grid = $("#req-grid");
    grid.innerHTML = S.requirements.map((r, i) => `
      <article class="req-card">
        <div class="req-top">
          <span class="req-num">${String(i + 1).padStart(2, "0")}</span>
          <span class="req-kicker">${r.kicker}</span>
        </div>
        <h3>${r.title}</h3>
        <p class="req-why">${r.why}</p>
        <p class="req-symptom"><strong>Without it</strong>${r.symptom}</p>
      </article>`).join("");
  }

  /* ---------- mapping ---------- */

  function renderMapping() {
    const tbody = $("#map-tbody");
    tbody.innerHTML = S.mapRows.map(r => `
      <tr>
        <td><strong>${r.area}</strong></td>
        <td>${r.req}</td>
        <td>${r.now}</td>
        <td><span class="badge ${r.status}">${r.status}</span></td>
        <td>${r.path}</td>
      </tr>`).join("");

    const mem = $("#mem-tbody");
    mem.innerHTML = S.memMap.map(m => `
      <tr>
        <td><strong>${m.name}</strong></td>
        <td><code>${m.base}</code></td>
        <td><code>${m.size}</code></td>
        <td>${m.note}</td>
      </tr>`).join("");

    const ps = $("#psram-list");
    ps.innerHTML = S.psram.map(p => `
      <div class="psram-row ${p.cls}">
        <span class="addr">${p.offset}</span>
        <span>${p.name}</span>
        <span class="size">${p.size}</span>
      </div>`).join("");
  }

  /* ---------- roadmap ---------- */

  function renderPhases() {
    const el = $("#timeline");
    el.innerHTML = S.phases.map(p => {
      const files = p.files.map(f => `<li><code>${f}</code></li>`).join("");
      const tag = p.parallel ? "TRACK" : p.id;
      return `
      <article class="phase${p.parallel ? " is-parallel" : ""}" id="phase-${p.id}">
        <details${p.id === "P0" ? " open" : ""}>
          <summary>
            <span class="phase-tag">${tag}</span>
            <span class="phase-name">${p.name}</span>
          </summary>
          <div class="phase-body">
            <div class="phase-field"><h5>What it does</h5><p>${p.what}</p></div>
            <div class="phase-field"><h5>Why in this order</h5><p>${p.why}</p></div>
            <div class="phase-field"><h5>Files touched</h5><ul>${files}</ul></div>
            <div class="phase-field exit"><h5>Exit criteria</h5><p>${p.exit}</p></div>
          </div>
        </details>
      </article>`;
    }).join("");
  }

  /* ---------- two-person plan ---------- */

  function renderPlan() {
    const P = S.plan, el = $("#plan-root"), total = 8640, used = 5350;
    const table = (head, rows) => `<div class="table-wrap"><table class="plan-table"><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td data-l="${head[i]}">${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    el.innerHTML = `
      <div class="sub-head"><h3>Two people, side by side</h3><p>Lane A is the core and lane B is everything around it. Finish the gate together before starting the next wave.</p></div>
      ${table(["Wave", "Lane A · Core", "Lane B · Platform", "Gate to pass"], P.waves.map(w => [`<strong>${w.id}</strong>`, w.a, w.b, w.gate]))}
      <div class="sub-head"><h3>What I would change in the roadmap</h3></div>
      <div class="auto-grid">${P.recs.map(r => `<article class="req-card"><h3>${r[0]}</h3><p class="req-why">${r[1]}</p></article>`).join("")}</div>
      <div class="sub-head"><h3>Logic already used: ${used.toLocaleString("en")} of ${total.toLocaleString("en")}</h3><p>LUTs per block from the 28 October 2025 synthesis, before place and route. That build is older than the current code.</p></div>
      <div class="card area-bars">${P.area.map(a => `<div class="area-row"><span>${a[0]}</span><span class="area-track"><i style="width:${a[1] / 2546 * 100}%"></i></span><b>${a[1].toLocaleString("en")}</b></div>`).join("")}</div>
      <div class="sub-head"><h3>Who owns which files</h3><p>rv_core, interconnect and test are separate git submodules, so each lane can work on its own branch.</p></div>
      ${table(["Lane", "Files", "Covers"], P.own.map(o => [`<strong>${o[0]}</strong>`, `<code>${o[1]}</code>`, o[2]]))}
      <div class="sub-head"><h3>Wishbone rules to agree at kickoff</h3><p>This is what lets both lanes work without waiting for each other.</p></div>
      <div class="card"><ul class="bullet-list">${P.contract.map(c => `<li>${c}</li>`).join("")}</ul></div>
      <div class="sub-head"><h3>Phase details</h3><p>The original phases with their numbers unchanged, plus the new WB step.</p></div>`;
  }

  /* ---------- fundamentals (concepts page) ---------- */

  function renderFundamentals() {
    const root = $("#fundamentals-root");
    if (!root || !S.fundamentals) return;
    const data = S.fundamentals;
    let activeMode = "simple";
    try {
      const saved = localStorage.getItem("soc-guide-depth");
      if (saved && data.modes.some(m => m.id === saved)) activeMode = saved;
    } catch (e) { /* ignore storage errors on file:// */ }

    const modeButtons = data.modes.map(m =>
      `<button class="seg-btn${m.id === activeMode ? " is-active" : ""}" type="button" data-depth="${m.id}" aria-pressed="${m.id === activeMode ? "true" : "false"}">${m.label}</button>`
    ).join("");

    const cards = data.topics.map(t => {
      const bullets = (t.bullets || []).map(b => `<li>${b}</li>`).join("");
      const qa = (t.qa || []).map(item =>
        `<details class="qa-item"><summary>${item.q}</summary><p>${item.a}</p></details>`
      ).join("");
      return `
        <article class="topic-card" id="topic-${t.id}">
          <div class="req-top">
            <span class="req-num">${String(t.num).padStart(2, "0")}</span>
            <span class="req-kicker">${t.kicker}</span>
          </div>
          <h3>${t.title}</h3>
          <p class="topic-text" data-topic-body="${t.id}">${t[activeMode] || t.simple}</p>
          ${bullets ? `<ul class="bullet-list">${bullets}</ul>` : ""}
          ${qa ? `<div class="qa-list">${qa}</div>` : ""}
        </article>`;
    }).join("");

    const activeObj = data.modes.find(m => m.id === activeMode) || data.modes[0];
    root.innerHTML = `
      <div class="depth-bar">
        <span class="card-note">Explanation depth</span>
        <div class="segmented" role="group" aria-label="Explanation depth">${modeButtons}</div>
      </div>
      <div class="callout depth-banner" id="depth-banner" aria-live="polite">
        <span class="callout-icon" aria-hidden="true">${activeObj.label.toUpperCase()}</span>
        <div>${activeObj.desc || ""}</div>
      </div>
      <div class="topic-grid">${cards}</div>`;

    root.addEventListener("click", e => {
      const btn = e.target.closest("[data-depth]");
      if (!btn) return;
      const mode = btn.dataset.depth;
      const obj = data.modes.find(m => m.id === mode);
      if (!obj) return;
      try { localStorage.setItem("soc-guide-depth", mode); } catch (err) {}
      root.querySelectorAll("[data-depth]").forEach(b => {
        const on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      const banner = $("#depth-banner", root);
      if (banner) {
        banner.innerHTML = `<span class="callout-icon" aria-hidden="true">${obj.label.toUpperCase()}</span><div>${obj.desc || ""}</div>`;
      }
      data.topics.forEach(t => {
        const el = root.querySelector(`[data-topic-body="${t.id}"]`);
        if (el) el.innerHTML = t[mode] || t.simple;
      });
    });
  }

  /* ---------- integration & bus page ---------- */

  function renderIntegration() {
    const root = $("#integration-root");
    if (!root || !S.integration) return;
    const d = S.integration;
    const bp = d.busProtocol;

    const stepsHtml = d.steps.map(s => `
      <article class="step-card">
        <div class="req-top">
          <span class="req-num">${String(s.num).padStart(2, "0")}</span>
          <span class="step-file">${s.file}</span>
        </div>
        <h4>${s.title}</h4>
        <p>${s.summary}</p>
      </article>`).join("");

    const harvardPoints = d.harvard.points.map(p => `<li>${p}</li>`).join("");

    const sigRows = bp.signals.map(s => `
      <tr>
        <td><code>${s.name}</code></td>
        <td><code>${s.width}</code></td>
        <td><code>${s.dir}</code></td>
        <td>${s.desc}</td>
      </tr>`).join("");

    const gapItems = (bp.gaps || []).map(g => `<li>${g}</li>`).join("");

    const cmpRows = (bp.comparison || []).map(c => `
      <tr>
        <td><strong>${c.bus}</strong></td>
        <td>${c.complexity}</td>
        <td>${c.lutCost}</td>
        <td>${c.byteEnable}</td>
        <td>${c.bursting}</td>
        <td>${c.pipelining}</td>
        <td>${c.bestUse}</td>
      </tr>`).join("");

    const decRows = (bp.decode || []).map(r => `
      <tr>
        <td><code>${r.bus}</code></td>
        <td><code>${r.nibble}</code></td>
        <td><code>${r.range}</code></td>
        <td><strong>${r.target}</strong></td>
        <td>${r.note}</td>
      </tr>`).join("");

    const compCards = (d.components || []).map(c => `
      <article class="comp-card">
        <div class="comp-top">
          <h4>${c.name}</h4>
          <span class="bus-badge">${c.bus}</span>
        </div>
        <span class="file">${c.file}</span>
        <p><strong>${c.role}</strong></p>
        <p>${c.details}</p>
      </article>`).join("");

    root.innerHTML = `
      <div class="sub-head" style="margin-top:0">
        <h3>1. How the SoC fits together (5 steps)</h3>
        <p>From the FPGA top-level pins down to the debug module taking over the data bus.</p>
      </div>
      <div class="step-grid">${stepsHtml}</div>

      <div class="sub-head">
        <h3>2. ${d.harvard.title}</h3>
        <p>${d.harvard.summary}</p>
      </div>
      <div class="card">
        <ul class="bullet-list">${harvardPoints}</ul>
      </div>

      <div class="sub-head">
        <h3>3. ${bp.title}</h3>
        <p>${bp.summary}</p>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th scope="col">Signal</th><th scope="col">Width</th><th scope="col">Dir</th><th scope="col">Meaning</th></tr>
          </thead>
          <tbody>${sigRows}</tbody>
        </table>
      </div>

      <div class="timing-wrap">${bp.timingSvg}</div>

      <div class="callout warn" style="margin-bottom:16px">
        <span class="callout-icon" aria-hidden="true">GAPS</span>
        <div><strong>What the current bus is missing for Linux:</strong><ul class="bullet-list" style="margin-top:6px">${gapItems}</ul></div>
      </div>

      <div class="sub-head">
        <h3>Bus comparison: Custom Simple Bus vs Wishbone vs AXI4-Lite</h3>
        <p>Why this repo started with a custom interface and the trade-offs as the SoC grows.</p>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th scope="col">Bus</th><th scope="col">Complexity</th><th scope="col">LUT Cost</th><th scope="col">Byte Enables</th><th scope="col">Bursting</th><th scope="col">Pipelining</th><th scope="col">Best Use</th></tr>
          </thead>
          <tbody>${cmpRows}</tbody>
        </table>
      </div>

      <div class="sub-head">
        <h3>Crossbar address decode (<code>addr[31:28]</code>)</h3>
        <p>Current decode windows in <code>ibus_interconnect.sv</code> and <code>dbus_interconnect.sv</code>.</p>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th scope="col">Bus</th><th scope="col">Nibble</th><th scope="col">Range</th><th scope="col">Target</th><th scope="col">Notes</th></tr>
          </thead>
          <tbody>${decRows}</tbody>
        </table>
      </div>

      <div class="sub-head">
        <h3>4. Detailed SoC component breakdown</h3>
        <p>Every major module instantiated in <code>src/</code> and how it connects.</p>
      </div>
      <div class="auto-grid">${compCards}</div>`;
  }

  renderFundamentals();
  renderIntegration();
  renderBugCards();
  renderBugFilters();
  bindBugFilters();
  renderRequirements();
  renderMapping();
  renderPhases();
  renderPlan();
  const count = f => S.bugs.filter(f).length;
  document.querySelectorAll("[data-bug-count]").forEach(e => { e.textContent = S.bugs.length; });
  $("#bug-summary").innerHTML = `<strong>Ordinary compiled code cannot run reliably yet.</strong> With random programs covering RV32I loads, stores, branches and ALU operations, the current RTL gave wrong results for 457 of 600. A scratch copy with small candidate fixes got all 600 right. Of the ${S.bugs.length} defects, ${count(b => b.isNew)} are new, ${count(b => b.sev === "critical")} are critical and ${count(b => b.ev === "sim")} were reproduced in simulation. The rest were found by reading the code. All 26 original defects are still open. Only S13 is partly fixed. The simulation used a model of the Gowin RAM and has not been checked on the board.`;
})();
