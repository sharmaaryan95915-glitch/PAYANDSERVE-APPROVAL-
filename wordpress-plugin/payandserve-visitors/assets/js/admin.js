/* Pay&Serve Visitor Management — staff area. */
(function ($) {
  "use strict";
  var A = window.PSV_ADMIN || {};

  // Confirm before deleting.
  $(document).on("click", "[data-psv-confirm]", function (e) {
    if (!window.confirm(A.confirmDelete || "Delete?")) e.preventDefault();
  });
  $(document).on("submit", "#psv-bulk", function (e) {
    var action = $(this).find("select[name=bulk]").val();
    if (action === "delete" && !window.confirm(A.confirmBulk || "Delete?")) e.preventDefault();
  });

  // Select all.
  $(document).on("change", "[data-psv-check-all]", function () {
    $('input[name="ids[]"]').prop("checked", this.checked);
  });

  // Edit form: show only the extra fields that belong to the chosen category.
  var $cat = $("#psv-f-category");
  function syncExtras() {
    var fields = (A.categoryFields || {})[$cat.val()] || [];
    var shown = 0;
    $("[data-psv-extra]").each(function () {
      var name = $(this).attr("data-psv-extra");
      var on = fields.indexOf(name) !== -1;
      if (name === "experience_years") on = on && $("#psv-f-experience_level").val() === "experienced";
      this.hidden = !on;
      if (on) shown++;
    });
    $("[data-psv-no-extras]").prop("hidden", shown > 0);
  }
  if ($cat.length) {
    $cat.on("change", syncExtras);
    $(document).on("change", "#psv-f-experience_level", syncExtras);
    syncExtras();
  }

  // Colour pickers.
  if ($.fn.wpColorPicker) $(".psv-color").wpColorPicker();

  // Logo picker.
  var frame;
  $(document).on("click", "[data-psv-logo-choose]", function (e) {
    e.preventDefault();
    if (!window.wp || !wp.media) return;
    if (!frame) {
      frame = wp.media({ title: A.chooseLogo, button: { text: A.useLogo }, library: { type: "image" }, multiple: false });
      frame.on("select", function () {
        var a = frame.state().get("selection").first().toJSON();
        $("[data-psv-logo-id]").val(a.id);
        var url = (a.sizes && a.sizes.medium && a.sizes.medium.url) || a.url;
        $("[data-psv-logo-preview]").attr("src", url);
      });
    }
    frame.open();
  });
  $(document).on("click", "[data-psv-logo-reset]", function (e) {
    e.preventDefault();
    $("[data-psv-logo-id]").val("0");
    $("[data-psv-logo-preview]").attr("src", A.defaultLogo);
  });
})(jQuery);
