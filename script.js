(function () {
  var storageKey = "metacheck-theme";
  var root = document.documentElement;
  var toggleBtn = document.getElementById("theme-toggle");
  var toggleLabel = document.getElementById("theme-toggle-label");
  var sunIcon = document.getElementById("icon-sun");
  var moonIcon = document.getElementById("icon-moon");

  function applyTheme(isLight) {
    if (isLight) {
      root.classList.add("light-mode");
    } else {
      root.classList.remove("light-mode");
    }

    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", isLight ? "true" : "false");
      toggleBtn.setAttribute(
        "aria-label",
        isLight ? "Switch to dark mode" : "Switch to light mode"
      );
    }

    if (toggleLabel) {
      toggleLabel.textContent = isLight ? "Dark" : "Light";
    }

    if (sunIcon && moonIcon) {
      sunIcon.style.display = isLight ? "none" : "inline-block";
      moonIcon.style.display = isLight ? "inline-block" : "none";
    }
  }

  var saved = null;
  try {
    saved = window.localStorage.getItem(storageKey);
  } catch (err) {
    saved = null;
  }

  applyTheme(saved === "light");

  if (toggleBtn) {
    toggleBtn.addEventListener("click", function () {
      var nextIsLight = !root.classList.contains("light-mode");
      applyTheme(nextIsLight);
      try {
        window.localStorage.setItem(storageKey, nextIsLight ? "light" : "dark");
      } catch (err) {
        // Ignore storage errors in restricted browsing modes.
      }
    });
  }
})();
