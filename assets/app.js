/* ERA Gatherings — unofficial concept: interaction layer.
   Nothing here stores, sends or tracks anything. All state is in the DOM. */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------------- disclosure dialog ---------------- */

  var dialog = document.getElementById("disclosure");
  var openers = document.querySelectorAll("[data-open-disclosure]");
  var lastFocus = null;

  function focusableIn(container) {
    var nodes = container.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    var list = Array.prototype.slice.call(nodes);
    return list.filter(function (el) {
      if (el.hasAttribute("hidden")) return false;
      if (el.getAttribute("aria-hidden") === "true") return false;
      var rect = el.getBoundingClientRect();
      return rect.width > 0 || rect.height > 0 || el.getClientRects().length > 0;
    });
  }

  function openDialog() {
    if (!dialog) return;
    lastFocus = document.activeElement;
    if (typeof dialog.showModal === "function") {
      try { dialog.showModal(); } catch (e) { dialog.setAttribute("open", ""); }
    } else {
      dialog.setAttribute("open", "");
    }
    var setInitial = function () {
      var items = focusableIn(dialog);
      if (items.length) items[0].focus();
      else if (typeof dialog.focus === "function") dialog.focus();
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(setInitial);
    else setTimeout(setInitial, 0);
  }

  function closeDialog() {
    if (!dialog) return;
    if (typeof dialog.close === "function") {
      try { dialog.close(); } catch (e) { dialog.removeAttribute("open"); restoreFocus(); }
    } else {
      dialog.removeAttribute("open");
      restoreFocus();
    }
  }

  function restoreFocus() {
    if (lastFocus && typeof lastFocus.focus === "function") {
      try { lastFocus.focus(); } catch (e) {}
    }
    lastFocus = null;
  }

  Array.prototype.forEach.call(openers, function (btn) {
    btn.addEventListener("click", function () {
      if (!dialog) return;
      openDialog();
    });
  });

  if (dialog) {
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeDialog();
    });
    dialog.addEventListener("close", restoreFocus);
  }

  // Robust focus trap: Tab / Shift+Tab wrap inside the dialog, Escape closes.
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      if (dialog && dialog.open) {
        event.preventDefault();
        closeDialog();
      }
      // mobile route is handled below but keep a single Escape path
      return;
    }
    if (event.key !== "Tab" || !dialog || !dialog.open) return;
    var items = focusableIn(dialog);
    if (!items.length) { event.preventDefault(); return; }
    var first = items[0];
    var last = items[items.length - 1];
    var active = document.activeElement;
    var inside = !!active && dialog.contains(active);
    if (event.shiftKey) {
      if (!inside || active === first) {
        event.preventDefault();
        last.focus();
      }
    } else {
      if (!inside || active === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  /* ---------------- mobile route: Escape closes ---------------- */

  var routeMobile = document.querySelector(".route-mobile");
  if (routeMobile) {
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      if (!routeMobile.open) return;
      routeMobile.open = false;
      var summary = routeMobile.querySelector("summary");
      if (summary) summary.focus();
    });
  }

  /* ---------------- dials (tab pattern, progressive) ---------------- */

  function initDial(root) {
    var nav = root.querySelector("[data-dial-nav]");
    var buttons = nav ? Array.prototype.slice.call(nav.querySelectorAll("button")) : [];
    var panels = Array.prototype.slice.call(root.querySelectorAll("[data-dial-panel]"));
    if (!nav || buttons.length < 2 || buttons.length !== panels.length) return;

    nav.setAttribute("role", "tablist");
    nav.setAttribute("aria-label", root.getAttribute("data-label") || "Options");

    buttons.forEach(function (button, i) {
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", "false");
      button.setAttribute("tabindex", "-1");
      panels[i].setAttribute("role", "tabpanel");
      panels[i].setAttribute("aria-labelledby", button.id);

      button.addEventListener("click", function () {
        select(i, false);
      });

      button.addEventListener("keydown", function (event) {
        var next = null;
        if (event.key === "ArrowRight") next = (i + 1) % buttons.length;
        else if (event.key === "ArrowLeft") next = (i - 1 + buttons.length) % buttons.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = buttons.length - 1;
        if (next === null) return;
        event.preventDefault();
        select(next, true);
      });
    });

    function select(index, moveFocus) {
      buttons.forEach(function (button, i) {
        var active = i === index;
        button.setAttribute("aria-selected", active ? "true" : "false");
        button.setAttribute("tabindex", active ? "0" : "-1");
        if (active) {
          panels[i].setAttribute("data-active", "");
        } else {
          panels[i].removeAttribute("data-active");
        }
      });
      if (moveFocus) buttons[index].focus();

      var ring = root.getAttribute("data-ring");
      if (ring) {
        var target = document.querySelector(ring);
        if (target) target.setAttribute("data-current", String(index));
      }
    }

    select(0, false);
    root.setAttribute("data-ready", "");
  }

  Array.prototype.forEach.call(document.querySelectorAll("[data-dial]"), initDial);

  /* ---------------- prep checklist ---------------- */

  var prep = document.querySelector("[data-prep]");
  if (prep) {
    var boxes = Array.prototype.slice.call(prep.querySelectorAll('input[type="checkbox"]'));
    var count = prep.querySelector("[data-prep-count]");
    var fill = prep.querySelector(".prep-fill");
    var reset = prep.querySelector("[data-prep-reset]");

    function update() {
      var done = boxes.filter(function (box) { return box.checked; }).length;
      if (count) {
        count.textContent = done === 1 ? "1 of " + boxes.length + " done" : done + " of " + boxes.length + " done";
      }
      if (fill) fill.style.setProperty("--p", String(done / boxes.length));
    }

    boxes.forEach(function (box) { box.addEventListener("change", update); });

    if (reset) {
      reset.addEventListener("click", function () {
        boxes.forEach(function (box) { box.checked = false; });
        update();
        var first = boxes[0];
        if (first) first.focus();
      });
    }

    update();
  }

  /* ---------------- table planner ---------------- */

  var planner = document.querySelector("[data-planner]");
  if (planner) {
    var range = planner.querySelector("[data-planner-range]");
    var out = planner.querySelector("[data-planner-guests]");
    var figure = planner.querySelector("[data-planner-figure]");
    var sentence = planner.querySelector("[data-planner-sentence]");

    function n(value, digits) {
      return String(value).padStart(digits, "0");
    }

    function longTable(count) {
      var perSide = Math.ceil(count / 2);
      var bottom = perSide;
      var top = count - bottom;
      var left = 64;
      var width = 512;
      // seats are spread evenly along the table, not bunched at its centre
      var step = width / perSide;
      var startX = left + step / 2;
      var r = Math.max(11, Math.min(17, step / 2.4));
      var parts = [];

      parts.push('<rect class="board" x="' + left + '" y="118" width="' + width + '" height="72" rx="4"/>');
      parts.push('<text class="planner-caption" x="' + (left + width / 2) + '" y="44" text-anchor="middle">long table · ' + count + ' places</text>');

      // The host is seat one and sits on the near side (bottom row, leftmost),
      // matching the sentence that describes the drawing.
      var seat = 1;
      for (var j = 0; j < bottom; j++) {
        var x2 = startX + step * j;
        parts.push('<circle class="seat' + (seat === 1 ? " seat-host" : "") + '" cx="' + x2 + '" cy="222" r="' + r + '"/>');
        parts.push('<text class="seat-label" x="' + x2 + '" y="222">' + seat + "</text>");
        seat++;
      }
      for (var i = 0; i < top; i++) {
        var x = startX + step * i;
        parts.push('<circle class="seat' + (seat === 1 ? " seat-host" : "") + '" cx="' + x + '" cy="86" r="' + r + '"/>');
        parts.push('<text class="seat-label" x="' + x + '" y="86">' + seat + "</text>");
        seat++;
      }
      return parts.join("");
    }

    function roundTables(count) {
      var tables = count <= 8 ? 1 : count <= 16 ? 2 : 3;
      var base = Math.floor(count / tables);
      var remainder = count - base * tables;
      var sizes = [];
      for (var t = 0; t < tables; t++) sizes.push(base + (t < remainder ? 1 : 0));

      var slot = 640 / tables;
      var parts = [];
      var seat = 1;
      sizes.forEach(function (size, ti) {
        var cx = slot * ti + slot / 2;
        var cy = 156;
        var rx = 54;
        var ry = 42;
        parts.push('<ellipse class="board" cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '"/>');
        parts.push('<text class="planner-caption" x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle">' + size + "</text>");
        for (var k = 0; k < size; k++) {
          var angle = (k / size) * Math.PI * 2 - Math.PI / 2;
          var sx = cx + Math.cos(angle) * (rx + 22);
          var sy = cy + Math.sin(angle) * (ry + 20);
          parts.push('<circle class="seat' + (seat === 1 ? " seat-host" : "") + '" cx="' + sx.toFixed(1) + '" cy="' + sy.toFixed(1) + '" r="13"/>');
          parts.push('<text class="seat-label" x="' + sx.toFixed(1) + '" y="' + sy.toFixed(1) + '">' + seat + "</text>");
          seat++;
        }
      });
      return parts.join("");
    }

    function render() {
      var count = parseInt(range.value, 10);
      var shape = planner.querySelector('input[name="table-shape"]:checked').value;
      if (out) out.textContent = String(count);

      var markup =
        '<svg class="planner-svg" viewBox="0 0 640 268" role="img" aria-label="' +
        (shape === "long" ? "A long table set for " + count : "Round tables set for " + count) +
        '">' + (shape === "long" ? longTable(count) : roundTables(count)) + "</svg>";

      if (figure) figure.innerHTML = markup;

      if (sentence) {
        if (shape === "long") {
          var perSide = Math.ceil(count / 2);
          var bottom = perSide;
          var top = count - bottom;
          sentence.textContent =
            "A long table for " + count + ": " + top + " up the far side, " + bottom +
            " down the near side, and the host at the near left corner.";
        } else {
          var tables = count <= 8 ? 1 : count <= 16 ? 2 : 3;
          var base = Math.floor(count / tables);
          var rem = count - base * tables;
          var list = [];
          for (var i = 0; i < tables; i++) list.push(base + (i < rem ? 1 : 0));
          var words = { 1: "One", 2: "Two", 3: "Three" };
          sentence.textContent =
            words[tables] + (tables === 1 ? " round table, seating " : " round tables, seating ") +
            (list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list[list.length - 1] : String(list[0])) +
            ". The host moves between them rather than sitting at the head.";
        }
      }
    }

    range.addEventListener("input", render);
    Array.prototype.forEach.call(planner.querySelectorAll('input[name="table-shape"]'), function (radio) {
      radio.addEventListener("change", render);
    });
    render();
  }

  /* ---------------- print ---------------- */

  Array.prototype.forEach.call(document.querySelectorAll("[data-print]"), function (button) {
    button.addEventListener("click", function () {
      window.print();
    });
  });

  /* ---------------- keyboard hint for dials ---------------- */

  Array.prototype.forEach.call(document.querySelectorAll("[data-dial]"), function (root) {
    var hint = root.querySelector("[data-dial-hint]");
    if (hint) hint.hidden = false;
  });

  // keep the reference so bundlers do not strip it; used by dial sections that move
  void reduceMotion;
})();
