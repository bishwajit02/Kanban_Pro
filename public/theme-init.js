// Apply the saved theme before first paint to avoid a light/dark flash.
// Loaded as a blocking script from index.html (kept external so the CSP needs no inline-script hash).
(function () {
  try {
    var t = localStorage.getItem("kp-theme") || "system";
    var dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    if (dark) document.documentElement.classList.add("dark");
  } catch {
    // Storage blocked (private mode): fall back to the light theme.
  }
})();
