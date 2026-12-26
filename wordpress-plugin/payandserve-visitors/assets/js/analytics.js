/* Pay&Serve Visitor Management — analytics charts (Chart.js). */
(function () {
  "use strict";
  var el = document.getElementById("psv-analytics-data");
  if (!el || typeof window.Chart !== "function") return;
  var cfg = JSON.parse(el.textContent);
  var D = cfg.data, C = cfg.colors, L = cfg.labels;
  var palette = [C.primary, C.accent, "#FFB21E", "#12B886", "#F2545B", "#8B5CF6", C.ink, "#94A3B8", "#F97316", "#0EA5E9"];

  Chart.defaults.font.family = "Figtree, -apple-system, 'Segoe UI', Roboto, sans-serif";
  Chart.defaults.color = "#6B7894";
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.tooltip.backgroundColor = "#0A1A3F";
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 8;
  Chart.defaults.maintainAspectRatio = false;

  var grid = { color: "#EEF2F8" };
  var intTicks = { precision: 0 };
  function canvas(key) { return document.querySelector('[data-psv-chart="' + key + '"]'); }
  function labels(rows) { return rows.map(function (r) { return r.label; }); }
  function values(rows) { return rows.map(function (r) { return r.value; }); }
  function fade(hex, a) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
    var n = parseInt(h, 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  // Daily trend.
  var dc = canvas("daily");
  if (dc) {
    var g = dc.getContext("2d").createLinearGradient(0, 0, 0, 280);
    g.addColorStop(0, fade(C.primary, 0.28)); g.addColorStop(1, fade(C.primary, 0));
    new Chart(dc, {
      type: "line",
      data: { labels: labels(D.daily), datasets: [{ label: L.visitors, data: values(D.daily), borderColor: C.primary, backgroundColor: g, fill: true, tension: 0.35, pointRadius: D.daily.length > 40 ? 0 : 3, pointHoverRadius: 5, borderWidth: 2.5 }] },
      options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 12 } }, y: { beginAtZero: true, grid: grid, ticks: intTicks } }, interaction: { mode: "index", intersect: false } }
    });
  }

  // Categories (doughnut).
  var cc = canvas("categories");
  if (cc) {
    var cats = D.categories.filter(function (r) { return r.value > 0; });
    new Chart(cc, {
      type: "doughnut",
      data: { labels: labels(cats), datasets: [{ data: values(cats), backgroundColor: palette, borderWidth: 2, borderColor: "#fff" }] },
      options: { cutout: "62%", plugins: { legend: { position: "right", labels: { boxWidth: 10 } } } }
    });
  }

  // Departments (horizontal bars).
  var dp = canvas("departments");
  if (dp) {
    new Chart(dp, {
      type: "bar",
      data: { labels: labels(D.departments), datasets: [{ label: L.visitors, data: values(D.departments), backgroundColor: C.primary, borderRadius: 6, maxBarThickness: 22 }] },
      options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, grid: grid, ticks: intTicks }, y: { grid: { display: false } } } }
    });
  }

  // Interviews vs LDP.
  var il = canvas("interview_ldp");
  if (il) {
    new Chart(il, {
      type: "bar",
      data: {
        labels: labels(D.interview_ldp),
        datasets: [
          { label: L.interviews, data: D.interview_ldp.map(function (r) { return r.interview; }), backgroundColor: "#FFB21E", borderRadius: 5, maxBarThickness: 18 },
          { label: L.ldp, data: D.interview_ldp.map(function (r) { return r.ldp; }), backgroundColor: "#F2545B", borderRadius: 5, maxBarThickness: 18 }
        ]
      },
      options: { plugins: { legend: { position: "top", align: "end" } }, scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 12 } }, y: { beginAtZero: true, grid: grid, ticks: intTicks } }, interaction: { mode: "index", intersect: false } }
    });
  }

  // Monthly.
  var mc = canvas("monthly");
  if (mc) {
    new Chart(mc, {
      type: "bar",
      data: { labels: labels(D.monthly), datasets: [{ label: L.visitors, data: values(D.monthly), backgroundColor: C.ink, borderRadius: 8, maxBarThickness: 48 }] },
      options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grid: grid, ticks: intTicks } } }
    });
  }

  // Chart / table toggle.
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-psv-table-toggle]");
    if (!b) return;
    var key = b.getAttribute("data-psv-table-toggle");
    var box = canvas(key).parentNode;
    var table = document.querySelector('[data-psv-table="' + key + '"]');
    var showTable = table.hidden;
    table.hidden = !showTable;
    box.hidden = showTable;
    b.textContent = showTable ? L.showChart : L.showTable;
  });
})();
