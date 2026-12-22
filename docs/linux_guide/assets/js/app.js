/* ==========================================================================
   app.js — paged navigation, hash routing, theme, bug overlay, cross-links
   ========================================================================== */

(function () {
  "use strict";

  const S = window.SOCG;
  const root = document.documentElement;

  const PAGES = [
    { id: "fundamentals", label: "Concepts" },
    { id: "integration", label: "SoC & Bus" },
    { id: "overview", label: "SoC Diagram" },
    { id: "bugs", label: "Bugs" },
    { id: "requirements", label: "Linux Reqs" },
    { id: "mapping", label: "Gap & Map" },
    { id: "roadmap", label: "Roadmap" }
  ];

  /* ---------- theme ---------- */

  const themeBtn = document.getElementById("theme-toggle");

  function applyTheme(theme) {
    root.dataset.theme = theme;
    const isDark = theme === "dark";
    if (themeBtn) {
      themeBtn.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
      themeBtn.title = isDark ? "Switch to light theme" : "Switch to dark theme";
    }
    try {
      localStorage.setItem("soc-guide-theme", theme);
    } catch (err) { /* storage may be unavailable on file:// */ }
  }

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      applyTheme(root.dataset.theme === "light" ? "dark" : "light");
    });
    applyTheme(root.dataset.theme === "light" ? "light" : "dark");
  }

  /* ---------- bug overlay ---------- */

  let bugsOn = false;

  function setBugs(on) {
    bugsOn = !!on;
    document.body.classList.toggle("show-bugs", bugsOn);
    document.querySelectorAll("[data-bugs-toggle]").forEach(btn => {
      btn.setAttribute("aria-pressed", bugsOn ? "true" : "false");
      const label = btn.querySelector(".btn-label");
      if (label) {
        label.textContent = bugsOn
          ? (btn.dataset.labelHide || "Hide bugs")
          : (btn.dataset.labelShow || "Show bugs");
      }
    });
  }

  function toggleBugs() {
    setBugs(!bugsOn);
  }

  document.querySelectorAll("[data-bugs-toggle]").forEach(btn => {
    btn.addEventListener("click", toggleBugs);
  });

  setBugs(false);
  S.setBugs = setBugs;

  /* ---------- paged navigation ---------- */

  const navLinks = Array.from(document.querySelectorAll(".site-nav a"));
  const pageViews = Array.from(document.querySelectorAll(".page-view"));
  const prevBtn = document.getElementById("pager-prev");
  const nextBtn = document.getElementById("pager-next");
  const pagerStatus = document.getElementById("pager-status");
  let currentIdx = 0;

  function showPage(id, opts) {
    const options = opts || {};
    let idx = PAGES.findIndex(p => p.id === id);
    if (idx === -1) idx = 0;
    const page = PAGES[idx];
    currentIdx = idx;

    pageViews.forEach(sec => {
      sec.classList.toggle("is-active", sec.id === page.id);
    });

    navLinks.forEach(a => {
      const active = a.getAttribute("href") === "#" + page.id;
      a.classList.toggle("is-active", active);
      if (active) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });

    if (pagerStatus) {
      pagerStatus.textContent = `Page ${idx + 1} of ${PAGES.length}`;
    }

    if (prevBtn) {
      const hasPrev = idx > 0;
      prevBtn.disabled = !hasPrev;
      const lbl = prevBtn.querySelector(".pager-label");
      if (lbl) lbl.textContent = hasPrev ? PAGES[idx - 1].label : "Start";
      prevBtn.dataset.pageTarget = hasPrev ? PAGES[idx - 1].id : "";
    }

    if (nextBtn) {
      const hasNext = idx < PAGES.length - 1;
      nextBtn.disabled = !hasNext;
      const lbl = nextBtn.querySelector(".pager-label");
      if (lbl) lbl.textContent = hasNext ? PAGES[idx + 1].label : "End";
      nextBtn.dataset.pageTarget = hasNext ? PAGES[idx + 1].id : "";
    }

    if (!options.noHash && window.location.hash !== "#" + page.id) {
      try {
        history.pushState(null, "", "#" + page.id);
      } catch (e) {
        window.location.hash = "#" + page.id;
      }
    }

    if (!options.noScroll) {
      window.scrollTo(0, 0);
    }
  }

  S.showPage = showPage;

  navLinks.forEach(a => {
    a.addEventListener("click", e => {
      const href = a.getAttribute("href") || "";
      if (!href.startsWith("#")) return;
      e.preventDefault();
      showPage(href.slice(1));
    });
  });

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      if (prevBtn.dataset.pageTarget) showPage(prevBtn.dataset.pageTarget);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      if (nextBtn.dataset.pageTarget) showPage(nextBtn.dataset.pageTarget);
    });
  }

  function syncFromHash() {
    const id = window.location.hash.replace(/^#/, "");
    showPage(id, { noHash: true });
  }

  window.addEventListener("hashchange", syncFromHash);
  window.addEventListener("popstate", syncFromHash);

  /* ---------- delegated cross-page actions ---------- */

  document.addEventListener("click", e => {
    const locate = e.target.closest("[data-locate]");
    if (locate) {
      showPage("overview", { noScroll: true });
      setBugs(true);
      if (S.diagram) S.diagram.locateBug(locate.dataset.locate);
      const diagram = document.getElementById("diagram");
      if (diagram) diagram.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    const phase = e.target.closest("[data-goto-phase]");
    if (phase) {
      const id = phase.dataset.gotoPhase;
      showPage("roadmap", { noScroll: true });
      const article = document.getElementById("phase-" + id);
      if (!article) return;
      const details = article.querySelector("details");
      if (details) details.open = true;
      article.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });

  /* ---------- keyboard ---------- */

  document.addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || "";
    if (["INPUT", "TEXTAREA", "SELECT", "BUTTON", "SUMMARY", "A"].includes(tag)) return;
    if (e.key === "b" || e.key === "B") {
      toggleBugs();
    } else if (!e.shiftKey && e.key === "ArrowLeft" && currentIdx > 0) {
      showPage(PAGES[currentIdx - 1].id);
    } else if (!e.shiftKey && e.key === "ArrowRight" && currentIdx < PAGES.length - 1) {
      showPage(PAGES[currentIdx + 1].id);
    }
  });

  /* ---------- initial route ---------- */

  const initialHash = window.location.hash.replace(/^#/, "");
  showPage(initialHash || "fundamentals", { noHash: !initialHash, noScroll: true });
})();
