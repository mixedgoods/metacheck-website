(function () {
  var API_BASE = "https://metacheck-api.shawnmontgomery970.workers.dev";
  var storageKey = "metacheck-theme";
  var draftKey = "metacheck-web-draft-v1";
  var root = document.documentElement;
  var toggleBtn = document.getElementById("theme-toggle");
  var toggleLabel = document.getElementById("theme-toggle-label");
  var sunIcon = document.getElementById("icon-sun");
  var moonIcon = document.getElementById("icon-moon");

  function trackEvent(eventName) {
    try {
      var payload = JSON.stringify({ event: eventName, path: window.location.pathname || "/" });
      fetch(API_BASE + "/event", {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: payload,
        keepalive: true,
      }).catch(function () {});
    } catch (e) {}
  }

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

  // Mobile Menu Toggle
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

  // Cookieless aggregate pageview counter
  if (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1") {
    trackEvent("pageview");
  }

  // Billing toggle (Monthly / Annual) + Checkout / Waitlist fallback
  var billingPeriod = "monthly";
  var billMonthlyBtn = document.getElementById("bill-monthly");
  var billYearlyBtn = document.getElementById("bill-yearly");
  var proPriceEl = document.getElementById("price-pro");
  var proSubEl = document.getElementById("price-pro-sub");
  var agencyPriceEl = document.getElementById("price-agency");
  var agencySubEl = document.getElementById("price-agency-sub");

  function updatePricingDisplay(period) {
    billingPeriod = period === "yearly" ? "yearly" : "monthly";
    if (billMonthlyBtn) billMonthlyBtn.setAttribute("aria-pressed", billingPeriod === "monthly" ? "true" : "false");
    if (billYearlyBtn) billYearlyBtn.setAttribute("aria-pressed", billingPeriod === "yearly" ? "true" : "false");
    if (proPriceEl) proPriceEl.textContent = billingPeriod === "yearly" ? "$249/year" : "$29/month";
    if (proSubEl) proSubEl.textContent = billingPeriod === "yearly" ? "Saves $99/yr vs. monthly ($20.75/mo effective)" : "or $249/year (save 28%) · billed via Stripe";
    if (agencyPriceEl) agencyPriceEl.textContent = billingPeriod === "yearly" ? "$690/year" : "$79/month";
    if (agencySubEl) agencySubEl.textContent = billingPeriod === "yearly" ? "Saves $258/yr vs. monthly ($57.50/mo effective)" : "or $690/year (save 27%) · billed via Stripe";
  }

  if (billMonthlyBtn && billYearlyBtn) {
    billMonthlyBtn.addEventListener("click", function () { updatePricingDisplay("monthly"); });
    billYearlyBtn.addEventListener("click", function () { updatePricingDisplay("yearly"); });
  }

  document.querySelectorAll("[data-checkout-tier]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var tier = btn.getAttribute("data-checkout-tier") || "pro";
      var planKey = tier + "_" + billingPeriod;
      var origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Opening checkout...";
      trackEvent("checkout_click");

      fetch(API_BASE + "/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: planKey }),
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, data: d }; });
        })
        .then(function (res) {
          if (res.ok && res.data && res.data.url) {
            window.location.href = res.data.url;
            return;
          }
          // Stripe not enabled yet -> scroll smoothly to early-access waitlist and pre-select tier
          var waitlistSection = document.getElementById("early-access");
          var tierSel = document.getElementById("waitlist-tier");
          var statusEl = document.getElementById("waitlist-status");
          if (tierSel) tierSel.value = tier;
          if (statusEl) {
            statusEl.textContent = (res.data && res.data.error) || "Paid checkout opens shortly — drop your email to lock early access.";
            statusEl.className = "waitlist-status";
          }
          if (waitlistSection) waitlistSection.scrollIntoView({ behavior: "smooth" });
          var emailInp = document.getElementById("waitlist-email");
          if (emailInp) setTimeout(function () { emailInp.focus(); }, 350);
        })
        .catch(function () {
          var waitlistSection = document.getElementById("early-access");
          if (waitlistSection) waitlistSection.scrollIntoView({ behavior: "smooth" });
        })
        .finally(function () {
          btn.disabled = false;
          btn.textContent = origText;
        });
    });
  });

  // Early-Access Waitlist Forms (works on both homepage and /live-audit)
  document.querySelectorAll("[data-waitlist-form]").forEach(function (form) {
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var emailInp = form.querySelector('input[type="email"]');
      var tierSel = form.querySelector("select");
      var btn = form.querySelector('button[type="submit"]');
      var statusEl = form.parentElement.querySelector(".waitlist-status");
      var email = emailInp ? emailInp.value.trim() : "";
      var tier = tierSel ? tierSel.value : form.getAttribute("data-waitlist-tier") || "pro";
      var source = form.getAttribute("data-waitlist-source") || window.location.pathname;

      if (!email) return;
      if (btn) btn.disabled = true;
      if (statusEl) {
        statusEl.textContent = "Saving...";
        statusEl.className = "waitlist-status";
      }

      fetch(API_BASE + "/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, tier: tier, source: source }),
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, data: d }; });
        })
        .then(function (res) {
          if (res.ok && res.data && res.data.ok) {
            trackEvent("waitlist_signup");
            if (emailInp) emailInp.value = "";
            if (statusEl) {
              statusEl.textContent = res.data.alreadyRegistered
                ? "You're already on the list — we'll email you the moment slots open."
                : "You're in! MetaCheck is live on Chrome & Edge — we'll email you Pro & Agency updates first.";
              statusEl.className = "waitlist-status is-good";
            }
          } else if (statusEl) {
            statusEl.textContent = (res.data && res.data.error) || "Could not save email. Please try again.";
            statusEl.className = "waitlist-status is-err";
          }
        })
        .catch(function () {
          if (statusEl) {
            statusEl.textContent = "Network error. Please try again or email hello@metacheckpro.com.";
            statusEl.className = "waitlist-status is-err";
          }
        })
        .finally(function () {
          if (btn) btn.disabled = false;
        });
    });
  });

  // Live Meta Tag Analyzer, Paste-Any-URL Scanner & Multi-Platform SERP/Social Preview (#live-checker)
  var checkerRoot = document.getElementById("live-checker");
  if (checkerRoot) {
    var elScanForm = document.getElementById("mc-url-scan-form");
    var elScanInput = document.getElementById("mc-scan-url");
    var elScanBtn = document.getElementById("mc-scan-btn");
    var elScanStatus = document.getElementById("mc-scan-status");
    var elTechRow = document.getElementById("mc-tech-badges");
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
    var elLiveAuditLink = document.getElementById("mc-open-live-audit");
    var elScoreBadge = document.getElementById("mc-score-badge");
    var elScoreRingArc = document.getElementById("mc-score-ring-arc");
    var elScoreStatus = document.getElementById("mc-score-status");
    var elScoreSub = document.getElementById("mc-score-sub");
    var elTitleCount = document.getElementById("mc-title-count");
    var elDescCount = document.getElementById("mc-desc-count");
    var elTitleBar = document.getElementById("mc-title-bar");
    var elDescBar = document.getElementById("mc-desc-bar");
    var elShareBtn = document.getElementById("mc-share-btn");
    var elScorecardBtn = document.getElementById("mc-scorecard-btn");
    var elOpenStudioBtn = document.getElementById("mc-open-og-studio");
    var elToast = document.getElementById("mc-toast");
    var elSerpBox = document.getElementById("mc-serp-box");
    var elSerpCite = document.getElementById("mc-serp-cite");
    var elSerpTitle = document.getElementById("mc-serp-title");
    var elSerpDesc = document.getElementById("mc-serp-desc");
    var elOgBox = document.getElementById("mc-og-box");
    var elOgImgWrap = document.getElementById("mc-og-img-wrap");
    var elOgDomain = document.getElementById("mc-og-domain");
    var elOgTitle = document.getElementById("mc-og-title");
    var elOgDesc = document.getElementById("mc-og-desc");
    var elIssues = document.getElementById("mc-issues");
    var elFixCode = document.getElementById("mc-fix-code");
    var elSerpDeskBtn = document.getElementById("mc-serp-desktop");
    var elSerpMobBtn = document.getElementById("mc-serp-mobile");

    var serpMode = "desktop";
    var socialPlatform = "facebook";
    var studioPreviewDataUrl = "";
    var lastScore = 100;
    var lastIssues = [];
    var toastTimer = null;

    function showToast(msg) {
      if (!elToast) return;
      elToast.textContent = msg;
      elToast.hidden = false;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { elToast.hidden = true; }, 2600);
    }

    // Arial glyph advance widths (1/1000 em, ASCII 32-126) adapted from ksanyok/serp-preview (MIT)
    var ARIAL_ASCII = [
      278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,
      556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,
      667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,
      278,278,278,469,556,333,
      556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,
      334,260,334,584
    ];

    function arialUnits(ch) {
      var code = ch.charCodeAt(0);
      if (code >= 32 && code <= 126) return ARIAL_ASCII[code - 32];
      if (ch === "\u2014" || ch === "\u2026") return 1000;
      if (ch === "\u2013") return 556;
      if (ch === "\u2018" || ch === "\u2019") return 222;
      if (ch === "\u201c" || ch === "\u201d") return 333;
      return ch !== ch.toLowerCase() ? 690 : 540;
    }

    function measureArialPx(text, fontPx) {
      var s = String(text || "").replace(/\s+/g, " ").trim();
      var units = 0;
      for (var i = 0; i < s.length; i++) units += arialUnits(s[i]);
      return Math.round((units * fontPx) / 1000);
    }

    function truncateArialPx(text, maxPx, fontPx) {
      var s = String(text || "").replace(/\s+/g, " ").trim();
      var fullW = measureArialPx(s, fontPx);
      if (fullW <= maxPx) return { text: s, truncated: false, width: fullW };
      var ellW = measureArialPx(" \u2026", fontPx);
      var out = "";
      var acc = 0;
      for (var i = 0; i < s.length; i++) {
        var step = (arialUnits(s[i]) * fontPx) / 1000;
        if (acc + step + ellW > maxPx) break;
        out += s[i];
        acc += step;
      }
      var lastSpace = out.lastIndexOf(" ");
      var cut = lastSpace > out.length * 0.6 ? out.slice(0, lastSpace) : out;
      return { text: cut.replace(/[\s,;:.\-\u2013\u2014|]+$/, "") + " \u2026", truncated: true, width: fullW };
    }
    var lastFetchedMeta = null;

    var PRESETS = {
      healthy: {
        title: "MetaCheck — Meta Tag Analyzer, SERP & Live AI SEO",
        desc: "Audit title length, meta descriptions, canonical links, and Open Graph tags in one click. See live Google desktop and mobile previews instantly.",
        url: "https://metacheckpro.com/meta-tag-checklist",
        canonical: "https://metacheckpro.com/meta-tag-checklist",
        h1: "Pre-Publish SEO Meta Tag Checklist",
        ogImage: "https://metacheckpro.com/og-image.png?v=20261218d",
      },
      issues: {
        title: "Best Online Widgets and Tools Store for Small Businesses, Startups, Freelancers & Agencies Worldwide",
        desc: "Welcome to our website.",
        url: "https://example.com/products?ref=promo",
        canonical: "",
        h1: "",
        ogImage: "",
      },
      saas: {
        title: "Browser-Local PRD Structure & Edge-Case Checker | PRDProof",
        desc: "Catch missing PRD sections, auth or payment edge cases, and vague wording locally in your browser before engineering sprint kickoff. Zero uploads.",
        url: "https://prdproof.com/",
        canonical: "https://prdproof.com/",
        h1: "Check PRD structure, edge cases, and vague wording before engineering starts.",
        ogImage: "https://prdproof.com/og-image.png",
      },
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

    function isSafeImageUrl(url) {
      if (!url) return false;
      try {
        var u = new URL(url);
        return u.protocol === "https:" || u.protocol === "http:";
      } catch (e) {
        return false;
      }
    }

    function renderTechBadges() {
      if (!elTechRow) return;
      elTechRow.textContent = "";
      if (!lastFetchedMeta) {
        elTechRow.hidden = true;
        return;
      }
      elTechRow.hidden = false;
      var m = lastFetchedMeta;
      var badges = [];
      var noindex = /\bnoindex\b/i.test(m.robots || "");
      badges.push({
        text: noindex ? "Robots: NOINDEX" : "Robots: " + (m.robots || "index, follow"),
        cls: noindex ? "is-bad" : "is-good",
      });
      badges.push({
        text: m.viewport ? "Viewport: OK" : "Viewport: Missing",
        cls: m.viewport ? "is-good" : "is-warn",
      });
      badges.push({
        text: m.lang ? "Lang: " + m.lang : "Lang: Missing",
        cls: m.lang ? "is-good" : "is-warn",
      });
      badges.push({
        text: m.jsonLdInvalid > 0
          ? "JSON-LD: " + m.jsonLdInvalid + " invalid"
          : m.jsonLdTypes && m.jsonLdTypes.length
            ? "Schema: " + m.jsonLdTypes.slice(0, 3).join(", ")
            : "Schema: None",
        cls: m.jsonLdInvalid > 0 ? "is-bad" : m.jsonLdTypes && m.jsonLdTypes.length ? "is-good" : "",
      });
      badges.push({
        text: "H1:" + (m.h1Count || 0) + " H2:" + (m.h2Count || 0) + " H3:" + (m.h3Count || 0),
        cls: m.h1Count === 1 ? "is-good" : "is-warn",
      });
      if (m.imagesTotal > 0) {
        badges.push({
          text: m.imagesMissingAlt > 0 ? m.imagesMissingAlt + "/" + m.imagesTotal + " imgs missing alt" : "All " + m.imagesTotal + " imgs have alt",
          cls: m.imagesMissingAlt > 0 ? "is-warn" : "is-good",
        });
      }
      badges.forEach(function (b) {
        var span = document.createElement("span");
        span.className = "tech-badge-pill" + (b.cls ? " " + b.cls : "");
        span.textContent = b.text;
        elTechRow.appendChild(span);
      });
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

      if (!title) {
        issues.push("Critical: Missing <title> tag.");
      } else if (title.length >= 40 && title.length <= 60) {
        score += 25;
      } else if (title.length < 40) {
        score += 14;
        issues.push("Title too short (" + title.length + " chars; target 40–60 chars).");
      } else if (title.length <= 75) {
        score += 16;
        issues.push("Title may truncate in Google (" + title.length + " chars; target 40–60).");
      } else {
        score += 10;
        issues.push("Title too long (" + title.length + " chars; trim under 60 chars).");
      }

      if (!desc) {
        issues.push("Critical: Missing meta description tag.");
      } else if (desc.length >= 120 && desc.length <= 160) {
        score += 25;
      } else if (desc.length < 120) {
        score += desc.length >= 60 ? 15 : 8;
        issues.push("Meta description short (" + desc.length + " chars; target 120–160).");
      } else {
        score += desc.length <= 185 ? 16 : 10;
        issues.push("Meta description long (" + desc.length + " chars; keep ≤ 160).");
      }

      if (canon) score += 12;
      else issues.push('Missing self-referencing <link rel="canonical">.');

      if (title) score += 6;
      if (desc) score += 6;
      if (ogImg) score += 6;
      else issues.push("Missing og:image (1200×630 PNG/WebP recommended for social shares).");

      if (h1) score += 10;
      else issues.push("Missing primary <h1> heading.");
      score += 10;

      if (lastFetchedMeta) {
        if (/\bnoindex\b/i.test(lastFetchedMeta.robots || "")) {
          score -= 15;
          issues.unshift('Critical: meta robots contains "noindex" — Google will not index this URL.');
        }
        if (lastFetchedMeta.jsonLdInvalid > 0) {
          score -= 5;
          issues.push("Critical: " + lastFetchedMeta.jsonLdInvalid + " malformed JSON-LD script block(s).");
        }
        if (lastFetchedMeta.h1Count > 1) {
          score -= 4;
          issues.push("Warning: Multiple <h1> headings found (" + lastFetchedMeta.h1Count + ").");
        }
        if (lastFetchedMeta.imagesMissingAlt > 0) {
          score -= Math.min(8, lastFetchedMeta.imagesMissingAlt * 2);
          issues.push("Warning: " + lastFetchedMeta.imagesMissingAlt + " image(s) missing alt text.");
        }
      }

      score = Math.max(0, Math.min(100, Math.round(score)));
      lastScore = score;
      lastIssues = issues.slice();

      var bandClass = score >= 80 ? "band-green" : score >= 50 ? "band-orange" : "band-red";
      elScoreBadge.textContent = String(score);
      elScoreBadge.className = "checker-score-badge score-ring-num tabular " + bandClass;
      if (elScoreRingArc) {
        var circ = 201.06;
        elScoreRingArc.setAttribute("stroke-dashoffset", (circ * (1 - score / 100)).toFixed(2));
        elScoreRingArc.setAttribute("class", "score-ring-arc " + bandClass);
      }
      elScoreStatus.textContent = score >= 80 ? "Healthy Page" : score >= 50 ? "Needs Tuning" : "Critical Gaps";
      elScoreSub.textContent = issues.length ? issues.length + " recommendation(s) found" : "All core title, description, canonical & OG checks pass";

      var maxTitlePx = serpMode === "mobile" ? 560 : 580;
      var maxDescPx = serpMode === "mobile" ? 680 : 920;
      var titleSerp = truncateArialPx(title || "Add a Page Title (40–60 characters)", maxTitlePx, 20);
      var descSerp = truncateArialPx(desc || "Add a meta description (120–160 characters) summarizing what users get on this page.", maxDescPx, 14);
      var titlePx = title ? measureArialPx(title, 20) : 0;
      var descPx = desc ? measureArialPx(desc, 14) : 0;

      var titleState = titlePx >= 280 && titlePx <= maxTitlePx ? "is-good" : titlePx === 0 || titlePx > maxTitlePx + 60 ? "is-bad" : "is-warn";
      var descState = descPx >= 520 && descPx <= maxDescPx ? "is-good" : descPx === 0 || descPx > maxDescPx + 120 ? "is-bad" : "is-warn";

      elTitleCount.textContent = titlePx + " / " + maxTitlePx + " px · " + title.length + " chars";
      elTitleCount.className = "checker-counter tabular " + titleState;
      if (elTitleBar) {
        elTitleBar.style.width = Math.min(100, Math.round((titlePx / maxTitlePx) * 100)) + "%";
        elTitleBar.className = "px-meter-fill " + (titleState === "is-good" ? "" : titleState);
      }

      elDescCount.textContent = descPx + " / " + maxDescPx + " px · " + desc.length + " chars";
      elDescCount.className = "checker-counter tabular " + descState;
      if (elDescBar) {
        elDescBar.style.width = Math.min(100, Math.round((descPx / maxDescPx) * 100)) + "%";
        elDescBar.className = "px-meter-fill " + (descState === "is-good" ? "" : descState);
      }

      var cleanHost = "example.com";
      try { cleanHost = new URL(url).hostname; } catch (e) {}

      elSerpBox.classList.toggle("is-mobile", serpMode === "mobile");
      elSerpCite.textContent = url;
      elSerpTitle.textContent = titleSerp.text;
      elSerpDesc.textContent = descSerp.text;

      // Social preview across 5 platforms (ogee + ogcops platform rules)
      var previewTitle = title || "Page Title";
      var previewDesc = desc || "Social link preview summary.";
      var previewImg = studioPreviewDataUrl || ogImg;
      if (lastFetchedMeta) {
        if (socialPlatform === "x") {
          previewTitle = lastFetchedMeta.twitterTitle || lastFetchedMeta.ogTitle || title || "Page Title";
          previewDesc = lastFetchedMeta.twitterDescription || lastFetchedMeta.ogDescription || desc || "Social link preview summary.";
          previewImg = studioPreviewDataUrl || lastFetchedMeta.twitterImage || ogImg;
        } else if (socialPlatform === "slack" || socialPlatform === "discord") {
          previewTitle = lastFetchedMeta.ogTitle || lastFetchedMeta.twitterTitle || "(Missing og:title — " + (socialPlatform === "discord" ? "Discord" : "Slack") + " skips rich card)";
          previewDesc = lastFetchedMeta.ogDescription || lastFetchedMeta.twitterDescription || "(Missing og:description)";
        } else {
          previewTitle = lastFetchedMeta.ogTitle || title || "Page Title";
          previewDesc = lastFetchedMeta.ogDescription || desc || "Social link preview summary.";
        }
      }
      if (elOgBox) {
        elOgBox.classList.toggle("is-slack", socialPlatform === "slack");
        elOgBox.classList.toggle("is-x", socialPlatform === "x");
        elOgBox.classList.toggle("is-discord", socialPlatform === "discord");
        elOgBox.classList.toggle("is-whatsapp", socialPlatform === "whatsapp");
      }
      var platformPrefix =
        socialPlatform === "x" ? "X.COM · " :
        socialPlatform === "slack" ? "SLACK · " :
        socialPlatform === "discord" ? "DISCORD · " :
        socialPlatform === "whatsapp" ? "WHATSAPP · " : "";
      elOgDomain.textContent = platformPrefix + cleanHost;
      elOgTitle.textContent = trunc(previewTitle, socialPlatform === "whatsapp" ? 65 : socialPlatform === "x" ? 70 : 110);
      elOgDesc.textContent = trunc(previewDesc, socialPlatform === "whatsapp" ? 130 : 200);

      if (elOgImgWrap) {
        elOgImgWrap.textContent = "";
        var imgAllowed = previewImg && (previewImg === studioPreviewDataUrl || isSafeImageUrl(previewImg));
        if (imgAllowed) {
          var img = document.createElement("img");
          img.src = previewImg;
          img.alt = "Open Graph preview image";
          img.referrerPolicy = "no-referrer";
          img.onerror = function () { elOgImgWrap.textContent = "Preview image could not be loaded"; };
          elOgImgWrap.appendChild(img);
        } else {
          elOgImgWrap.textContent = "No og:image set — click Design Free OG Image below";
        }
      }

      renderTechBadges();

      elIssues.textContent = "";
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

      // Save context so "Open in Live AI Audit" carries this exact page summary
      var summary =
        "URL: " + url + "\n" +
        "Score: " + score + "/100\n" +
        "Title (" + title.length + " chars): " + (title || "(missing)") + "\n" +
        "Description (" + desc.length + " chars): " + (desc || "(missing)") + "\n" +
        "Canonical: " + (canon || "(missing)") + "\n" +
        "H1: " + (h1 || "(missing)") + "\n" +
        "OG Image: " + (ogImg || "(missing)") + "\n" +
        (issues.length ? "Issues:\n- " + issues.join("\n- ") : "Issues: None");
      try {
        window.sessionStorage.setItem("metacheck-live-context", JSON.stringify({ url: url, summary: summary }));
        window.localStorage.setItem(draftKey, JSON.stringify({ title: elTitle.value, desc: elDesc.value, url: elUrl.value, canonical: elCanon.value, h1: elH1.value, ogImage: elOgImg.value }));
      } catch (err) {}
    }

    function runLiveUrlScan(rawUrl) {
      if (!rawUrl || !elScanInput) return;
      elScanInput.value = rawUrl;
      studioPreviewDataUrl = "";
      if (elScanBtn) {
        elScanBtn.disabled = true;
        elScanBtn.textContent = "Scanning...";
      }
      if (elScanStatus) {
        elScanStatus.textContent = "Fetching live HTML metadata...";
        elScanStatus.className = "url-scan-status";
      }
      trackEvent("url_scan");

      fetch(API_BASE + "/fetch-meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: rawUrl }),
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, data: d }; });
        })
        .then(function (res) {
          if (!res.ok || !res.data || !res.data.ok) {
            if (elScanStatus) {
              elScanStatus.textContent = (res.data && res.data.error) || "Could not scan that URL.";
              elScanStatus.className = "url-scan-status is-err";
            }
            return;
          }
          var d = res.data;
          lastFetchedMeta = d;
          elTitle.value = d.title || "";
          elDesc.value = d.description || "";
          elUrl.value = d.url || rawUrl;
          elCanon.value = d.canonical || "";
          elH1.value = d.h1 || "";
          elOgImg.value = d.ogImage || "";
          if (elScanStatus) {
            elScanStatus.textContent = "Scanned " + d.url + " (HTTP " + d.status + "). Edit any tag below or design a 1200×630 OG card.";
            elScanStatus.className = "url-scan-status is-good";
          }
          evaluate();
        })
        .catch(function () {
          if (elScanStatus) {
            elScanStatus.textContent = "Network error while scanning URL. Try pasting raw HTML below instead.";
            elScanStatus.className = "url-scan-status is-err";
          }
        })
        .finally(function () {
          if (elScanBtn) {
            elScanBtn.disabled = false;
            elScanBtn.textContent = "Scan Live URL";
          }
        });
    }

    if (elScanForm && elScanInput) {
      elScanForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        runLiveUrlScan(elScanInput.value.trim());
      });
    }

    document.querySelectorAll("[data-live-sample]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        var sampleUrl = chip.getAttribute("data-live-sample") || "";
        if (sampleUrl) runLiveUrlScan(sampleUrl);
      });
    });

    if (elShareBtn) {
      elShareBtn.addEventListener("click", function () {
        var targetUrl = (elUrl && elUrl.value.trim()) || "https://metacheckpro.com/";
        var shareLink = "https://metacheckpro.com/?url=" + encodeURIComponent(targetUrl);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareLink).then(function () {
            showToast("Shareable audit link copied!");
          }, function () {
            showToast(shareLink);
          });
        }
      });
    }

    if (elScorecardBtn) {
      elScorecardBtn.addEventListener("click", function () {
        var c = document.createElement("canvas");
        c.width = 1200;
        c.height = 630;
        var ctx = c.getContext("2d");
        if (!ctx) return;
        var bg = ctx.createLinearGradient(0, 0, 1200, 630);
        bg.addColorStop(0, "#070b14");
        bg.addColorStop(1, "#0f172a");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 1200, 630);
        var glow = ctx.createRadialGradient(240, 140, 20, 240, 140, 480);
        glow.addColorStop(0, lastScore >= 80 ? "rgba(34,197,94,0.28)" : lastScore >= 50 ? "rgba(245,158,11,0.28)" : "rgba(239,68,68,0.28)");
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 1200, 630);

        // Ring gauge
        var cx = 230, cy = 315, r = 120;
        ctx.lineWidth = 22;
        ctx.strokeStyle = "rgba(148,163,184,0.22)";
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = lastScore >= 80 ? "#22c55e" : lastScore >= 50 ? "#f59e0b" : "#ef4444";
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (lastScore / 100));
        ctx.stroke();

        ctx.fillStyle = "#f8fafc";
        ctx.font = "800 84px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(lastScore), cx, cy - 8);
        ctx.fillStyle = "#94a3b8";
        ctx.font = "600 22px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillText("OUT OF 100", cx, cy + 52);

        // Right column details
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "#38bdf8";
        ctx.font = "700 22px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillText("METACHECK SEO & SOCIAL AUDIT", 430, 160);

        var host = "metacheckpro.com";
        try { host = new URL(elUrl.value.trim()).hostname; } catch (e) {}
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 54px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillText(trunc(host, 26), 430, 232);

        ctx.fillStyle = "#cbd5e1";
        ctx.font = "500 26px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillText(trunc((elTitle.value || "").trim() || "Untitled page", 44), 430, 290);

        var summaryLines = lastIssues.length === 0
          ? ["\u2713 Title, description, canonical & Open Graph tags pass"]
          : lastIssues.slice(0, 3).map(function (m) { return "\u2022 " + trunc(m, 54); });
        ctx.fillStyle = lastIssues.length === 0 ? "#4ade80" : "#fbbf24";
        ctx.font = "600 23px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        summaryLines.forEach(function (line, idx) {
          ctx.fillText(line, 430, 360 + idx * 42);
        });

        ctx.fillStyle = "#64748b";
        ctx.font = "600 22px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText("Audited free at https://metacheckpro.com", 430, 545);

        var a = document.createElement("a");
        a.download = "metacheck-score-" + host.replace(/[^a-z0-9.-]/gi, "_") + ".png";
        a.href = c.toDataURL("image/png");
        a.click();
        showToast("Downloaded 1200×630 SEO Score Card PNG!");
      });
    }

    function applyPreset(name) {
      var p = PRESETS[name];
      if (!p) return;
      lastFetchedMeta = null;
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
      btn.addEventListener("click", function () { applyPreset(btn.getAttribute("data-preset")); });
    });

    document.querySelectorAll("[data-social-platform]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        socialPlatform = btn.getAttribute("data-social-platform") || "facebook";
        document.querySelectorAll("[data-social-platform]").forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        evaluate();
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
          lastFetchedMeta = null;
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
        trackEvent("copy_fix");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            elCopyStatus.textContent = "Copied HTML fix!";
          }, function () {
            elCopyStatus.textContent = "Copy manually from box above.";
          });
        }
      });
    }

    if (elLiveAuditLink) {
      elLiveAuditLink.addEventListener("click", function () {
        evaluate();
      });
    }

    var loadedDraft = null;
    try { loadedDraft = JSON.parse(window.localStorage.getItem(draftKey) || "null"); } catch (err) { loadedDraft = null; }
    var queryUrl = "";
    try { queryUrl = new URLSearchParams(window.location.search).get("url") || ""; } catch (e) {}
    if (queryUrl) {
      applyPreset("healthy");
      runLiveUrlScan(queryUrl);
    } else if (loadedDraft && typeof loadedDraft.title === "string") {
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

    // Free 1200x630 Open Graph Image Studio (#og-studio)
    var ogCanvas = document.getElementById("og-studio-canvas");
    var ogEyebrow = document.getElementById("og-studio-eyebrow");
    var ogTitleIn = document.getElementById("og-studio-title");
    var ogSubIn = document.getElementById("og-studio-sub");
    var ogDomainIn = document.getElementById("og-studio-domain");
    var ogAccentIn = document.getElementById("og-studio-accent");
    var ogSyncBtn = document.getElementById("og-sync-btn");
    var ogDownloadBtn = document.getElementById("og-download-btn");
    var ogApplyBtn = document.getElementById("og-apply-preview-btn");
    var ogTemplate = "aurora";

    function wrapCanvasLines(ctx, text, maxWidth, maxLines) {
      var words = String(text || "").trim().split(/\s+/).filter(Boolean);
      var lines = [];
      var cur = "";
      for (var i = 0; i < words.length; i++) {
        var test = cur ? cur + " " + words[i] : words[i];
        if (ctx.measureText(test).width > maxWidth && cur) {
          lines.push(cur);
          cur = words[i];
          if (lines.length >= maxLines - 1) {
            var rest = words.slice(i).join(" ");
            while (rest.length > 3 && ctx.measureText(rest + "\u2026").width > maxWidth) rest = rest.slice(0, -1);
            lines.push(rest + (ctx.measureText(words.slice(i).join(" ")).width > maxWidth ? "\u2026" : ""));
            return lines;
          }
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);
      return lines;
    }

    function roundRectPath(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function renderOgStudio() {
      if (!ogCanvas) return;
      var ctx = ogCanvas.getContext("2d");
      if (!ctx) return;
      var W = 1200, H = 630;
      var eyebrow = (ogEyebrow && ogEyebrow.value.trim()) || "METACHECK";
      var headline = (ogTitleIn && ogTitleIn.value.trim()) || "Your Headline Goes Here";
      var subtitle = (ogSubIn && ogSubIn.value.trim()) || "";
      var domain = (ogDomainIn && ogDomainIn.value.trim()) || "metacheckpro.com";
      var accent = (ogAccentIn && ogAccentIn.value) || "#38bdf8";
      var isLight = ogTemplate === "editorial";

      // Background per template
      if (ogTemplate === "editorial") {
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, 22, H);
      } else if (ogTemplate === "launch") {
        var lg = ctx.createLinearGradient(0, 0, W, H);
        lg.addColorStop(0, "#1e1b4b");
        lg.addColorStop(0.55, "#0f172a");
        lg.addColorStop(1, "#082f49");
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, W, H);
      } else if (ogTemplate === "sunset") {
        var sg = ctx.createLinearGradient(0, 0, W, H);
        sg.addColorStop(0, "#3b0764");
        sg.addColorStop(0.55, "#881337");
        sg.addColorStop(1, "#7c2d12");
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, W, H);
      } else if (ogTemplate === "emerald") {
        var eg = ctx.createLinearGradient(0, 0, W, H);
        eg.addColorStop(0, "#051914");
        eg.addColorStop(1, "#090f1a");
        ctx.fillStyle = eg;
        ctx.fillRect(0, 0, W, H);
      } else {
        var ag = ctx.createLinearGradient(0, 0, W, H);
        ag.addColorStop(0, "#060a14");
        ag.addColorStop(1, "#0f172a");
        ctx.fillStyle = ag;
        ctx.fillRect(0, 0, W, H);
      }

      // Subtle grid + radial glow on dark templates
      if (!isLight) {
        ctx.strokeStyle = "rgba(255,255,255,0.045)";
        ctx.lineWidth = 1;
        for (var gx = 0; gx < W; gx += 48) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
        for (var gy = 0; gy < H; gy += 48) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
        var orb1 = ctx.createRadialGradient(980, 120, 20, 980, 120, 440);
        orb1.addColorStop(0, accent + "55");
        orb1.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = orb1;
        ctx.fillRect(0, 0, W, H);
        var orb2 = ctx.createRadialGradient(180, 560, 10, 180, 560, 360);
        orb2.addColorStop(0, "rgba(34,197,94,0.20)");
        orb2.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = orb2;
        ctx.fillRect(0, 0, W, H);
      }

      // Card frame for Terminal or Launch template
      var padX = 86;
      var topY = 92;
      if (ogTemplate === "terminal") {
        roundRectPath(ctx, 56, 48, W - 112, H - 96, 24);
        ctx.fillStyle = "rgba(15,23,42,0.88)";
        ctx.fill();
        ctx.strokeStyle = "rgba(148,163,184,0.28)";
        ctx.lineWidth = 2;
        ctx.stroke();
        // macOS window dots
        [["#ef4444", 98], ["#f59e0b", 126], ["#22c55e", 154]].forEach(function (dot) {
          ctx.fillStyle = dot[0];
          ctx.beginPath(); ctx.arc(dot[1], 88, 9, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = "#94a3b8";
        ctx.font = "600 20px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText("~/ " + domain, 188, 95);
        padX = 98;
        topY = 152;
      } else if (ogTemplate === "launch") {
        roundRectPath(ctx, 52, 48, W - 104, H - 96, 28);
        ctx.fillStyle = "rgba(15,23,42,0.58)";
        ctx.fill();
        ctx.strokeStyle = accent + "88";
        ctx.lineWidth = 2;
        ctx.stroke();
        padX = 98;
        topY = 108;
      }

      // Eyebrow pill
      ctx.font = "700 22px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
      var pillW = Math.min(540, ctx.measureText(eyebrow.toUpperCase()).width + 44);
      roundRectPath(ctx, padX, topY, pillW, 46, 23);
      ctx.fillStyle = isLight ? accent + "22" : accent + "28";
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = isLight ? "#0f172a" : "#f8fafc";
      ctx.fillText(eyebrow.toUpperCase(), padX + 22, topY + 31);

      // Headline
      ctx.fillStyle = isLight ? "#0f172a" : "#ffffff";
      ctx.font = "800 66px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
      var hLines = wrapCanvasLines(ctx, headline, W - padX * 2, 3);
      var yPos = topY + 122;
      hLines.forEach(function (ln) {
        ctx.fillText(ln, padX, yPos);
        yPos += 78;
      });

      // Subtitle
      if (subtitle) {
        ctx.fillStyle = isLight ? "#475569" : "#cbd5e1";
        ctx.font = "500 30px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        var sLines = wrapCanvasLines(ctx, subtitle, W - padX * 2, 2);
        yPos += 8;
        sLines.forEach(function (ln) {
          ctx.fillText(ln, padX, yPos);
          yPos += 42;
        });
      }

      // Footer bar
      var footY = ogTemplate === "terminal" || ogTemplate === "launch" ? H - 86 : H - 64;
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(padX + 10, footY - 8, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isLight ? "#0f172a" : "#e2e8f0";
      ctx.font = "700 28px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(domain, padX + 32, footY);
    }

    function syncStudioFromScanner() {
      var host = "metacheckpro.com";
      try { host = new URL(elUrl.value.trim()).hostname; } catch (e) {}
      if (ogTitleIn) ogTitleIn.value = (elTitle.value || "").trim() || "Fix Your Meta Tags in One Click";
      if (ogSubIn) ogSubIn.value = (elDesc.value || "").trim() || "";
      if (ogDomainIn) ogDomainIn.value = host;
      renderOgStudio();
    }

    if (ogCanvas) {
      [ogEyebrow, ogTitleIn, ogSubIn, ogDomainIn, ogAccentIn].forEach(function (el) {
        if (el) el.addEventListener("input", renderOgStudio);
      });
      document.querySelectorAll("[data-og-tpl]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          ogTemplate = btn.getAttribute("data-og-tpl") || "aurora";
          document.querySelectorAll("[data-og-tpl]").forEach(function (b) {
            b.setAttribute("aria-pressed", b === btn ? "true" : "false");
          });
          renderOgStudio();
        });
      });
      document.querySelectorAll("[data-og-color]").forEach(function (sw) {
        sw.addEventListener("click", function () {
          if (ogAccentIn) ogAccentIn.value = sw.getAttribute("data-og-color") || "#38bdf8";
          renderOgStudio();
        });
      });
      if (ogSyncBtn) {
        ogSyncBtn.addEventListener("click", function () {
          syncStudioFromScanner();
          showToast("Synced title, description & domain from URL Scanner!");
        });
      }
      if (elOpenStudioBtn) {
        elOpenStudioBtn.addEventListener("click", function () {
          syncStudioFromScanner();
          var studioEl = document.getElementById("og-studio");
          if (studioEl) studioEl.scrollIntoView({ behavior: "smooth" });
        });
      }
      if (ogDownloadBtn) {
        ogDownloadBtn.addEventListener("click", function () {
          renderOgStudio();
          var a = document.createElement("a");
          var slug = ((ogDomainIn && ogDomainIn.value.trim()) || "og-image").replace(/[^a-z0-9.-]/gi, "_");
          a.download = "og-image-" + slug + "-1200x630.png";
          a.href = ogCanvas.toDataURL("image/png");
          a.click();
          showToast("Downloaded 1200×630 OG Image PNG!");
        });
      }
      if (ogApplyBtn) {
        ogApplyBtn.addEventListener("click", function () {
          renderOgStudio();
          studioPreviewDataUrl = ogCanvas.toDataURL("image/png");
          evaluate();
          if (elOgBox) elOgBox.scrollIntoView({ behavior: "smooth", block: "center" });
          showToast("Live preview updated across all 5 social cards!");
        });
      }

      var ogHostedCodeEl = document.getElementById("og-hosted-code");
      var ogCopyHostedBtn = document.getElementById("og-copy-hosted-btn");
      function updateHostedOgSnippet() {
        if (!ogHostedCodeEl) return;
        var t = (ogTitleIn && ogTitleIn.value.trim()) || "Your Page Title";
        var s = (ogSubIn && ogSubIn.value.trim()) || "MetaCheck Pro dynamic OG card";
        var d = (ogDomainIn && ogDomainIn.value.trim()) || "yourdomain.com";
        var c = ((ogAccentIn && ogAccentIn.value) || "#38bdf8").replace(/^#/, "");
        var savedProKey = "";
        try { savedProKey = window.localStorage.getItem("metacheck-live-license-v1") || ""; } catch (e) {}
        var keyParam = savedProKey ? savedProKey : "YOUR_PRO_KEY";
        var ogUrl = API_BASE + "/v1/og?title=" + encodeURIComponent(t) + "&sub=" + encodeURIComponent(s) + "&domain=" + encodeURIComponent(d) + "&accent=" + encodeURIComponent(c) + "&key=" + encodeURIComponent(keyParam);
        ogHostedCodeEl.textContent = '<meta property="og:image" content="' + ogUrl + '">';
      }
      [ogTitleIn, ogSubIn, ogDomainIn, ogAccentIn].forEach(function (el) {
        if (el) el.addEventListener("input", updateHostedOgSnippet);
      });
      if (ogCopyHostedBtn && ogHostedCodeEl) {
        ogCopyHostedBtn.addEventListener("click", function () {
          var txt = ogHostedCodeEl.textContent || "";
          if (navigator.clipboard && txt) {
            navigator.clipboard.writeText(txt).then(function () {
              showToast("Copied Hosted Dynamic OG tag!");
            }).catch(function () {});
          }
        });
      }
      updateHostedOgSnippet();
      renderOgStudio();
    }

    // 1-Click AI Rewrite (Pro) inside #live-checker
    var aiRewriteBtn = document.getElementById("mc-ai-rewrite-btn");
    var aiRewriteBox = document.getElementById("mc-ai-rewrite-box");
    var aiRewriteStatus = document.getElementById("mc-ai-rewrite-status");
    var aiKeyGate = document.getElementById("mc-ai-key-gate");
    var aiKeyInput = document.getElementById("mc-pro-key-input");
    var aiKeySaveBtn = document.getElementById("mc-pro-key-save");
    var aiOptionsEl = document.getElementById("mc-ai-options");

    function runAiRewrite(key) {
      if (!aiRewriteBox || !aiRewriteStatus || !aiOptionsEl) return;
      aiRewriteBox.hidden = false;
      if (!key) {
        if (aiKeyGate) aiKeyGate.hidden = false;
        aiRewriteStatus.textContent = "Paste your Pro key or unlock Pro ($29/mo) to generate 3 high-CTR rewrites.";
        return;
      }
      if (aiKeyGate) aiKeyGate.hidden = true;
      aiRewriteStatus.textContent = "Generating 3 high-CTR options...";
      if (aiRewriteBtn) aiRewriteBtn.disabled = true;

      fetch(API_BASE + "/ai-rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          licenseKey: key,
          title: elTitle ? elTitle.value.trim() : "",
          description: elDesc ? elDesc.value.trim() : "",
          url: elUrl ? elUrl.value.trim() : "",
          h1: elH1 ? elH1.value.trim() : "",
        }),
      })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, data: d }; }); })
        .then(function (res) {
          if (!res.ok || !res.data || !res.data.ok) {
            if (aiKeyGate) aiKeyGate.hidden = false;
            aiRewriteStatus.textContent = (res.data && res.data.error) || "Could not verify Pro license key.";
            return;
          }
          trackEvent("ai_rewrite");
          aiRewriteStatus.textContent = "Click Apply to test any option in your live SERP preview.";
          aiOptionsEl.textContent = "";
          (res.data.options || []).forEach(function (opt) {
            var card = document.createElement("div");
            card.className = "ai-option-card";
            var top = document.createElement("div");
            top.className = "ai-option-top";
            var angle = document.createElement("span");
            angle.className = "ai-option-angle";
            angle.textContent = opt.angle + " · " + opt.title.length + " / " + opt.description.length + " chars";
            var applyBtn = document.createElement("button");
            applyBtn.type = "button";
            applyBtn.className = "mini-action-btn is-accent";
            applyBtn.textContent = "Apply to Preview";
            applyBtn.addEventListener("click", function () {
              if (elTitle) elTitle.value = opt.title;
              if (elDesc) elDesc.value = opt.description;
              evaluate();
              showToast("Applied AI rewrite to SERP & social previews!");
            });
            top.appendChild(angle);
            top.appendChild(applyBtn);
            var tEl = document.createElement("div");
            tEl.style.fontWeight = "700";
            tEl.style.fontSize = "0.9rem";
            tEl.textContent = opt.title;
            var dEl = document.createElement("div");
            dEl.style.fontSize = "0.84rem";
            dEl.style.color = "var(--text-muted)";
            dEl.style.marginTop = "0.2rem";
            dEl.textContent = opt.description;
            card.appendChild(top);
            card.appendChild(tEl);
            card.appendChild(dEl);
            aiOptionsEl.appendChild(card);
          });
        })
        .catch(function () {
          aiRewriteStatus.textContent = "Network error generating rewrites. Please try again.";
        })
        .finally(function () {
          if (aiRewriteBtn) aiRewriteBtn.disabled = false;
        });
    }

    if (aiRewriteBtn) {
      aiRewriteBtn.addEventListener("click", function () {
        var key = "";
        try { key = window.localStorage.getItem("metacheck-live-license-v1") || ""; } catch (e) {}
        runAiRewrite(key);
      });
    }
    if (aiKeySaveBtn && aiKeyInput) {
      aiKeySaveBtn.addEventListener("click", function () {
        var key = aiKeyInput.value.trim();
        if (!key) return;
        try { window.localStorage.setItem("metacheck-live-license-v1", key); } catch (e) {}
        if (typeof updateHostedOgSnippet === "function") updateHostedOgSnippet();
        runAiRewrite(key);
      });
    }
  }

  // Smart Chrome/Edge extension CTA detection (mirrors kblimit.com pattern)
  var CHROME_EXT_URL = "https://chromewebstore.google.com/detail/metacheck-%E2%80%94-meta-tag-anal/ibjigenmllofbjhmddgbpfpfbmclilpj";
  var EDGE_EXT_URL = "https://microsoftedge.microsoft.com/addons/detail/hghhmjakmlkloelgdfgafadobkelmpop";
  var EDGE_ICON_SVG = '<svg class="extension-brand-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">'
    + '<defs>'
    + '<linearGradient id="mc-edge-l" x1="4" y1="16" x2="21" y2="16" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#0C59A4"/><stop offset="100%" stop-color="#114A8B"/></linearGradient>'
    + '<linearGradient id="mc-edge-m" x1="3" y1="8" x2="15" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#0078D4"/><stop offset="60%" stop-color="#1A9CEB"/><stop offset="100%" stop-color="#35C1F1"/></linearGradient>'
    + '<linearGradient id="mc-edge-t" x1="4" y1="3" x2="21" y2="14" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#35C1F1"/><stop offset="50%" stop-color="#1AD2A3"/><stop offset="100%" stop-color="#5BE27F"/></linearGradient>'
    + '</defs>'
    + '<path d="M19.9 16.4c-.9.5-2.1.8-3.4.8-3.8 0-6.8-2.4-6.8-5.5 0-1.1.5-2.2 1.4-2.9-3.6.2-5.4 3.4-5.4 6.7 0 4.3 3.4 7.5 7.7 7.5 3.4 0 6.2-1.8 7.6-4.7.2-.5-.2-1.1-.7-1.4-.1-.1-.2-.3-.4-.5Z" fill="url(#mc-edge-l)"/>'
    + '<path d="M11.1 8.8c-1.8 1.2-2.7 3.2-2.5 5.3.2 2.9 2.7 5.2 6.1 5.6-3.7 1.3-8.1-.1-10.3-3.5-1.6-2.4-1.8-5.6-.5-8.2C5.4 4.8 8.7 2.8 12.3 3c-2.6 1.1-3.3 4.3-1.2 5.8Z" fill="url(#mc-edge-m)"/>'
    + '<path d="M12.2 1.5C6.8 1.5 2.4 5.5 1.8 10.8c1-2.7 3.7-4.5 6.8-4.5 3.1 0 5.3 1.7 5.3 4.1 0 1.4-.9 2.4-2.2 2.8 2.1.7 5 .6 7.3-.4 1.8-.8 3-2.3 3-4.2C22 4.4 17.6 1.5 12.2 1.5Z" fill="url(#mc-edge-t)"/>'
    + '</svg>';

  var isEdge = /Edg\//.test(navigator.userAgent || "");
  document.querySelectorAll("[data-smart-ext-cta]").forEach(function (el) {
    if (isEdge) {
      el.setAttribute("href", EDGE_EXT_URL);
      el.setAttribute("data-browser", "edge");
      var label = el.querySelector("[data-ext-label]");
      if (label) label.textContent = el.getAttribute("data-edge-label") || "Add to Edge";
      var oldSvg = el.querySelector("svg");
      if (oldSvg) oldSvg.outerHTML = EDGE_ICON_SVG;
    } else {
      el.setAttribute("data-browser", "chrome");
    }
    el.addEventListener("click", function () {
      trackEvent("ext_install_click");
    });
  });
  var altLink = document.getElementById("hero-alt-store-link");
  if (altLink && isEdge) {
    altLink.setAttribute("href", CHROME_EXT_URL);
    altLink.textContent = "Also on Chrome";
  }

  // Register lightweight PWA offline Service Worker
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js").catch(function () {});
    });
  }
})();
