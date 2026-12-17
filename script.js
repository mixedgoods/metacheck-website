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
      if (navigator.sendBeacon) {
        var blob = new Blob([payload], { type: "application/json" });
        navigator.sendBeacon(API_BASE + "/event", blob);
      } else {
        fetch(API_BASE + "/event", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        }).catch(function () {});
      }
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
                : "You're in! We'll email you first when Pro checkout & the Chrome extension go live.";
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
    var elScoreStatus = document.getElementById("mc-score-status");
    var elScoreSub = document.getElementById("mc-score-sub");
    var elTitleCount = document.getElementById("mc-title-count");
    var elDescCount = document.getElementById("mc-desc-count");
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
    var lastFetchedMeta = null;

    var PRESETS = {
      healthy: {
        title: "MetaCheck — Meta Tag Analyzer, SERP & Live AI SEO",
        desc: "Audit title length, meta descriptions, canonical links, and Open Graph tags in one click. See live Google desktop and mobile previews instantly.",
        url: "https://metacheckpro.com/meta-tag-checklist",
        canonical: "https://metacheckpro.com/meta-tag-checklist",
        h1: "Pre-Publish SEO Meta Tag Checklist",
        ogImage: "https://metacheckpro.com/og-image.png",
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

      // Social preview per platform (ogee fallback rule: Slack/Discord require explicit OG/Twitter tags)
      var previewTitle = title || "Page Title";
      var previewDesc = desc || "Social link preview summary.";
      var previewImg = ogImg;
      if (lastFetchedMeta) {
        if (socialPlatform === "x") {
          previewTitle = lastFetchedMeta.twitterTitle || lastFetchedMeta.ogTitle || title || "Page Title";
          previewDesc = lastFetchedMeta.twitterDescription || lastFetchedMeta.ogDescription || desc || "Social link preview summary.";
          previewImg = lastFetchedMeta.twitterImage || ogImg;
        } else if (socialPlatform === "slack") {
          previewTitle = lastFetchedMeta.ogTitle || lastFetchedMeta.twitterTitle || "(Slack/Discord: missing og:title — no rich card)";
          previewDesc = lastFetchedMeta.ogDescription || lastFetchedMeta.twitterDescription || "(Missing og:description)";
        } else {
          previewTitle = lastFetchedMeta.ogTitle || title || "Page Title";
          previewDesc = lastFetchedMeta.ogDescription || desc || "Social link preview summary.";
        }
      }
      if (elOgBox) elOgBox.classList.toggle("is-slack", socialPlatform === "slack");
      elOgDomain.textContent = (socialPlatform === "x" ? "X.COM · " : socialPlatform === "slack" ? "SLACK / DISCORD · " : "") + cleanHost;
      elOgTitle.textContent = previewTitle;
      elOgDesc.textContent = previewDesc;

      if (elOgImgWrap) {
        elOgImgWrap.textContent = "";
        if (isSafeImageUrl(previewImg)) {
          var img = document.createElement("img");
          img.src = previewImg;
          img.alt = "Open Graph preview image";
          img.referrerPolicy = "no-referrer";
          img.onerror = function () { elOgImgWrap.textContent = "Preview image could not be loaded"; };
          elOgImgWrap.appendChild(img);
        } else {
          elOgImgWrap.textContent = "No og:image set (1200×630 recommended)";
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

    if (elScanForm && elScanInput) {
      elScanForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var rawUrl = elScanInput.value.trim();
        if (!rawUrl) return;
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
              elScanStatus.textContent = "Scanned " + d.url + " (HTTP " + d.status + "). Edit any tag below or start a Live AI Audit.";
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
