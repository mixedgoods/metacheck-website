(function () {
  var storageKey = "metacheck-theme";
  var draftKey = "metacheck-web-draft-v1";
  var root = document.documentElement;
  var toggleBtn = document.getElementById("theme-toggle");
  var toggleLabel = document.getElementById("theme-toggle-label");
  var sunIcon = document.getElementById("icon-sun");
  var moonIcon = document.getElementById("icon-moon");

  function applyTheme(isLight) {
    if (isLight) root.classList.add("light-mode");
    else root.classList.remove("light-mode");

    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", isLight ? "true" : "false");
      toggleBtn.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
    }
    if (toggleLabel) toggleLabel.textContent = isLight ? "Dark" : "Light";
    if (sunIcon && moonIcon) {
      sunIcon.style.display = isLight ? "none" : "inline-block";
      moonIcon.style.display = isLight ? "inline-block" : "none";
    }
  }

  var saved = null;
  try { saved = window.localStorage.getItem(storageKey); } catch (err) { saved = null; }
  applyTheme(saved === "light");

  if (toggleBtn) {
    toggleBtn.addEventListener("click", function () {
      var nextIsLight = !root.classList.contains("light-mode");
      applyTheme(nextIsLight);
      try { window.localStorage.setItem(storageKey, nextIsLight ? "light" : "dark"); } catch (err) {}
    });
  }

  // Mobile Menu Toggle (single-row header < 768px)
  var menuBtn = document.getElementById("mobile-menu-toggle");
  var mobileDrawer = document.getElementById("mobile-drawer");
  if (menuBtn && mobileDrawer) {
    menuBtn.addEventListener("click", function () {
      var open = menuBtn.getAttribute("aria-expanded") === "true";
      menuBtn.setAttribute("aria-expanded", open ? "false" : "true");
      mobileDrawer.hidden = open;
    });
    mobileDrawer.addEventListener("click", function (ev) {
      if (ev.target && ev.target.tagName === "A") {
        menuBtn.setAttribute("aria-expanded", "false");
        mobileDrawer.hidden = true;
      }
    });
  }

  // Live Browser-Local Meta Tag Analyzer & SERP Preview (#live-checker)
  var checkerRoot = document.getElementById("live-checker");
  if (checkerRoot) {
    var elTitle = document.getElementById("mc-title");
    var elDesc = document.getElementById("mc-desc");
    var elUrl = document.getElementById("mc-url");
    var elCanon = document.getElementById("mc-canonical");
    var elH1 = document.getElementById("mc-h1");
    var elOgImg = document.getElementById("mc-og-image");
    var elRaw = document.getElementById("mc-raw-html");
    var elParseBtn = document.getElementById("mc-parse-btn");
    var elCopyBtn = document.getElementById("mc-copy-btn");
    var elCopyStatus = document.getElementById("mc-copy-status");
    var elScoreBadge = document.getElementById("mc-score-badge");
    var elScoreStatus = document.getElementById("mc-score-status");
    var elScoreSub = document.getElementById("mc-score-sub");
    var elTitleCount = document.getElementById("mc-title-count");
    var elDescCount = document.getElementById("mc-desc-count");
    var elSerpBox = document.getElementById("mc-serp-box");
    var elSerpCite = document.getElementById("mc-serp-cite");
    var elSerpTitle = document.getElementById("mc-serp-title");
    var elSerpDesc = document.getElementById("mc-serp-desc");
    var elOgDomain = document.getElementById("mc-og-domain");
    var elOgTitle = document.getElementById("mc-og-title");
    var elOgDesc = document.getElementById("mc-og-desc");
    var elIssues = document.getElementById("mc-issues");
    var elFixCode = document.getElementById("mc-fix-code");
    var elSerpDeskBtn = document.getElementById("mc-serp-desktop");
    var elSerpMobBtn = document.getElementById("mc-serp-mobile");
    var serpMode = "desktop";

    var PRESETS = {
      healthy: {
        title: "Free Meta Tag Analyzer & SERP Preview Tool | MetaCheck",
        desc: "Audit title length, meta descriptions, canonical links, and Open Graph tags in one click. See live Google desktop and mobile previews instantly.",
        url: "https://metacheckpro.com/meta-tag-checklist.html",
        canonical: "https://metacheckpro.com/meta-tag-checklist.html",
        h1: "Complete Pre-Publish SEO Meta Tag Checklist",
        ogImage: "https://metacheckpro.com/og-image.png"
      },
      issues: {
        title: "Best Online Widgets and Tools Store for Small Businesses, Startups, Freelancers & Agencies Worldwide",
        desc: "Welcome to our website.",
        url: "https://example.com/products?ref=promo",
        canonical: "",
        h1: "",
        ogImage: ""
      },
      saas: {
        title: "Browser-Local PRD Structure & Edge-Case Checker | PRDProof",
        desc: "Catch missing PRD sections, auth or payment edge cases, and vague wording locally in your browser before engineering sprint kickoff. Zero uploads.",
        url: "https://prdproof.com/",
        canonical: "https://prdproof.com/",
        h1: "Check PRD structure, edge cases, and vague wording before engineering starts.",
        ogImage: "https://prdproof.com/og-image.png"
      }
    };

    function escapeAttr(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    }

    function trunc(str, max) {
      if (!str) return "";
      return str.length > max ? str.slice(0, max - 1).trim() + "…" : str;
    }

    function evaluate() {
      var title = (elTitle.value || "").trim();
      var desc = (elDesc.value || "").trim();
      var url = (elUrl.value || "").trim() || "https://example.com/";
      var canon = (elCanon.value || "").trim();
      var h1 = (elH1.value || "").trim();
      var ogImg = (elOgImg.value || "").trim();

      var score = 0;
      var issues = [];

      // Title (25 pts)
      if (!title) {
        issues.push("Critical: Missing <title> tag.");
      } else if (title.length >= 40 && title.length <= 60) {
        score += 25;
      } else if (title.length < 40) {
        score += 14;
        issues.push("Title too short (" + title.length + " chars; target 40-60 chars).");
      } else if (title.length <= 75) {
        score += 16;
        issues.push("Title may truncate in Google (" + title.length + " chars; target 40-60).");
      } else {
        score += 10;
        issues.push("Title much too long (" + title.length + " chars; trim under 60 chars).");
      }

      // Description (25 pts)
      if (!desc) {
        issues.push("Critical: Missing meta description tag.");
      } else if (desc.length >= 120 && desc.length <= 160) {
        score += 25;
      } else if (desc.length < 120) {
        score += desc.length >= 60 ? 15 : 8;
        issues.push("Meta description short (" + desc.length + " chars; target 120-160).");
      } else {
        score += desc.length <= 185 ? 16 : 10;
        issues.push("Meta description long (" + desc.length + " chars; keep <= 160).");
      }

      // Canonical (12 pts)
      if (canon) score += 12;
      else issues.push("Missing self-referencing <link rel=\"canonical\">.");

      // Open Graph + Twitter (18 pts)
      if (title) score += 6;
      if (desc) score += 6;
      if (ogImg) score += 6;
      else issues.push("Missing og:image (1200x630 PNG/WebP recommended for social shares).");

      // H1 + Alt baseline (20 pts)
      if (h1) score += 10;
      else issues.push("Missing primary <h1> heading.");
      score += 10;

      score = Math.max(0, Math.min(100, Math.round(score)));

      elScoreBadge.textContent = String(score);
      elScoreBadge.className = "checker-score-badge tabular " + (score >= 80 ? "band-green" : score >= 50 ? "band-orange" : "band-red");
      elScoreStatus.textContent = score >= 80 ? "Healthy Page" : score >= 50 ? "Needs Tuning" : "Critical Gaps";
      elScoreSub.textContent = issues.length ? issues.length + " recommendation(s) found" : "All core title, description, canonical & OG checks pass";

      elTitleCount.textContent = title.length + " / 60 chars";
      elTitleCount.className = "checker-counter tabular " + (title.length >= 40 && title.length <= 60 ? "is-good" : title.length === 0 ? "is-bad" : "is-warn");

      elDescCount.textContent = desc.length + " / 160 chars";
      elDescCount.className = "checker-counter tabular " + (desc.length >= 120 && desc.length <= 160 ? "is-good" : desc.length === 0 ? "is-bad" : "is-warn");

      var cleanHost = "example.com";
      try { cleanHost = new URL(url).hostname; } catch (e) {}

      elSerpBox.classList.toggle("is-mobile", serpMode === "mobile");
      elSerpCite.textContent = url;
      elSerpTitle.textContent = trunc(title || "Add a Page Title (40–60 characters)", serpMode === "mobile" ? 55 : 60);
      elSerpDesc.textContent = trunc(desc || "Add a meta description (120–160 characters) summarizing what users get on this page.", serpMode === "mobile" ? 120 : 158);

      elOgDomain.textContent = cleanHost;
      elOgTitle.textContent = title || "Page Title";
      elOgDesc.textContent = desc || "Social link preview summary.";

      elIssues.innerHTML = "";
      if (issues.length === 0) {
        var okLi = document.createElement("li");
        okLi.textContent = "✓ Ready to publish: Title, description, canonical, Open Graph, and H1 all look clean.";
        elIssues.appendChild(okLi);
      } else {
        issues.forEach(function (msg) {
          var li = document.createElement("li");
          li.textContent = "• " + msg;
          elIssues.appendChild(li);
        });
      }

      var safeTitle = title ? trunc(title, 60) : "Target Keyword — Brand Name";
      var safeDesc = desc ? trunc(desc, 160) : "Write a clear 120–160 character summary explaining this page.";
      var safeCanon = canon || url.split("#")[0].split("?")[0];
      var safeImg = ogImg || "https://" + cleanHost + "/og-image.png";

      elFixCode.textContent =
        "<title>" + safeTitle.replace(/</g, "&lt;") + "</title>\n" +
        '<meta name="description" content="' + escapeAttr(safeDesc) + '">\n' +
        '<link rel="canonical" href="' + escapeAttr(safeCanon) + '">\n' +
        '<meta property="og:title" content="' + escapeAttr(safeTitle) + '">\n' +
        '<meta property="og:description" content="' + escapeAttr(safeDesc) + '">\n' +
        '<meta property="og:image" content="' + escapeAttr(safeImg) + '">\n' +
        '<meta name="twitter:card" content="summary_large_image">';

      try {
        window.localStorage.setItem(draftKey, JSON.stringify({ title: elTitle.value, desc: elDesc.value, url: elUrl.value, canonical: elCanon.value, h1: elH1.value, ogImage: elOgImg.value }));
      } catch (err) {}
    }

    function applyPreset(name) {
      var p = PRESETS[name];
      if (!p) return;
      elTitle.value = p.title;
      elDesc.value = p.desc;
      elUrl.value = p.url;
      elCanon.value = p.canonical;
      elH1.value = p.h1;
      elOgImg.value = p.ogImage;
      document.querySelectorAll("[data-preset]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-preset") === name ? "true" : "false");
      });
      evaluate();
    }

    document.querySelectorAll("[data-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyPreset(btn.getAttribute("data-preset"));
      });
    });

    [elTitle, elDesc, elUrl, elCanon, elH1, elOgImg].forEach(function (inp) {
      if (inp) inp.addEventListener("input", evaluate);
    });

    if (elSerpDeskBtn && elSerpMobBtn) {
      elSerpDeskBtn.addEventListener("click", function () {
        serpMode = "desktop";
        elSerpDeskBtn.setAttribute("aria-pressed", "true");
        elSerpMobBtn.setAttribute("aria-pressed", "false");
        evaluate();
      });
      elSerpMobBtn.addEventListener("click", function () {
        serpMode = "mobile";
        elSerpDeskBtn.setAttribute("aria-pressed", "false");
        elSerpMobBtn.setAttribute("aria-pressed", "true");
        evaluate();
      });
    }

    if (elParseBtn && elRaw) {
      elParseBtn.addEventListener("click", function () {
        var html = elRaw.value || "";
        if (!html.trim()) return;
        try {
          var doc = new DOMParser().parseFromString(html, "text/html");
          var t = doc.querySelector("title");
          var d = doc.querySelector('meta[name="description" i]');
          var c = doc.querySelector('link[rel="canonical" i]');
          var oi = doc.querySelector('meta[property="og:image" i]');
          var h = doc.querySelector("h1");
          if (t) elTitle.value = (t.textContent || "").trim();
          if (d) elDesc.value = (d.getAttribute("content") || "").trim();
          if (c) {
            elCanon.value = (c.getAttribute("href") || "").trim();
            elUrl.value = elCanon.value || elUrl.value;
          }
          if (oi) elOgImg.value = (oi.getAttribute("content") || "").trim();
          if (h) elH1.value = (h.textContent || "").trim();
          evaluate();
        } catch (err) {}
      });
    }

    if (elCopyBtn) {
      elCopyBtn.addEventListener("click", function () {
        var text = elFixCode.textContent || "";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            elCopyStatus.textContent = "Copied HTML fix!";
          }, function () {
            elCopyStatus.textContent = "Copy manually from box above.";
          });
        }
      });
    }

    var loadedDraft = null;
    try { loadedDraft = JSON.parse(window.localStorage.getItem(draftKey) || "null"); } catch (err) { loadedDraft = null; }
    if (loadedDraft && typeof loadedDraft.title === "string") {
      elTitle.value = loadedDraft.title;
      elDesc.value = loadedDraft.desc || "";
      elUrl.value = loadedDraft.url || "";
      elCanon.value = loadedDraft.canonical || "";
      elH1.value = loadedDraft.h1 || "";
      elOgImg.value = loadedDraft.ogImage || "";
      evaluate();
    } else {
      applyPreset("healthy");
    }
  }

  // Register lightweight PWA offline Service Worker
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js").catch(function () {});
    });
  }
})();
