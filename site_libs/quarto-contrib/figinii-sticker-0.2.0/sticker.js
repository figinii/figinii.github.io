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
// link. Back navigation restores the sticker.
(function () {
  var DURATION = 1000;

  function easeInOut(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  // Returns an SVG path of the image outline, grown by `rim` px, in a (w + 2 * pad)-wide frame.
  function outlinePath(img, w, h, rim, pad) {
    var cw = w + 2 * pad;
    var ch = h + 2 * pad;
    var canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    var ctx = canvas.getContext("2d");
    for (var i = 0; i < 16; i++) {
      var a = (i / 16) * 2 * Math.PI;
      ctx.drawImage(img, pad + rim * Math.cos(a), pad + rim * Math.sin(a), w, h);
    }
    var data = ctx.getImageData(0, 0, cw, ch).data;
    var alpha = new Float64Array(cw * ch);
    for (var j = 0; j < alpha.length; j++) alpha[j] = data[j * 4 + 3] / 255;
    d3.blur2({ data: alpha, width: cw, height: ch }, 1.5);

    function area(ring) {
      var sum = 0;
      for (var k = 0, n = ring.length; k < n; k++) {
        var p = ring[k];
        var q = ring[(k + 1) % n];
        sum += p[0] * q[1] - q[0] * p[1];
      }
      return Math.abs(sum / 2);
    }

    var shape = d3.contours().size([cw, ch]).thresholds([0.5])(alpha)[0];
    return shape.coordinates
      .map(function (polygon) { return polygon[0]; })
      .filter(function (ring) { return area(ring) > 40; })
      .map(function (ring) {
        return "M" + ring.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join("L") + "Z";
      })
      .join("");
  }

  // Dashed empty slot in the image's shape, like the "Coming soon" placeholders.
  function buildSlot(img, w, h) {
    var rim = 2;
    var pad = 6;
    try {
      var d = outlinePath(img, w, h, rim, pad);
      return '<svg class="sticker-slot" width="' + (w + 2 * pad) + '" height="' + (h + 2 * pad)
        + '" style="left:' + -pad + "px;top:" + -pad + 'px" aria-hidden="true"><path d="' + d + '"/></svg>';
    } catch (error) {
      return '<span class="sticker-slot-fill"></span>';
    }
  }

  function buildPeel(link, img) {
    var w = img.offsetWidth;
    var h = img.offsetHeight;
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
    bottom.innerHTML = buildSlot(img, w, h);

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

  document.addEventListener("click", function (event) {
    var link = event.target.closest("a.sticker-collected");
    if (!link || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.target && link.target !== "_self") return;
    if (typeof window.Peel !== "function" || typeof window.d3 !== "object") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var img = link.querySelector(".sticker-img");
    if (!img || !img.complete || link.classList.contains("is-peeling")) return;

    event.preventDefault();
    link.classList.add("is-peeling");
    var peel = buildPeel(link, img);
    var slot = link.querySelector(".peel-bottom");
    var start = performance.now();

    function frame(now) {
      var t = Math.min((now - start) / DURATION, 1);
      var p = easeInOut(t);
      peel.setTimeAlongPath(p);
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
