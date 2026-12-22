/* ==========================================================================
   diagram.js — data-driven SVG renderer, pan/zoom, selection, inspector
   ========================================================================== */

(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const S = window.SOCG;
  const VB = S.viewBox;

  const svg = document.getElementById("soc-diagram");
  const scene = document.getElementById("scene");
  const viewport = document.getElementById("viewport");
  const zoomLabel = document.getElementById("zoom-level");
  const inspector = document.getElementById("inspector");

  const nodeEls = {};
  const pinEls = {};
  const nodeById = {};
  S.nodes.forEach(n => { nodeById[n.id] = n; });

  const bugById = {};
  S.bugs.forEach(b => { bugById[b.id] = b; });

  /* Single source of truth for pin placement: each bug's own `nodes` list. */
  const bugsByNode = {};
  S.bugs.forEach(b => {
    (b.nodes || []).forEach(nid => {
      (bugsByNode[nid] = bugsByNode[nid] || []).push(b.id);
    });
  });

  const view = { x: 0, y: 0, k: 1 };
  let suppressClickUntil = 0;

  const PRESETS = {
    cpu: { x: 20, y: 140, w: 580, h: 268 },
    bus: { x: 588, y: 140, w: 444, h: 372 },
    dbg: { x: 280, y: 330, w: 760, h: 210 }
  };

  const KIND_LABEL = {
    clk: "Clock & reset",
    test: "Verification",
    board: "Board I/O",
    ghost: "Missing component",
    core: "Processor core",
    stage: "Pipeline stage",
    unit: "Datapath unit",
    bus: "Bus interconnect",
    dev: "Memory-mapped device",
    stub: "Placeholder block",
    dbg: "Debug subsystem"
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function el(name, attrs, text) {
    const node = document.createElementNS(NS, name);
    if (attrs) {
      for (const key in attrs) {
        if (attrs[key] !== null && attrs[key] !== undefined) {
          node.setAttribute(key, attrs[key]);
        }
      }
    }
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /* ---------- render ---------- */

  function renderDefs() {
    const defs = el("defs");
    ["ibus", "dbus", "dbg", "irq", "fwd"].forEach(kind => {
      const marker = el("marker", {
        id: "arrow-" + kind,
        markerWidth: 9,
        markerHeight: 9,
        refX: 8.2,
        refY: 4.5,
        orient: "auto",
        markerUnits: "userSpaceOnUse"
      });
      marker.appendChild(el("path", { d: "M0,0 L9,4.5 L0,9 Z" }));
      defs.appendChild(marker);
    });
    svg.insertBefore(defs, scene);
  }

  function renderZones() {
    S.zones.forEach(z => {
      scene.appendChild(el("rect", {
        x: z.x, y: z.y, width: z.w, height: z.h,
        rx: z.rx || 12, class: "zone" + (z.inner ? " inner" : "")
      }));
      const lx = z.labelX !== undefined ? z.labelX : z.x + 16;
      const ly = z.labelY !== undefined ? z.labelY : z.y + 20;
      scene.appendChild(el("text", { x: lx, y: ly, class: "zone-label" }, z.label));
      if (z.sub) {
        scene.appendChild(el("text", { x: lx, y: ly + 14, class: "zone-sub" }, z.sub));
      }
    });
  }

  function renderLinks() {
    S.links.forEach(l => {
      const attrs = { d: l.d, class: "link " + l.cls };
      if (l.arrow && l.marker) attrs["marker-end"] = "url(#arrow-" + l.marker + ")";
      scene.appendChild(el("path", attrs));
    });

    S.junctions.forEach(j => {
      scene.appendChild(el("circle", { cx: j.x, cy: j.y, r: 2.6, class: "junction " + j.c }));
    });

    S.linkLabels.forEach(t => {
      scene.appendChild(el("text", { x: t.x, y: t.y, class: "link-label " + (t.cls || "") }, t.text));
    });
  }

  function renderNode(n) {
    const nodeBugs = bugsByNode[n.id] || [];
    const g = el("g", {
      class: "node kind-" + n.kind + (nodeBugs.length ? " has-bugs" : ""),
      "data-node": n.id,
      tabindex: "0",
      role: "button",
      "aria-label": n.title + ". Click for details."
    });

    g.appendChild(el("rect", {
      x: n.x, y: n.y, width: n.w, height: n.h,
      rx: n.kind === "stage" ? 6 : (n.kind === "core" ? 12 : 8),
      class: "box"
    }));

    const isStage = n.kind === "stage";
    g.appendChild(el("text", {
      x: n.x + 12,
      y: n.y + (isStage ? 22 : 20),
      class: "t"
    }, n.title));

    const subs = n.sub || [];
    subs.forEach((line, i) => {
      g.appendChild(el("text", {
        x: n.x + 12,
        y: n.y + (isStage ? 42 : 37) + i * 14,
        class: "s"
      }, line));
    });

    if (n.hint) {
      g.appendChild(el("text", {
        x: n.x + 12, y: n.y + n.h - 9, class: "hint"
      }, n.hint));
    }

    if (n.tag) {
      const w = n.tag.length * 5.4 + 12;
      const tx = n.x + n.w - 10 - w;
      const ty = n.y + n.h - 20;
      g.appendChild(el("rect", { x: tx, y: ty, width: w, height: 14, rx: 3, class: "tag-rect" }));
      g.appendChild(el("text", { x: tx + w / 2, y: ty + 10, class: "tag-text" }, n.tag));
    }

    g.addEventListener("click", e => {
      e.stopPropagation();
      if (Date.now() < suppressClickUntil) return;
      selectNode(n.id);
    });
    g.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectNode(n.id);
      }
    });

    nodeEls[n.id] = g;
    scene.appendChild(g);
  }

  function renderNodes() {
    const ordered = S.nodes.slice().sort((a, b) => {
      return (a.kind === "core" ? 0 : 1) - (b.kind === "core" ? 0 : 1);
    });
    ordered.forEach(renderNode);
  }

  function renderPins() {
    S.nodes.forEach(n => {
      (bugsByNode[n.id] || []).forEach((bugId, i) => {
        const bug = bugById[bugId];
        const isGap = bug && bug.cat === "T";
        const perRow = Math.max(1, Math.floor((n.w - 4) / 23));
        const x = n.x + n.w - 13 - (i % perRow) * 23;
        const y = n.y - Math.floor(i / perRow) * 21;

        const g = el("g", {
          class: "pin" + (isGap ? " gap" : ""),
          "data-bug": bugId,
          tabindex: "0",
          role: "button",
          "aria-label": "Bug " + bugId + (bug ? ": " + bug.title : "")
        });
        g.appendChild(el("title", {}, bugId + (bug ? " — " + bug.title : "")));
        g.appendChild(el("circle", { cx: x, cy: y, r: 10.2 }));
        g.appendChild(el("text", { x: x, y: y }, bugId));

        g.addEventListener("click", e => {
          e.stopPropagation();
          if (Date.now() < suppressClickUntil) return;
          selectBug(bugId);
        });
        g.addEventListener("keydown", e => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            selectBug(bugId);
          }
        });

        scene.appendChild(g);
        (pinEls[bugId] = pinEls[bugId] || []).push(g);
      });
    });
  }

  /* ---------- inspector ---------- */

  function introHTML() {
    return `
      <div class="empty">
        <div class="eyebrow">Interactive inspector</div>
        <h3>Explore the SoC</h3>
        <p>Click any block, pipeline stage, unit, or bug pin. The panel explains what it does, where it lives, and what is still missing for Linux.</p>
        <ul class="tips">
          <li>Scroll to zoom, drag to pan, double-click to fit.</li>
          <li>Use the presets above the canvas.</li>
          <li>Press <span class="kbd">B</span> to pin all ${S.bugs.length} defects.</li>
          <li>Selecting a bug highlights the block it lives in.</li>
        </ul>
      </div>`;
  }

  function selectNode(id) {
    const meta = S.components[id];
    const node = nodeById[id];
    if (!meta || !node) return;

    clearHighlights();
    if (nodeEls[id]) nodeEls[id].classList.add("is-selected");

    const bugs = bugsByNode[id] || [];
    const chips = bugs.map(b => {
      const bug = bugById[b];
      return `<button class="bug-chip-btn" data-bug-select="${b}" title="${bug ? bug.title : ""}">${b}</button>`;
    }).join("");

    inspector.innerHTML = `
      <div class="eyebrow">${KIND_LABEL[node.kind] || "Component"}</div>
      <h3>${meta.title}</h3>
      <div class="file">${meta.file}</div>
      <div class="field"><h4>Role</h4><p>${meta.role}</p></div>
      <div class="field"><h4>How it works</h4><p>${meta.how}</p></div>
      <div class="limit"><b>Current limitation</b>${meta.limit}</div>
      ${bugs.length ? `<div class="field"><h4>Known bugs here</h4><div class="bug-chips">${chips}</div></div>` : ""}
      <div class="actions">
        <button class="btn btn-sm" data-zoom-node="${id}">Zoom to block</button>
        ${bugs.length ? `<button class="btn btn-sm" data-locate="${bugs[0]}">Show ${bugs[0]} on diagram</button>` : ""}
      </div>`;
  }

  function selectBug(id) {
    const bug = bugById[id];
    if (!bug) return;

    clearHighlights();
    (bug.nodes || []).forEach(nid => {
      if (nodeEls[nid]) nodeEls[nid].classList.add("is-bug-target");
    });
    (pinEls[id] || []).forEach(p => p.classList.add("is-active"));

    inspector.innerHTML = `
      <div class="eyebrow">Bug ${bug.id} · ${bug.catLabel} · ${bug.sev}</div>
      <h3>${bug.title}</h3>
      <div class="file">${bug.loc}</div>
      <div class="field"><h4>What is broken</h4><p>${bug.what}</p></div>
      <div class="field"><h4>Why it matters</h4><p>${bug.why}</p></div>
      ${bug.proof ? `<div class="field"><h4>${bug.ev === "sim" ? "Simulation" : "Notes"}</h4><p>${bug.proof}</p></div>` : ""}
      <div class="field"><h4>Fix</h4><p>${bug.fix}</p></div>
      <div class="actions">
        <button class="btn btn-sm" data-zoom-node="${(bug.nodes && bug.nodes[0]) || "core"}">Zoom to location</button>
        <button class="btn btn-sm" data-goto-phase="${bug.phase}">Open ${bug.phase}</button>
      </div>`;
  }

  function clearHighlights() {
    scene.querySelectorAll(".node.is-selected, .node.is-bug-target").forEach(n => {
      n.classList.remove("is-selected", "is-bug-target");
    });
    scene.querySelectorAll(".pin.is-active").forEach(p => p.classList.remove("is-active"));
  }

  /* ---------- view transform ---------- */

  function setView(x, y, k, animate) {
    view.x = x;
    view.y = y;
    view.k = k;
    if (animate) {
      scene.classList.add("is-anim");
      window.setTimeout(() => scene.classList.remove("is-anim"), 420);
    } else {
      scene.classList.remove("is-anim");
    }
    scene.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    zoomLabel.textContent = Math.round(k * 100) + "%";
  }

  function reset() {
    setView(0, 0, 1, true);
  }

  function focusRect(x, y, w, h, pad) {
    const p = pad === undefined ? 18 : pad;
    const k = clamp(Math.min(VB.w / (w + p * 2), VB.h / (h + p * 2)), 0.7, 2.2);
    const cx = x + w / 2;
    const cy = y + h / 2;
    setView(VB.w / 2 - cx * k, VB.h / 2 - cy * k, k, true);
  }

  function focusNode(id) {
    const n = nodeById[id];
    if (!n) return;
    focusRect(n.x, n.y, n.w, n.h, 34);
  }

  function zoomBy(factor) {
    const mx = VB.w / 2;
    const my = VB.h / 2;
    const k = clamp(view.k * factor, 0.55, 3);
    const sx = (mx - view.x) / view.k;
    const sy = (my - view.y) / view.k;
    setView(mx - sx * k, my - sy * k, k, true);
  }

  function preset(name) {
    if (name === "soc") { reset(); return; }
    const r = PRESETS[name];
    if (!r) return;
    focusRect(r.x, r.y, r.w, r.h, 8);
  }

  function locateBug(id) {
    const bug = bugById[id];
    if (!bug) return;
    selectBug(id);
    if (bug.nodes && bug.nodes.length) focusNode(bug.nodes[0]);
  }

  /* ---------- interaction ---------- */

  function bindPanZoom() {
    viewport.addEventListener("wheel", e => {
      e.preventDefault();
      const r = viewport.getBoundingClientRect();
      const mx = (e.clientX - r.left) / r.width * VB.w;
      const my = (e.clientY - r.top) / r.height * VB.h;
      const k = clamp(view.k * Math.exp(-e.deltaY * 0.0014), 0.55, 3);
      const sx = (mx - view.x) / view.k;
      const sy = (my - view.y) / view.k;
      setView(mx - sx * k, my - sy * k, k, false);
    }, { passive: false });

    let drag = null;

    viewport.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      viewport.classList.add("is-panning");
    });

    window.addEventListener("pointermove", e => {
      if (!drag || e.pointerId !== drag.id) return;
      const r = viewport.getBoundingClientRect();
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      drag.x = e.clientX;
      drag.y = e.clientY;
      setView(
        view.x + dx / r.width * VB.w,
        view.y + dy / r.height * VB.h,
        view.k,
        false
      );
    });

    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved) suppressClickUntil = Date.now() + 180;
      drag = null;
      viewport.classList.remove("is-panning");
    }

    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);

    viewport.addEventListener("dblclick", () => reset());
  }

  function bindControls() {
    document.querySelectorAll("[data-preset]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-preset]").forEach(b => b.classList.toggle("is-active", b === btn));
        preset(btn.dataset.preset);
      });
    });

    document.querySelectorAll("[data-zoom]").forEach(btn => {
      btn.addEventListener("click", () => {
        const action = btn.dataset.zoom;
        if (action === "in") zoomBy(1.25);
        else if (action === "out") zoomBy(0.8);
        else reset();
      });
    });

    inspector.addEventListener("click", e => {
      const bugBtn = e.target.closest("[data-bug-select]");
      if (bugBtn) {
        if (S.setBugs) S.setBugs(true);
        selectBug(bugBtn.dataset.bugSelect);
        return;
      }
      const zoomBtn = e.target.closest("[data-zoom-node]");
      if (zoomBtn) {
        focusNode(zoomBtn.dataset.zoomNode);
      }
    });

    inspector.addEventListener("keydown", e => {
      if (e.key === "Escape") selectNode("core");
    });
  }

  /* ---------- boot ---------- */

  renderDefs();
  renderZones();
  renderLinks();
  renderNodes();
  renderPins();
  bindPanZoom();
  bindControls();

  selectNode("core");

  S.diagram = {
    selectNode,
    selectBug,
    locateBug,
    focusNode,
    preset,
    reset,
    zoomBy,
    intro: introHTML
  };
})();
