/**
 * Pay&Serve Visitor Management — kiosk.
 * Plain JavaScript, no build step. Works with any WordPress theme.
 */
(function () {
  "use strict";

  var root = document.querySelector("[data-psv-kiosk]");
  if (!root) return;
  var cfg = JSON.parse(root.querySelector("[data-psv-config]").textContent);
  var S = cfg.settings;
  var main = root.querySelector("[data-psv-main]");
  var heroHTML = main.innerHTML;
  var foot = root.querySelector("[data-psv-foot]");
  if (root.classList.contains("psv-fullscreen")) {
    document.documentElement.classList.add("psv-lock");
    if (root.parentNode !== document.body) document.body.appendChild(root);
  }

  /* ------------------------------------------------------------ helpers */

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function icon(n) { return cfg.icons[n] || ""; }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    var h = Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }
  function catBySlug(slug) {
    for (var i = 0; i < cfg.categories.length; i++) if (cfg.categories[i].slug === slug) return cfg.categories[i];
    return null;
  }
  function deptName(id) {
    for (var i = 0; i < cfg.departments.length; i++) if (String(cfg.departments[i].id) === String(id)) return cfg.departments[i].name;
    return "";
  }

  /* ------------------------------------------------------------ clock */

  var clockBox = root.querySelector("[data-psv-clock]");
  if (clockBox) {
    var tz = S.timezone;
    var mk = function (o) { try { return new Intl.DateTimeFormat("en-IN", Object.assign({ timeZone: tz }, o)); } catch (e) { return new Intl.DateTimeFormat("en-IN", o); } };
    var fTime = mk({ hour: "2-digit", minute: "2-digit", hour12: true });
    var fDate = mk({ weekday: "long", day: "numeric", month: "long" });
    var fZone = mk({ timeZoneName: "short" });
    var hmEl = clockBox.querySelector("[data-psv-hm]"), apEl = clockBox.querySelector("[data-psv-ampm]");
    var dEl = clockBox.querySelector("[data-psv-date]"), zEl = clockBox.querySelector("[data-psv-tz]");
    var zone = "";
    try { var zp = fZone.formatToParts(new Date()).filter(function (p) { return p.type === "timeZoneName"; })[0]; zone = zp ? zp.value : ""; } catch (e) {}
    if (tz === "Asia/Kolkata" || zone === "GMT+5:30") zone = "IST";
    var tick = function () {
      var now = new Date();
      var parts = fTime.format(now).toUpperCase().split(" ");
      hmEl.textContent = parts[0];
      apEl.textContent = parts[1] || "";
      dEl.textContent = fDate.format(now);
      zEl.textContent = zone;
    };
    tick();
    setInterval(tick, 1000);
  }

  /* ------------------------------------------------------------ state */

  var STEPS = [
    { id: "about", title: "About you" },
    { id: "visit", title: "Your visit" },
    { id: "photo", title: "Photo" },
    { id: "review", title: "Review" }
  ];
  var ABOUT_FIELDS = ["full_name", "mobile", "email", "gender", "age", "address", "city", "state"];
  var VISIT_FIELDS = ["purpose", "person_to_meet", "department_id", "appointment_status", "message", "company_name", "relationship", "position_applied", "experience_level", "experience_years", "qualification", "interview_round", "interviewer_name", "business_name", "business_type", "loan_requirement", "business_city", "visit_reason", "resume"];

  var state;
  function resetState() {
    stopCamera();
    if (state && state.photo) URL.revokeObjectURL(state.photo.url);
    state = { step: "category", category: null, values: { appointment_status: "" }, errors: {}, photo: null, resume: null, consent: false, key: uuid(), submitting: false, result: null, formError: "" };
  }

  /* ------------------------------------------------------------ idle reset */

  var idleTimer = null, resetTimer = null, countdownTimer = null;
  function bumpIdle() {
    clearTimeout(idleTimer);
    if (state.step === "category" || state.step === "done") return;
    idleTimer = setTimeout(function () { resetState(); render(); }, 5 * 60 * 1000);
  }
  ["click", "keydown", "touchstart", "input"].forEach(function (ev) { root.addEventListener(ev, bumpIdle, { passive: true }); });

  /* ------------------------------------------------------------ rendering */

  function go(step) {
    if (state.step === "photo" && step !== "photo") stopCamera();
    state.step = step;
    render();
    var top = root.classList.contains("psv-fullscreen") ? root : main;
    if (top.scrollTo) top.scrollTo({ top: 0, behavior: "smooth" });
    if (!root.classList.contains("psv-fullscreen")) main.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function render() {
    clearTimeout(resetTimer); clearInterval(countdownTimer);
    bumpIdle();
    if (foot) foot.hidden = state.step !== "category";
    root.classList.toggle("is-home", state.step === "category");
    if (state.step === "category") return renderCategories();
    if (state.step === "done") return renderDone();
    var cat = catBySlug(state.category);
    var idx = 0;
    for (var i = 0; i < STEPS.length; i++) if (STEPS[i].id === state.step) idx = i;
    var progress = '<ol class="psv-steps">' + STEPS.map(function (s, i) {
      return '<li class="' + (i < idx ? "is-done" : i === idx ? "is-current" : "") + '"><span>' + (i < idx ? icon("check") : i + 1) + "</span><em>" + esc(s.title) + "</em></li>";
    }).join("") + "</ol>";
    var head = '<div class="psv-flow-head"><button type="button" class="psv-back" data-act="back">' + icon("arrow-left") + "<span>Back</span></button>" +
      '<div class="psv-chip">' + (cat ? cat.icon + "<span>" + esc(cat.name) + "</span>" : "") + "</div></div>" + progress;
    var body = "";
    if (state.step === "about") body = aboutStep();
    if (state.step === "visit") body = visitStep(cat);
    if (state.step === "photo") body = photoStep();
    if (state.step === "review") body = reviewStep(cat);
    main.innerHTML = '<div class="psv-flow">' + head + '<div class="psv-card psv-step-' + state.step + '">' + body + "</div></div>";
    bindCommon();
    if (state.step === "photo") bindPhoto();
    if (state.step === "visit") bindVisit();
    var first = main.querySelector(".psv-card input:not([type=hidden]):not([type=radio]), .psv-card select, .psv-card textarea");
    if (first && state.step === "about" && window.matchMedia("(pointer:fine)").matches) first.focus({ preventScroll: true });
  }

  function renderCategories() {
    main.innerHTML = heroHTML + '<section class="psv-cats" aria-label="Choose your visitor type">' + cfg.categories.map(function (c, i) {
      return '<button type="button" class="psv-cat" data-cat="' + esc(c.slug) + '" style="--i:' + i + ';--tint:' + esc(c.tint) + ';--accent:' + esc(c.accent) + '"><span class="psv-cat-icon">' + c.icon + '</span><strong>' + esc(c.name) + "</strong><small>" + esc(c.description) + '</small><span class="psv-cat-go">' + icon("arrow-right") + "</span></button>";
    }).join("") + "</section>";
    Array.prototype.forEach.call(main.querySelectorAll("[data-cat]"), function (b) {
      b.addEventListener("click", function () {
        state.category = b.getAttribute("data-cat");
        go("about");
      });
    });
  }

  /* ------------------------------------------------------------ field builders */

  function err(name) {
    return '<p class="psv-err" data-err="' + name + '"' + (state.errors[name] ? "" : " hidden") + ">" + esc(state.errors[name] || "") + "</p>";
  }
  function labelFor(name, label, required) {
    return '<label class="psv-label" for="psv-' + name + '">' + esc(label) + (required ? ' <span class="psv-req" aria-hidden="true">*</span>' : ' <span class="psv-opt">(optional)</span>') + "</label>";
  }
  function input(name, label, opts) {
    opts = opts || {};
    var v = state.values[name] == null ? "" : state.values[name];
    var attrs = ' id="psv-' + name + '" name="' + name + '" class="psv-input' + (state.errors[name] ? " has-error" : "") + '"' +
      (opts.type ? ' type="' + opts.type + '"' : ' type="text"') + (opts.inputmode ? ' inputmode="' + opts.inputmode + '"' : "") +
      (opts.autocomplete ? ' autocomplete="' + opts.autocomplete + '"' : "") + (opts.max ? ' maxlength="' + opts.max + '"' : "") +
      (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : "") + (opts.required ? " required" : "") +
      (state.errors[name] ? ' aria-invalid="true"' : "") + ' aria-describedby="psv-err-' + name + '"';
    return '<div class="psv-field' + (opts.wide ? " is-wide" : "") + '">' + labelFor(name, label, opts.required) + "<input" + attrs + ' value="' + esc(v) + '" />' + (opts.hint ? '<p class="psv-hint">' + esc(opts.hint) + "</p>" : "") + err(name) + "</div>";
  }
  function textarea(name, label, opts) {
    opts = opts || {};
    var v = state.values[name] == null ? "" : state.values[name];
    return '<div class="psv-field is-wide">' + labelFor(name, label, opts.required) + '<textarea id="psv-' + name + '" name="' + name + '" rows="' + (opts.rows || 3) + '" maxlength="' + (opts.max || 1000) + '" class="psv-input' + (state.errors[name] ? " has-error" : "") + '"' + (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : "") + ">" + esc(v) + "</textarea>" + err(name) + "</div>";
  }
  function select(name, label, options, opts) {
    opts = opts || {};
    var v = state.values[name] == null ? "" : String(state.values[name]);
    return '<div class="psv-field' + (opts.wide ? " is-wide" : "") + '">' + labelFor(name, label, opts.required) + '<select id="psv-' + name + '" name="' + name + '" class="psv-input' + (state.errors[name] ? " has-error" : "") + '"><option value="">' + esc(opts.placeholder || "Choose…") + "</option>" +
      options.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === v ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select>" + err(name) + "</div>";
  }
  function choice(name, label, options, opts) {
    opts = opts || {};
    var v = state.values[name] == null ? "" : String(state.values[name]);
    return '<fieldset class="psv-field is-wide psv-choice"><legend class="psv-label">' + esc(label) + (opts.required ? ' <span class="psv-req" aria-hidden="true">*</span>' : "") + '</legend><div class="psv-choice-row">' +
      options.map(function (o) {
        return '<label class="psv-pill' + (v === o[0] ? " is-on" : "") + '"><input type="radio" name="' + name + '" value="' + esc(o[0]) + '"' + (v === o[0] ? " checked" : "") + " /><span>" + esc(o[1]) + "</span></label>";
      }).join("") + "</div>" + err(name) + "</fieldset>";
  }

  /* ------------------------------------------------------------ steps */

  function aboutStep() {
    var h = '<div class="psv-card-head"><h2>Tell us about yourself</h2><p>Your details are used only for office security and your visitor pass.</p></div><div class="psv-grid">';
    h += input("full_name", "Full name", { required: true, autocomplete: "name", max: 120, placeholder: "e.g. Priya Sharma" });
    h += input("mobile", "Mobile number", { required: true, type: "tel", inputmode: "tel", autocomplete: "tel", max: 16, placeholder: "10-digit mobile" });
    if (S.showEmail) h += input("email", "Email", { type: "email", inputmode: "email", autocomplete: "email", max: 160, placeholder: "name@example.com" });
    if (S.showGender) h += select("gender", "Gender", [["male", "Male"], ["female", "Female"], ["other", "Other"], ["prefer_not_to_say", "Prefer not to say"]]);
    if (S.showAge) h += input("age", "Age", { type: "number", inputmode: "numeric", max: 3 });
    h += textarea("address", "Address", { required: true, rows: 2, max: 400, placeholder: "House / street / area" });
    h += input("city", "City", { required: true, autocomplete: "address-level2", max: 80 });
    h += select("state", "State", cfg.states.map(function (s) { return [s, s]; }), { required: true, placeholder: "Choose state" });
    h += "</div>" + nav("Continue");
    return h;
  }

  function visitStep(cat) {
    var f = cat ? cat.fields : [];
    var has = function (n) { return f.indexOf(n) !== -1; };
    var h = '<div class="psv-card-head"><h2>About your visit</h2><p>Who are you here to see, and why?</p></div><div class="psv-grid">';
    h += input("purpose", "Purpose of visit", { required: true, max: 160, placeholder: state.category === "interview" ? "e.g. Interview" : "e.g. Meeting" });
    h += input("person_to_meet", "Person to meet", { required: true, max: 120 });
    h += select("department_id", "Department", cfg.departments.map(function (d) { return [d.id, d.name]; }), { required: true, placeholder: "Choose department" });
    h += choice("appointment_status", "Do you have an appointment?", [["with_appointment", "Yes, I have an appointment"], ["without_appointment", "No, walk-in"]], { required: true });
    if (has("company_name")) h += input("company_name", "Company / organisation", { required: true, max: 160 });
    if (has("relationship")) h += input("relationship", "Relationship to the employee", { required: true, max: 80, placeholder: "e.g. Brother, Friend" });
    if (has("position_applied")) h += input("position_applied", state.category === "job-seeker" ? "Role you are looking for" : "Position applied for", { required: true, max: 120 });
    if (has("experience_level")) {
      h += choice("experience_level", "Experience", [["fresher", "Fresher"], ["experienced", "Experienced"]], { required: true });
      h += '<div class="psv-field" data-years' + (state.values.experience_level === "experienced" ? "" : " hidden") + ">" + input("experience_years", "Years of experience", { type: "number", inputmode: "decimal", required: true }).replace(/^<div class="psv-field">|<\/div>$/g, "") + "</div>";
    }
    if (has("qualification")) h += input("qualification", "Highest qualification", { required: true, max: 120, placeholder: "e.g. B.Com, MBA" });
    if (has("interview_round")) h += select("interview_round", "Interview round", [["HR round", "HR round"], ["Technical round", "Technical round"], ["Managerial round", "Managerial round"], ["Final round", "Final round"], ["Walk-in", "Walk-in"]], { required: true });
    if (has("interviewer_name")) h += input("interviewer_name", "Interviewer's name", { max: 120 });
    if (has("business_name")) h += input("business_name", "Business name", { required: true, max: 160 });
    if (has("business_type")) h += select("business_type", "Business type", [["Retail / Kirana", "Retail / Kirana"], ["Wholesale", "Wholesale"], ["Manufacturing", "Manufacturing"], ["Services", "Services"], ["Trading", "Trading"], ["Agriculture", "Agriculture"], ["Other", "Other"]], { required: true });
    if (has("loan_requirement")) h += input("loan_requirement", "Loan requirement (₹)", { inputmode: "numeric", max: 15, placeholder: "e.g. 500000" });
    if (has("business_city")) h += input("business_city", "Business city", { required: true, max: 80 });
    if (has("visit_reason")) h += textarea("visit_reason", "Reason for visit", { required: true, rows: 2, max: 400 });
    if (cat && cat.resume) {
      h += '<div class="psv-field is-wide"><span class="psv-label">Résumé <span class="psv-opt">(optional — PDF or Word, up to ' + S.resumeMaxMb + " MB)</span></span>" +
        '<label class="psv-file' + (state.errors.resume ? " has-error" : "") + '">' + icon("file-text") + '<span data-resume-name>' + esc(state.resume ? state.resume.name : "Choose a file") + '</span><input type="file" name="resume" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" /></label>' + err("resume") + "</div>";
    }
    h += textarea("message", "Anything else we should know?", { rows: 2, max: 1000 });
    h += "</div>" + nav("Continue");
    return h;
  }

  function photoStep() {
    var p = state.photo;
    var h = '<div class="psv-card-head"><h2>Take your photo</h2><p>' + (S.photoRequired ? "A photo is needed for your visitor pass." : "A photo helps reception recognise you. You can skip this step.") + "</p></div>";
    h += '<div class="psv-camera"><div class="psv-viewport' + (p ? " has-photo" : "") + '">' +
      (p ? '<img src="' + p.url + '" alt="Your photo" />' : '<video playsinline muted autoplay></video><div class="psv-cam-msg" data-cam-msg>' + icon("camera") + "<span>Starting camera…</span></div>") +
      '<div class="psv-face-guide" aria-hidden="true"></div></div><div class="psv-cam-actions">';
    if (p) {
      h += '<button type="button" class="psv-btn psv-btn-ghost" data-act="retake">' + icon("refresh-cw") + "<span>Retake</span></button>";
    } else {
      h += '<button type="button" class="psv-btn psv-btn-primary psv-btn-lg" data-act="capture" disabled>' + icon("camera") + "<span>Capture photo</span></button>";
    }
    if (S.allowUpload) {
      h += '<label class="psv-btn psv-btn-ghost">' + icon("upload") + '<span>Upload a photo</span><input type="file" accept="image/*" data-photo-file hidden /></label>';
    }
    h += "</div>" + err("photo") + "</div>";
    h += nav(p ? "Continue" : S.photoRequired ? "Continue" : "Skip & continue", !p && S.photoRequired);
    return h;
  }

  function reviewStep(cat) {
    var v = state.values;
    var row = function (label, value) { return value === "" || value == null ? "" : "<div><dt>" + esc(label) + "</dt><dd>" + esc(value) + "</dd></div>"; };
    var gender = { male: "Male", female: "Female", other: "Other", prefer_not_to_say: "Prefer not to say" };
    var h = '<div class="psv-card-head"><h2>Check your details</h2><p>Make sure everything is right, then check in.</p></div>';
    h += '<div class="psv-review"><div class="psv-review-photo">' + (state.photo ? '<img src="' + state.photo.url + '" alt="" />' : '<span class="psv-no-photo">' + icon("user-round") + "</span>") + "</div>";
    h += '<div class="psv-review-cols"><section><header><h3>About you</h3><button type="button" class="psv-link" data-goto="about">' + icon("pencil") + "Edit</button></header><dl>" +
      row("Name", v.full_name) + row("Mobile", v.mobile) + row("Email", v.email) + row("Gender", gender[v.gender] || "") + row("Age", v.age) + row("Address", [v.address, v.city, v.state].filter(Boolean).join(", ")) + "</dl></section>";
    h += '<section><header><h3>Your visit</h3><button type="button" class="psv-link" data-goto="visit">' + icon("pencil") + "Edit</button></header><dl>" +
      row("Category", cat ? cat.name : "") + row("Purpose", v.purpose) + row("Meeting", v.person_to_meet) + row("Department", deptName(v.department_id)) +
      row("Appointment", v.appointment_status === "with_appointment" ? "Yes" : v.appointment_status ? "Walk-in" : "") +
      row("Company", v.company_name) + row("Relationship", v.relationship) + row("Position", v.position_applied) +
      row("Experience", v.experience_level === "experienced" ? "Experienced (" + (v.experience_years || "?") + " yrs)" : v.experience_level === "fresher" ? "Fresher" : "") +
      row("Qualification", v.qualification) + row("Interview round", v.interview_round) + row("Interviewer", v.interviewer_name) +
      row("Business", v.business_name) + row("Business type", v.business_type) + row("Loan requirement", v.loan_requirement ? "₹" + Number(String(v.loan_requirement).replace(/[^\d.]/g, "")).toLocaleString("en-IN") : "") +
      row("Business city", v.business_city) + row("Reason", v.visit_reason) + row("Résumé", state.resume ? state.resume.name : "") + row("Message", v.message) + "</dl></section></div></div>";
    if (S.requireConsent) {
      h += '<label class="psv-consent' + (state.errors.consent ? " has-error" : "") + '"><input type="checkbox" name="consent"' + (state.consent ? " checked" : "") + " /><span>" + esc(S.consentText) + "</span></label>" + err("consent");
    }
    h += '<input type="text" name="website" class="psv-hp" tabindex="-1" autocomplete="off" aria-hidden="true" />';
    if (state.formError) h += '<p class="psv-alert" role="alert">' + icon("triangle-alert") + "<span>" + esc(state.formError) + "</span></p>";
    h += '<div class="psv-nav"><button type="button" class="psv-btn psv-btn-ghost" data-act="back">' + icon("arrow-left") + '<span>Back</span></button><button type="button" class="psv-btn psv-btn-primary psv-btn-lg" data-act="submit"' + (state.submitting ? " disabled" : "") + ">" +
      (state.submitting ? '<span class="psv-spinner"></span><span>Checking you in…</span>' : icon("circle-check") + "<span>Check in</span>") + "</button></div>";
    return h;
  }

  function nav(label, disabled) {
    return '<div class="psv-nav"><button type="button" class="psv-btn psv-btn-ghost" data-act="back">' + icon("arrow-left") + '<span>Back</span></button><button type="button" class="psv-btn psv-btn-primary psv-btn-lg" data-act="next"' + (disabled ? " disabled" : "") + "><span>" + esc(label) + "</span>" + icon("arrow-right") + "</button></div>";
  }

  /* ------------------------------------------------------------ events */

  function bindCommon() {
    Array.prototype.forEach.call(main.querySelectorAll(".psv-card input, .psv-card select, .psv-card textarea"), function (el) {
      if (el.type === "file" || el.name === "website") return;
      var handler = function () {
        if (el.type === "checkbox") { state.consent = el.checked; } else if (el.type === "radio") { if (el.checked) state.values[el.name] = el.value; } else { state.values[el.name] = el.value; }
        if (state.errors[el.name]) { delete state.errors[el.name]; showErr(el.name, ""); }
        if (el.type === "radio") {
          Array.prototype.forEach.call(main.querySelectorAll('input[name="' + el.name + '"]'), function (r) { r.parentNode.classList.toggle("is-on", r.checked); });
        }
      };
      el.addEventListener("input", handler);
      el.addEventListener("change", handler);
    });
    Array.prototype.forEach.call(main.querySelectorAll("[data-act]"), function (b) {
      b.addEventListener("click", function () {
        var act = b.getAttribute("data-act");
        if (act === "back") back();
        if (act === "next") next();
        if (act === "submit") submit();
      });
    });
    Array.prototype.forEach.call(main.querySelectorAll("[data-goto]"), function (b) {
      b.addEventListener("click", function () { go(b.getAttribute("data-goto")); });
    });
  }

  function bindVisit() {
    Array.prototype.forEach.call(main.querySelectorAll('input[name="experience_level"]'), function (r) {
      r.addEventListener("change", function () {
        var box = main.querySelector("[data-years]");
        if (box) box.hidden = state.values.experience_level !== "experienced";
      });
    });
    var file = main.querySelector('input[name="resume"]');
    if (file) {
      file.addEventListener("change", function () {
        var f = file.files && file.files[0];
        delete state.errors.resume; showErr("resume", "");
        if (!f) return;
        var ok = /\.(pdf|docx?)$/i.test(f.name);
        if (!ok) { showErr("resume", "Upload a PDF or Word file"); file.value = ""; return; }
        if (f.size > S.resumeMaxMb * 1048576) { showErr("resume", "Résumé must be under " + S.resumeMaxMb + " MB"); file.value = ""; return; }
        state.resume = f;
        main.querySelector("[data-resume-name]").textContent = f.name;
      });
    }
  }

  function showErr(name, msg) {
    var p = main.querySelector('[data-err="' + name + '"]');
    if (p) { p.textContent = msg; p.hidden = !msg; p.id = "psv-err-" + name; }
    var el = main.querySelector('[name="' + name + '"]');
    if (el && el.classList) el.classList.toggle("has-error", !!msg);
    if (el && el.setAttribute) { if (msg) el.setAttribute("aria-invalid", "true"); else el.removeAttribute("aria-invalid"); }
  }

  function back() {
    var order = ["category", "about", "visit", "photo", "review"];
    var i = order.indexOf(state.step);
    if (i <= 1) { resetState(); render(); return; }
    go(order[i - 1]);
  }

  function next() {
    var errs = validateStep(state.step);
    state.errors = errs;
    var keys = Object.keys(errs);
    if (keys.length) {
      keys.forEach(function (k) { showErr(k, errs[k]); });
      var el = main.querySelector('[name="' + keys[0] + '"]');
      if (el && el.focus) { el.focus(); if (el.scrollIntoView) el.scrollIntoView({ block: "center", behavior: "smooth" }); }
      return;
    }
    var order = ["about", "visit", "photo", "review"];
    go(order[order.indexOf(state.step) + 1]);
  }

  /* ------------------------------------------------------------ validation (mirrors the server) */

  function validateStep(step) {
    var v = state.values, e = {};
    var t = function (k) { return String(v[k] == null ? "" : v[k]).trim(); };
    var cat = catBySlug(state.category);
    var has = function (n) { return cat && cat.fields.indexOf(n) !== -1; };
    if (step === "about") {
      var name = t("full_name");
      if (!name) e.full_name = "Full name is required";
      else if (name.length < 2) e.full_name = "Enter your full name";
      else if (!/^[\p{L} .'-]+$/u.test(name)) e.full_name = "Use letters only";
      var m = t("mobile").replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
      if (!/^[6-9]\d{9}$/.test(m)) e.mobile = "Enter a valid 10-digit Indian mobile number";
      if (S.showEmail && t("email") && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t("email"))) e.email = "Enter a valid email address";
      if (S.showAge && t("age") && (!/^\d+$/.test(t("age")) || +t("age") < 10 || +t("age") > 120)) e.age = "Age must be between 10 and 120";
      if (!t("address")) e.address = "Address is required";
      if (!t("city")) e.city = "City is required";
      if (!t("state")) e.state = "State is required";
    }
    if (step === "visit") {
      if (!t("purpose")) e.purpose = "Purpose of visit is required";
      if (!t("person_to_meet")) e.person_to_meet = "Person to meet is required";
      if (!t("department_id")) e.department_id = "Choose a department";
      if (!t("appointment_status")) e.appointment_status = "Tell us if you have an appointment";
      if (has("company_name") && !t("company_name")) e.company_name = "Company or organisation is required";
      if (has("relationship") && !t("relationship")) e.relationship = "Relationship is required";
      if (has("position_applied") && !t("position_applied")) e.position_applied = state.category === "job-seeker" ? "Tell us the role you are looking for" : "Position applied for is required";
      if (has("experience_level") && !t("experience_level")) e.experience_level = "Choose fresher or experienced";
      if (has("experience_level") && t("experience_level") === "experienced") {
        var y = t("experience_years");
        if (!y) e.experience_years = "Years of experience is required";
        else if (isNaN(+y) || +y < 0 || +y > 50) e.experience_years = "Years of experience must be between 0 and 50";
      }
      if (has("qualification") && !t("qualification")) e.qualification = "Qualification is required";
      if (has("interview_round") && !t("interview_round")) e.interview_round = "Interview round is required";
      if (has("business_name") && !t("business_name")) e.business_name = "Business name is required";
      if (has("business_type") && !t("business_type")) e.business_type = "Business type is required";
      if (has("business_city") && !t("business_city")) e.business_city = "Business city is required";
      if (has("visit_reason") && !t("visit_reason")) e.visit_reason = "Reason for visit is required";
      if (has("loan_requirement") && t("loan_requirement")) {
        var n = +t("loan_requirement").replace(/[,\s₹]/g, "");
        if (isNaN(n) || n < 0 || n > 100000000) e.loan_requirement = "Loan requirement must be between 0 and 10,00,00,000";
      }
    }
    if (step === "photo" && S.photoRequired && !state.photo) e.photo = "A photograph is required";
    return e;
  }

  /* ------------------------------------------------------------ camera */

  var stream = null;
  function stopCamera() {
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
  }

  function normalise(source, w, h, mirror) {
    var MAX = 960, scale = Math.min(1, MAX / Math.max(w, h));
    var c = document.createElement("canvas");
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, c.width, c.height);
    if (mirror) { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(source, 0, 0, c.width, c.height);
    return new Promise(function (resolve, reject) {
      c.toBlob(function (b) { if (b) resolve(b); else reject(new Error("encode")); }, "image/jpeg", 0.88);
    });
  }

  function setPhoto(blob, source) {
    if (state.photo) URL.revokeObjectURL(state.photo.url);
    state.photo = { blob: blob, url: URL.createObjectURL(blob), source: source };
    delete state.errors.photo;
    stopCamera();
    render();
  }

  function bindPhoto() {
    var fileInput = main.querySelector("[data-photo-file]");
    if (fileInput) {
      fileInput.addEventListener("change", function () {
        var f = fileInput.files && fileInput.files[0];
        if (!f) return;
        if (!/^image\//.test(f.type)) { showErr("photo", "Choose an image file (JPG, PNG or WebP)."); return; }
        if (f.size > 15 * 1048576) { showErr("photo", "That image is too large. Choose one under 15 MB."); return; }
        var img = new Image();
        var url = URL.createObjectURL(f);
        img.onload = function () {
          normalise(img, img.naturalWidth, img.naturalHeight, false).then(function (b) { URL.revokeObjectURL(url); setPhoto(b, "upload"); })
            .catch(function () { showErr("photo", "That image could not be read. Try a different photo."); });
        };
        img.onerror = function () { URL.revokeObjectURL(url); showErr("photo", "That image could not be read. Try a different photo."); };
        img.src = url;
      });
    }
    var retake = main.querySelector('[data-act="retake"]');
    if (retake) retake.addEventListener("click", function () { if (state.photo) URL.revokeObjectURL(state.photo.url); state.photo = null; render(); });

    var video = main.querySelector("video");
    var capture = main.querySelector('[data-act="capture"]');
    var msg = main.querySelector("[data-cam-msg]");
    if (!video) return;
    var fail = function (text) {
      if (msg) msg.innerHTML = icon("triangle-alert") + "<span>" + esc(text) + "</span>";
      if (capture) capture.disabled = true;
    };
    if (!window.isSecureContext) return fail("The camera needs a secure (https://) page." + (S.allowUpload ? " You can upload a photo instead." : ""));
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return fail("This browser can't use the camera." + (S.allowUpload ? " Upload a photo instead." : ""));
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
      .then(function (s) {
        if (state.step !== "photo" || state.photo) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        stream = s;
        video.srcObject = s;
        video.onloadedmetadata = function () {
          video.play();
          if (msg) msg.hidden = true;
          if (capture) capture.disabled = false;
        };
      })
      .catch(function (e) {
        fail(e && e.name === "NotAllowedError" ? "Camera permission was denied. Allow it in the browser, or upload a photo." : "No camera found." + (S.allowUpload ? " Upload a photo instead." : ""));
      });
    if (capture) capture.addEventListener("click", function () {
      if (!video.videoWidth) return;
      capture.disabled = true;
      normalise(video, video.videoWidth, video.videoHeight, true).then(function (b) { setPhoto(b, "camera"); }).catch(function () { capture.disabled = false; });
    });
  }

  /* ------------------------------------------------------------ submit */

  function fieldStep(name) {
    if (ABOUT_FIELDS.indexOf(name) !== -1) return "about";
    if (VISIT_FIELDS.indexOf(name) !== -1 || name === "category") return "visit";
    if (name === "photo") return "photo";
    return "review";
  }

  function submit() {
    if (state.submitting) return;
    var hp = main.querySelector('input[name="website"]');
    // Re-check every step before sending.
    var all = {};
    ["about", "visit", "photo"].forEach(function (s) { var e = validateStep(s); Object.keys(e).forEach(function (k) { all[k] = e[k]; }); });
    if (S.requireConsent && !state.consent) all.consent = "Please accept to continue";
    if (Object.keys(all).length) {
      state.errors = all;
      var target = fieldStep(Object.keys(all)[0]);
      if (target === "review") { showErr("consent", all.consent); return; }
      go(target);
      return;
    }
    var fd = new FormData();
    fd.append("category", state.category);
    Object.keys(state.values).forEach(function (k) { if (state.values[k] != null) fd.append(k, state.values[k]); });
    fd.append("submission_key", state.key);
    fd.append("consent", state.consent ? "1" : "");
    fd.append("website", hp ? hp.value : "");
    if (state.photo) fd.append("photo", state.photo.blob, "photo.jpg");
    var cat = catBySlug(state.category);
    if (state.resume && cat && cat.resume) fd.append("resume", state.resume, state.resume.name);

    state.submitting = true; state.formError = "";
    render();
    fetch(cfg.restUrl, { method: "POST", body: fd, credentials: "omit" })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, body: j }; }); })
      .then(function (res) {
        state.submitting = false;
        if (res.status === 200 || res.status === 201) {
          state.result = res.body;
          go("done");
          return;
        }
        if (res.status === 422 && res.body.errors) {
          state.errors = res.body.errors;
          var first = Object.keys(res.body.errors)[0];
          var step = fieldStep(first);
          state.formError = step === "review" ? (res.body.message || "") : "";
          go(step);
          return;
        }
        state.formError = (res.body && res.body.message) || "Something went wrong. Please try again or ask reception for help.";
        render();
      })
      .catch(function () {
        state.submitting = false;
        state.formError = "No connection. Check the internet and try again — you won't be registered twice.";
        render();
      });
  }

  /* ------------------------------------------------------------ success & pass */

  function qrSvg(text, size) {
    if (typeof window.qrcode !== "function") return "";
    var q = window.qrcode(0, "M"); q.addData(text); q.make();
    var n = q.getModuleCount(), cell = size / n, d = "";
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += "M" + (c * cell).toFixed(2) + " " + (r * cell).toFixed(2) + "h" + cell.toFixed(2) + "v" + cell.toFixed(2) + "h-" + cell.toFixed(2) + "z";
    return '<svg viewBox="0 0 ' + size + " " + size + '" width="' + size + '" height="' + size + '" role="img" aria-label="QR code"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="' + S.colorDark + '"/></svg>';
  }

  function renderDone() {
    var r = state.result;
    var secs = S.autoReset;
    var colors = ["#2CC7EE", "#2E6BF6", "#FFB21E", "#12B886", "#F2545B", "#6C4BF0"], bits = "";
    for (var ci = 0; ci < 36; ci++) {
      var ang = (ci / 36) * Math.PI * 2, dist = 140 + ((ci * 47) % 120);
      bits += '<i style="--dx:' + (Math.cos(ang) * dist).toFixed(0) + "px;--dy:" + (Math.sin(ang) * dist + 60).toFixed(0) + "px;--rot:" + ((ci * 73) % 360) + "deg;background:" + colors[ci % 6] + ";border-radius:" + (ci % 3 === 0 ? "99px" : "2px") + ";animation-delay:" + (ci % 6) * 25 + 'ms"></i>';
    }
    var h = '<div class="psv-done"><div class="psv-success-mark" aria-hidden="true">' + bits + '<span class="psv-success-disc"><svg viewBox="0 0 52 52"><path d="M15 27l7 7 15-15"/></svg></span></div>' +
      '<h1 class="psv-done-title">' + esc(S.thankYouTitle) + "</h1><p class=\"psv-done-msg\">" + esc(S.thankYouMessage) + "</p>" +
      '<div class="psv-pass" data-pass><div class="psv-pass-head"><img src="' + esc(S.logoUrl) + '" alt="" /><div><strong>' + esc(S.companyName) + "</strong><span>Visitor pass</span></div></div>" +
      '<div class="psv-pass-body"><div class="psv-pass-photo">' + (state.photo ? '<img src="' + state.photo.url + '" alt="" />' : icon("user-round")) + "</div>" +
      '<div class="psv-pass-info"><div class="psv-pass-name">' + esc(r.full_name) + '</div><div class="psv-pass-id">' + esc(r.visitor_code) + "</div>" +
      "<dl><div><dt>Category</dt><dd>" + esc(r.category) + "</dd></div><div><dt>Meeting</dt><dd>" + esc(r.person_to_meet) + "</dd></div><div><dt>Department</dt><dd>" + esc(r.department) + "</dd></div><div><dt>Checked in</dt><dd>" + esc(r.date) + " · " + esc(r.time) + " " + esc(r.timezone) + "</dd></div></dl></div>" +
      '<div class="psv-pass-qr">' + qrSvg(r.visitor_code + " | " + r.full_name, 132) + "</div></div>" +
      '<div class="psv-pass-foot">' + esc(S.passFooter) + "</div></div>" +
      '<div class="psv-done-actions"><button type="button" class="psv-btn psv-btn-ghost" data-done="download">' + icon("download") + '<span>Download pass</span></button><button type="button" class="psv-btn psv-btn-ghost" data-done="print">' + icon("printer") + '<span>Print pass</span></button><button type="button" class="psv-btn psv-btn-primary" data-done="new">' + icon("check") + "<span>Done</span></button></div>" +
      (secs > 0 ? '<p class="psv-countdown">Next visitor in <b data-count>' + secs + "</b>s</p>" : "") + "</div>";
    main.innerHTML = h;
    main.querySelector('[data-done="new"]').addEventListener("click", function () { resetState(); render(); });
    main.querySelector('[data-done="print"]').addEventListener("click", function () { document.documentElement.classList.add("psv-printing"); window.print(); setTimeout(function () { document.documentElement.classList.remove("psv-printing"); }, 500); });
    main.querySelector('[data-done="download"]').addEventListener("click", downloadPass);
    if (secs > 0) {
      var left = secs, el = main.querySelector("[data-count]");
      countdownTimer = setInterval(function () { left--; if (el) el.textContent = left; if (left <= 0) { clearInterval(countdownTimer); resetState(); render(); } }, 1000);
      main.addEventListener("pointerdown", function stop() { left = Math.max(left, 30); }, { once: true });
    }
  }

  function loadImg(src) {
    return new Promise(function (res) {
      if (!src) return res(null);
      var i = new Image(); i.crossOrigin = "anonymous";
      i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src;
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function downloadPass() {
    var r = state.result;
    var W = 900, H = 1300;
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var ctx = c.getContext("2d");
    var font = function (w, s) { return w + " " + s + "px Figtree, 'Segoe UI', Arial, sans-serif"; };
    Promise.all([loadImg(S.logoUrl), loadImg(state.photo ? state.photo.url : null)]).then(function (imgs) {
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
      var g = ctx.createLinearGradient(0, 0, W, 300); g.addColorStop(0, S.colorDark); g.addColorStop(1, S.colorPrimary);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, 300);
      if (imgs[0]) ctx.drawImage(imgs[0], 60, 70, 110, 110);
      ctx.fillStyle = "#fff"; ctx.font = font("700", 52); ctx.fillText(S.companyName, 195, 130);
      ctx.font = font("500", 30); ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.fillText("VISITOR PASS", 197, 175);
      ctx.save(); roundRect(ctx, W / 2 - 160, 210, 320, 320, 40); ctx.fillStyle = "#EEF3FB"; ctx.fill(); ctx.lineWidth = 10; ctx.strokeStyle = "#fff"; ctx.stroke(); ctx.clip();
      if (imgs[1]) {
        var im = imgs[1], s = Math.max(320 / im.width, 320 / im.height);
        ctx.drawImage(im, W / 2 - (im.width * s) / 2, 370 - (im.height * s) / 2, im.width * s, im.height * s);
      }
      ctx.restore();
      ctx.textAlign = "center"; ctx.fillStyle = S.colorDark; ctx.font = font("700", 56); ctx.fillText(r.full_name, W / 2, 610, W - 80);
      ctx.fillStyle = S.colorPrimary; ctx.font = font("700", 40); ctx.fillText(r.visitor_code, W / 2, 668);
      ctx.textAlign = "left";
      var rows = [["Category", r.category], ["Meeting", r.person_to_meet], ["Department", r.department], ["Checked in", r.date + " · " + r.time + " " + r.timezone]];
      var y = 740;
      rows.forEach(function (row) {
        ctx.fillStyle = "#6B7894"; ctx.font = font("600", 24); ctx.fillText(row[0].toUpperCase(), 80, y);
        ctx.fillStyle = S.colorDark; ctx.font = font("600", 32); ctx.fillText(String(row[1] || "—"), 80, y + 40, 470);
        y += 92;
      });
      if (typeof window.qrcode === "function") {
        var q = window.qrcode(0, "M"); q.addData(r.visitor_code + " | " + r.full_name); q.make();
        var n = q.getModuleCount(), size = 260, cell = size / n, qx = W - 80 - size, qy = 760;
        ctx.fillStyle = S.colorDark;
        for (var rr = 0; rr < n; rr++) for (var cc = 0; cc < n; cc++) if (q.isDark(rr, cc)) ctx.fillRect(qx + cc * cell, qy + rr * cell, Math.ceil(cell), Math.ceil(cell));
      }
      ctx.fillStyle = "#EEF3FB"; ctx.fillRect(0, H - 110, W, 110);
      ctx.fillStyle = "#3A4A6B"; ctx.font = font("500", 26); ctx.textAlign = "center"; ctx.fillText(S.passFooter, W / 2, H - 48, W - 80);
      c.toBlob(function (b) {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(b); a.download = r.visitor_code + "-visitor-pass.png";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      }, "image/png");
    });
  }

  resetState();
  if (cfg.startCategory && catBySlug(cfg.startCategory)) {
    state.category = cfg.startCategory;
    state.step = "about";
    // Clear ?category= so the next visitor starts from the welcome screen.
    try {
      var u = new URL(window.location.href);
      u.searchParams.delete("category");
      window.history.replaceState(null, "", u.toString());
    } catch (e) {}
  }
  render();
})();
