/* Live preview in Appearance → Customize. */
(function (api) {
  "use strict";
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function text(setting, selector, html) {
    api(setting, function (v) {
      v.bind(function (to) {
        document.querySelectorAll(selector).forEach(function (el) {
          if (html) el.innerHTML = html(to); else el.textContent = to;
          el.hidden = !String(to).trim();
        });
      });
    });
  }
  text("brand_name", ".pst-brand-name", function (to) { return esc(to).replace(/&amp;/g, '<span class="pst-amp">&amp;</span>'); });
  text("brand_sub", ".pst-brand-sub");
  text("hero_line1", "[data-pst-line1]");
  text("hero_line2", "[data-pst-line2]");
  text("hero_text", "[data-pst-intro]");
  text("tiles_heading", "[data-pst-tiles-heading]");
  text("footer_note", "[data-pst-note]");
  text("staff_label", "[data-pst-staff]");
  text("copyright", "[data-pst-copy]", function (to) { return esc(to.replace("{year}", new Date().getFullYear())); });

  var vars = {
    color_ink: "--pst-ink", color_soft: "--pst-soft", color_primary: "--pst-primary", color_accent: "--pst-accent",
    color_bg: "--pst-bg", color_success: "--pst-mint"
  };
  Object.keys(vars).forEach(function (k) {
    api(k, function (v) { v.bind(function (to) { document.documentElement.style.setProperty(vars[k], to); }); });
  });
  var px = { font_size: "--pst-base", container_width: "--pst-max", radius: "--pst-radius" };
  Object.keys(px).forEach(function (k) {
    api(k, function (v) { v.bind(function (to) { document.documentElement.style.setProperty(px[k], parseInt(to, 10) + "px"); }); });
  });
})(wp.customize);
