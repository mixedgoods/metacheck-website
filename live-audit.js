(function () {
  var API_BASE = "https://metacheck-api.shawnmontgomery970.workers.dev";
  var KEY_STORAGE = "metacheck-live-license-v1";

  var elUrlForm = document.getElementById("la-url-form");
  var elUrlInput = document.getElementById("la-url");
  var elUrlBtn = document.getElementById("la-url-btn");
  var elUrlStatus = document.getElementById("la-url-status");
  var elContextBox = document.getElementById("la-context");
  var elLicenseInput = document.getElementById("la-license");
  var elVerifyBtn = document.getElementById("la-verify-btn");
  var elLicenseStatus = document.getElementById("la-license-status");
  var elModelSelect = document.getElementById("la-model");
  var elConsent = document.getElementById("la-consent");
  var elStartBtn = document.getElementById("la-start-btn");
  var elStopBtn = document.getElementById("la-stop-btn");
  var elMuteBtn = document.getElementById("la-mute-btn");
  var elScreenBtn = document.getElementById("la-screen-btn");
  var elStatus = document.getElementById("la-status");
  var elTimer = document.getElementById("la-timer");
  var elCaptions = document.getElementById("la-captions");
  var elTextForm = document.getElementById("la-text-form");
  var elTextInput = document.getElementById("la-text-input");
  var elTextBtn = document.getElementById("la-text-btn");
  var elAudio = document.getElementById("la-audio");
  var elSuggestedWrap = document.getElementById("la-suggested-wrap");
  var elSuggestedCode = document.getElementById("la-suggested-code");
  var elSuggestedMeta = document.getElementById("la-suggested-meta");
  var elCopySuggested = document.getElementById("la-copy-suggested");

  var coach = null;
  var isConnected = false;

  function formatTimer(sec) {
    var s = Math.max(0, Math.floor(sec || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
  }

  function escapeAttr(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function setStatus(text, cls) {
    if (!elStatus) return;
    elStatus.textContent = text;
    elStatus.className = "url-scan-status" + (cls ? " " + cls : "");
  }

  function setControls(connected) {
    isConnected = connected;
    if (elStartBtn) elStartBtn.hidden = connected;
    if (elStopBtn) elStopBtn.hidden = !connected;
    if (elMuteBtn) elMuteBtn.disabled = !connected;
    if (elScreenBtn) elScreenBtn.disabled = !connected;
    var isDuplex = elModelSelect && elModelSelect.value === "gemini-live-duplex-1";
    if (elTextInput) elTextInput.disabled = !connected || isDuplex;
    if (elTextBtn) elTextBtn.disabled = !connected || isDuplex;
    if (!connected) {
      if (elMuteBtn) elMuteBtn.textContent = "Mute Mic";
      if (elScreenBtn) elScreenBtn.textContent = "Share Tab / Screen";
      if (elTimer) elTimer.textContent = "05:00";
    }
  }

  function renderCaptions(rows) {
    if (!elCaptions) return;
    elCaptions.textContent = "";
    if (!rows || rows.length === 0) {
      var p = document.createElement("div");
      p.style.color = "var(--text-muted)";
      p.style.fontSize = "0.88rem";
      p.textContent = "Live captions will appear here as you and MetaCheck Live Coach speak.";
      elCaptions.appendChild(p);
      return;
    }
    rows.forEach(function (r) {
      var div = document.createElement("div");
      div.className = "caption-row";
      var badge = document.createElement("span");
      badge.className = "caption-source" + (r.source === "Coach" ? " is-coach" : "");
      badge.textContent = r.source;
      div.appendChild(badge);
      if (r.text) {
        div.appendChild(document.createTextNode(r.text + (r.interim ? " " : "")));
      }
      if (r.interim) {
        var em = document.createElement("span");
        em.className = "caption-interim";
        em.textContent = r.interim;
        div.appendChild(em);
      }
      elCaptions.appendChild(div);
    });
  }

  function renderSuggestedTags(data) {
    if (!elSuggestedWrap || !elSuggestedCode) return;
    var title = (data && data.title ? data.title : "").trim();
    var desc = (data && data.description ? data.description : "").trim();
    var html =
      "<title>" + title.replace(/</g, "&lt;") + "</title>\n" +
      '<meta name="description" content="' + escapeAttr(desc) + '">\n' +
      '<meta property="og:title" content="' + escapeAttr(title) + '">\n' +
      '<meta property="og:description" content="' + escapeAttr(desc) + '">';
    elSuggestedCode.textContent = html;
    if (elSuggestedMeta) {
      elSuggestedMeta.textContent = "Title: " + title.length + " chars · Description: " + desc.length + " chars";
    }
    elSuggestedWrap.hidden = false;
  }

  // Pre-load saved context from homepage checker & saved license key
  try {
    var ctx = JSON.parse(window.sessionStorage.getItem("metacheck-live-context") || "null");
    if (ctx && ctx.summary && elContextBox) {
      elContextBox.value = ctx.summary;
      if (ctx.url && elUrlInput) elUrlInput.value = ctx.url;
    }
    var savedKey = window.localStorage.getItem(KEY_STORAGE) || "";
    if (savedKey && elLicenseInput) elLicenseInput.value = savedKey;
  } catch (e) {}

  // Auto-claim license key after Stripe Checkout redirect (?checkout=success&session_id=...)
  (function claimStripeReturn() {
    var params = new URLSearchParams(window.location.search);
    var sessionId = params.get("session_id");
    if (params.get("checkout") !== "success" || !sessionId) return;
    if (elLicenseStatus) {
      elLicenseStatus.textContent = "Confirming your Stripe checkout and activating your license key...";
      elLicenseStatus.className = "url-scan-status";
    }
    fetch(API_BASE + "/claim-checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: sessionId }),
    })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (data) {
        if (data && data.ok && data.licenseKey) {
          if (elLicenseInput) elLicenseInput.value = data.licenseKey;
          try { window.localStorage.setItem(KEY_STORAGE, data.licenseKey); } catch (e) {}
          if (elLicenseStatus) {
            var label = data.tier === "agency" ? "Agency" : "Pro";
            elLicenseStatus.textContent = "Payment confirmed! Your " + label + " key is saved (" + data.licenseKey + ") — paste it into the Chrome/Edge extension too.";
            elLicenseStatus.className = "url-scan-status is-good";
          }
          if (window.history && window.history.replaceState) {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        } else if (elLicenseStatus) {
          elLicenseStatus.textContent = (data && data.error) || "Payment received — refresh in a few seconds or check your email for your license key.";
          elLicenseStatus.className = "url-scan-status is-err";
        }
      })
      .catch(function () {
        if (elLicenseStatus) {
          elLicenseStatus.textContent = "Could not reach license server. Refresh in a moment or email hello@metacheckpro.com.";
          elLicenseStatus.className = "url-scan-status is-err";
        }
      });
  })();

  // Load URL into Audit Context
  if (elUrlForm && elUrlInput) {
    elUrlForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var raw = elUrlInput.value.trim();
      if (!raw) return;
      if (elUrlBtn) { elUrlBtn.disabled = true; elUrlBtn.textContent = "Loading..."; }
      if (elUrlStatus) { elUrlStatus.textContent = "Fetching live SEO metadata..."; elUrlStatus.className = "url-scan-status"; }

      fetch(API_BASE + "/fetch-meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: raw }),
      })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, data: d }; }); })
        .then(function (res) {
          if (!res.ok || !res.data || !res.data.ok) {
            if (elUrlStatus) {
              elUrlStatus.textContent = (res.data && res.data.error) || "Could not load that URL.";
              elUrlStatus.className = "url-scan-status is-err";
            }
            return;
          }
          var d = res.data;
          var lines = [
            "URL: " + d.url + " (HTTP " + d.status + ")",
            "Title (" + (d.title || "").length + " chars): " + (d.title || "(missing)"),
            "Description (" + (d.description || "").length + " chars): " + (d.description || "(missing)"),
            "Canonical: " + (d.canonical || "(missing)"),
            "Robots: " + (d.robots || "(default index, follow)"),
            "Viewport: " + (d.viewport || "(missing)") + " | Lang: " + (d.lang || "(missing)"),
            "Primary H1: " + (d.h1 || "(missing)") + " (H1=" + d.h1Count + ", H2=" + d.h2Count + ", H3=" + d.h3Count + ")",
            "OG Title: " + (d.ogTitle || "(missing)") + " | OG Image: " + (d.ogImage || "(missing)"),
            "Twitter Card: " + (d.twitterCard || "(missing)"),
            "JSON-LD Types: " + (d.jsonLdTypes && d.jsonLdTypes.length ? d.jsonLdTypes.join(", ") : "none") + (d.jsonLdInvalid ? " (" + d.jsonLdInvalid + " invalid)" : ""),
            "Images: " + d.imagesTotal + " total, " + d.imagesMissingAlt + " missing alt",
          ];
          if (elContextBox) elContextBox.value = lines.join("\n");
          if (elUrlStatus) {
            elUrlStatus.textContent = "Loaded metadata for " + d.url + " — ready for live voice coaching.";
            elUrlStatus.className = "url-scan-status is-good";
          }
        })
        .catch(function () {
          if (elUrlStatus) {
            elUrlStatus.textContent = "Network error loading URL.";
            elUrlStatus.className = "url-scan-status is-err";
          }
        })
        .finally(function () {
          if (elUrlBtn) { elUrlBtn.disabled = false; elUrlBtn.textContent = "Load Page Context"; }
        });
    });
  }

  // Verify License Key
  if (elVerifyBtn && elLicenseInput) {
    elVerifyBtn.addEventListener("click", function () {
      var key = elLicenseInput.value.trim();
      if (!key) {
        if (elLicenseStatus) { elLicenseStatus.textContent = "Paste a Pro or Agency license key first."; elLicenseStatus.className = "url-scan-status is-err"; }
        return;
      }
      elVerifyBtn.disabled = true;
      elVerifyBtn.textContent = "Checking...";
      fetch(API_BASE + "/validate-license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ licenseKey: key }),
      })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (data) {
          if (data && data.active) {
            try { window.localStorage.setItem(KEY_STORAGE, key); } catch (e) {}
            if (elLicenseStatus) {
              elLicenseStatus.textContent = "Active " + String(data.tier || "pro").toUpperCase() + " license verified!";
              elLicenseStatus.className = "url-scan-status is-good";
            }
          } else if (elLicenseStatus) {
            elLicenseStatus.textContent = "License key not active. Get Pro/Agency or join early access below.";
            elLicenseStatus.className = "url-scan-status is-err";
          }
        })
        .catch(function () {
          if (elLicenseStatus) { elLicenseStatus.textContent = "Could not reach license server."; elLicenseStatus.className = "url-scan-status is-err"; }
        })
        .finally(function () {
          elVerifyBtn.disabled = false;
          elVerifyBtn.textContent = "Verify Key";
        });
    });
  }

  // Start Live Session
  if (elStartBtn) {
    elStartBtn.addEventListener("click", function () {
      var key = elLicenseInput ? elLicenseInput.value.trim() : "";
      if (!key) {
        setStatus("Enter an active Pro or Agency license key first (or join early access below).", "is-err");
        return;
      }
      if (elConsent && !elConsent.checked) {
        setStatus("Please confirm the live audio/screen session consent checkbox before starting.", "is-err");
        return;
      }
      if (typeof window.MetaCheckLiveCoach !== "function") {
        setStatus("Live AI Coach module is still loading. Wait a moment and click Start again.", "is-err");
        return;
      }

      try { window.localStorage.setItem(KEY_STORAGE, key); } catch (e) {}
      elStartBtn.disabled = true;
      setStatus("Connecting over WebRTC...", "");

      coach = new window.MetaCheckLiveCoach({
        onStatus: function (msg) { setStatus(msg, ""); },
        onConnected: function (info) {
          setControls(true);
          if (elTimer) elTimer.textContent = formatTimer(info.maxSeconds);
          setStatus("Connected (" + info.model + ") — speak naturally or click Share Tab / Screen.", "is-good");
          try {
            fetch(API_BASE + "/event", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ event: "live_audit_start", path: "/live-audit" }),
            }).catch(function () {});
          } catch (e) {}
        },
        onTimer: function (left) {
          if (elTimer) elTimer.textContent = formatTimer(left);
        },
        onCaptions: function (rows) { renderCaptions(rows); },
        onScreenState: function (sharing) {
          if (elScreenBtn) elScreenBtn.textContent = sharing ? "Stop Screen Share" : "Share Tab / Screen";
        },
        onSuggestedMeta: function (data) { renderSuggestedTags(data); },
        onError: function (msg) { setStatus("Live session notice: " + msg, "is-err"); },
        onDisconnected: function () {
          setControls(false);
          elStartBtn.disabled = false;
          setStatus("Session ended cleanly.", "");
        },
      });

      coach
        .connect({
          licenseKey: key,
          model: elModelSelect ? elModelSelect.value : "gemini-live-1",
          auditSummary: elContextBox ? elContextBox.value : "",
          audioElement: elAudio,
        })
        .catch(function (err) {
          setControls(false);
          elStartBtn.disabled = false;
          setStatus((err && err.message) || "Could not start live session.", "is-err");
        });
    });
  }

  if (elStopBtn) {
    elStopBtn.addEventListener("click", function () {
      if (coach) coach.stop();
    });
  }

  if (elMuteBtn) {
    elMuteBtn.addEventListener("click", function () {
      if (!coach || !isConnected) return;
      var muted = coach.setMuted(!coach.muted);
      elMuteBtn.textContent = muted ? "Unmute Mic" : "Mute Mic";
    });
  }

  if (elScreenBtn) {
    elScreenBtn.addEventListener("click", function () {
      if (!coach || !isConnected) return;
      coach.toggleScreenShare().catch(function (err) {
        setStatus((err && err.message) || "Screen share cancelled or denied.", "is-err");
      });
    });
  }

  if (elTextForm && elTextInput) {
    elTextForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!coach || !isConnected) return;
      var text = elTextInput.value.trim();
      if (!text) return;
      elTextInput.value = "";
      coach.sendText(text).catch(function (err) {
        setStatus((err && err.message) || "Could not send text message.", "is-err");
      });
    });
  }

  if (elCopySuggested && elSuggestedCode) {
    elCopySuggested.addEventListener("click", function () {
      var text = elSuggestedCode.textContent || "";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          elCopySuggested.textContent = "Copied HTML!";
          setTimeout(function () { elCopySuggested.textContent = "Copy Rewritten Tags"; }, 1500);
        });
      }
    });
  }

  window.addEventListener("beforeunload", function () {
    if (coach && isConnected) coach.stop();
  });

  setControls(false);
  renderCaptions([]);
})();
