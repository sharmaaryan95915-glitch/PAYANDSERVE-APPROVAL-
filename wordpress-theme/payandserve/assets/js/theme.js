/* Pay&Serve theme: live clock and mobile menu. */
(function () {
  "use strict";
  var cfg = window.PST || {};

  // Live clock (same format as the website: "10:42 AM" and "Saturday, 26 December · IST").
  var box = document.querySelector("[data-pst-clock]");
  if (box) {
    var tz = cfg.timezone || "Asia/Kolkata";
    var mk = function (o) { try { return new Intl.DateTimeFormat("en-IN", Object.assign({ timeZone: tz }, o)); } catch (e) { return new Intl.DateTimeFormat("en-IN", o); } };
    var fTime = mk({ hour: "2-digit", minute: "2-digit", hour12: true });
    var fDate = mk({ weekday: "long", day: "numeric", month: "long" });
    var zone = "";
    try {
      var p = mk({ timeZoneName: "short" }).formatToParts(new Date()).filter(function (x) { return x.type === "timeZoneName"; })[0];
      zone = p ? p.value : "";
    } catch (e) {}
    if (tz === "Asia/Kolkata" || zone === "GMT+5:30") zone = "IST";
    var hm = box.querySelector("[data-pst-hm]"), ap = box.querySelector("[data-pst-ampm]");
    var dt = box.querySelector("[data-pst-date]"), tzEl = box.querySelector("[data-pst-tz]");
    var tick = function () {
      var now = new Date();
      var parts = fTime.format(now).toUpperCase().split(" ");
      hm.textContent = parts[0];
      ap.textContent = parts[1] || "";
      dt.textContent = fDate.format(now);
      tzEl.textContent = zone;
    };
    tick();
    setInterval(tick, 1000);
  }

  // Mobile menu.
  var toggle = document.querySelector("[data-pst-menu-toggle]");
  var nav = document.getElementById("pst-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      nav.classList.toggle("is-open", open);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        toggle.setAttribute("aria-expanded", "false");
        nav.classList.remove("is-open");
        toggle.focus();
      }
    });
  }
})();
