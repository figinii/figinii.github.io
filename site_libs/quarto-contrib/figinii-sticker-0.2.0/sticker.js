// Fills every `.album-count` with "<collected> / <total> collected".
document.addEventListener("DOMContentLoaded", function () {
  var pad = function (n) { return String(n).padStart(2, "0"); };
  var total = document.querySelectorAll(".sticker").length;
  var collected = document.querySelectorAll(".sticker-collected").length;
  document.querySelectorAll(".album-count").forEach(function (el) {
    el.textContent = pad(collected) + " / " + pad(total) + " collected";
  });
});

// On a plain click, peels the sticker image off from the bottom-right corner (Peel.js), leaves
// a dashed empty slot in the image's shape (outline traced with d3-contour), then follows the
// link. Back navigation restores the sticker. The outline is traced ahead of time, when the
// page is idle and again on hover, so the peel starts on the click itself.
(function () {
  var DURATION = 1000;
  var RIM = 2;
  var PAD = 6;
  var cache = new WeakMap();

  function easeOut(t) {
    return 1 - (1 - t) * (1 - t);
  }

  function ringArea(ring) {
    var sum = 0;
    for (var k = 0, n = ring.length; k < n; k++) {
      var p = ring[k];
      var q = ring[(k + 1) % n];
      sum += p[0] * q[1] - q[0] * p[1];
    }
    return Math.abs(sum / 2);
  }

  // Traces the image outline (grown by RIM px). Returns the slot markup and a sample of the
  // shape's pixels, in image coordinates.
  function trace(img, w, h) {
    var cw = w + 2 * PAD;
    var ch = h + 2 * PAD;
    var canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    var ctx = canvas.getContext("2d");
    for (var i = 0; i < 16; i++) {
      var a = (i / 16) * 2 * Math.PI;
      ctx.drawImage(img, PAD + RIM * Math.cos(a), PAD + RIM * Math.sin(a), w, h);
    }
    var data = ctx.getImageData(0, 0, cw, ch).data;
    var alpha = new Float64Array(cw * ch);
    for (var j = 0; j < alpha.length; j++) alpha[j] = data[j * 4 + 3] / 255;
    d3.blur2({ data: alpha, width: cw, height: ch }, 1.5);

    var pixels = [];
    for (var y = 0; y < ch; y += 2) {
      for (var x = 0; x < cw; x += 2) {
        if (alpha[y * cw + x] > 0.5) pixels.push([x - PAD, y - PAD]);
      }
    }

    var shape = d3.contours().size([cw, ch]).thresholds([0.5])(alpha)[0];
    var d = shape.coordinates
      .map(function (polygon) { return polygon[0]; })
      .filter(function (ring) { return ringArea(ring) > 40; })
      .map(function (ring) {
        return "M" + ring.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join("L") + "Z";
      })
      .join("");
    var slot = '<svg class="sticker-slot" width="' + cw + '" height="' + ch + '" style="left:' + -PAD
      + "px;top:" + -PAD + 'px" aria-hidden="true"><path d="' + d + '"/></svg>';
    return { slot: slot, pixels: pixels };
  }

  // Returns the traced outline for the link's image at its current size, tracing if needed.
  function prepare(link) {
    var img = link.querySelector(".sticker-img");
    if (!img || !img.complete || !img.naturalWidth || typeof window.d3 !== "object") return null;
    var w = img.offsetWidth;
    var h = img.offsetHeight;
    var entry = cache.get(link);
    if (entry && entry.w === w && entry.h === h) return entry;
    try {
      entry = trace(img, w, h);
    } catch (error) {
      entry = { slot: '<span class="sticker-slot-fill"></span>', pixels: [] };
    }
    entry.w = w;
    entry.h = h;
    cache.set(link, entry);
    return entry;
  }

  // First point in time along the peel path where the fold reaches the shape, so the
  // animation skips the empty corner of the image box.
  function startTime(peel, entry) {
    var cx = entry.w;
    var cy = entry.h;
    var pixels = entry.pixels;
    if (!pixels.length) return 0;
    for (var t = 0; t < 1; t += 0.005) {
      var p = peel.path.getPointForTime(t);
      for (var i = 0; i < pixels.length; i++) {
        var x = pixels[i][0];
        var y = pixels[i][1];
        var toCorner = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        var toPeel = (x - p.x) * (x - p.x) + (y - p.y) * (y - p.y);
        if (toCorner < toPeel) return Math.max(0, t - 0.01);
      }
    }
    return 0;
  }

  function buildPeel(img, entry) {
    var w = entry.w;
    var h = entry.h;
    var box = document.createElement("span");
    box.className = "sticker-peel peel";
    box.style.width = w + "px";
    box.style.height = h + "px";
    box.style.setProperty("--sticker-src", 'url("' + img.currentSrc + '")');

    var top = document.createElement("span");
    top.className = "peel-top";
    var back = document.createElement("span");
    back.className = "peel-back";
    back.innerHTML = '<span class="sticker-backing"></span>';
    var bottom = document.createElement("span");
    bottom.className = "peel-bottom";
    bottom.innerHTML = entry.slot;

    img.parentNode.insertBefore(box, img);
    top.appendChild(img);
    box.appendChild(top);
    box.appendChild(back);
    box.appendChild(bottom);

    var peel = new Peel(box, {
      topShadow: false,
      backShadow: false,
      backReflection: true,
      backReflectionAlpha: 0.25,
      bottomShadowDarkAlpha: 0.35,
      bottomShadowLightAlpha: 0.05,
    });
    peel.setPeelPath(w, h, w * 0.6, h * 0.2, w * 0.1, -h * 0.1, -w * 0.6, -h * 0.9);
    peel.setFadeThreshold(0.75);
    return peel;
  }

  function restore(link) {
    var box = link.querySelector(".sticker-peel");
    if (!box) return;
    var img = box.querySelector(".sticker-img");
    box.parentNode.insertBefore(img, box);
    box.remove();
    link.classList.remove("is-peeling");
  }

  function prepareWhenIdle(link) {
    var img = link.querySelector(".sticker-img");
    if (!img) return;
    var run = function () {
      var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 200); };
      idle(function () { prepare(link); });
    };
    if (img.complete) run();
    else img.addEventListener("load", run, { once: true });
  }

  window.addEventListener("load", function () {
    document.querySelectorAll("a.sticker-collected").forEach(prepareWhenIdle);
  });

  ["pointerenter", "pointerdown", "focusin"].forEach(function (type) {
    document.addEventListener(type, function (event) {
      var link = event.target.closest && event.target.closest("a.sticker-collected");
      if (link) prepare(link);
    }, true);
  });

  document.addEventListener("click", function (event) {
    var link = event.target.closest("a.sticker-collected");
    if (!link || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.target && link.target !== "_self") return;
    if (typeof window.Peel !== "function" || typeof window.d3 !== "object") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (link.classList.contains("is-peeling")) return;
    var img = link.querySelector(".sticker-img");
    var entry = prepare(link);
    if (!entry) return;

    event.preventDefault();
    link.classList.add("is-peeling");
    var peel = buildPeel(img, entry);
    var slot = link.querySelector(".peel-bottom");
    var t0 = startTime(peel, entry);
    peel.setTimeAlongPath(t0);
    slot.style.opacity = 0;
    var start = performance.now();

    function frame(now) {
      var t = Math.min((now - start) / DURATION, 1);
      var p = easeOut(t);
      peel.setTimeAlongPath(t0 + (1 - t0) * p);
      slot.style.opacity = Math.min(1, p * 4);
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        window.location.href = link.href;
      }
    }
    requestAnimationFrame(frame);
  });

  window.addEventListener("pageshow", function (event) {
    if (!event.persisted) return;
    document.querySelectorAll("a.sticker-collected.is-peeling").forEach(restore);
  });
})();
