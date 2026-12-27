/* Skeleton cursor presses. Animates the original image itself: no redrawn art, no extra GIFs.
   Use:  <script src="skeleton-press.js" data-idle="URL of your skeleton GIF" data-press="wrist" defer></script>
   data-press  "wrist" (default), "finger", "two" or "push".
   data-only   optional. CSS selector, e.g. "a, button". Presses only on those elements.
   To give one element its own press:  <button data-skeleton="finger">
   The joint positions below are measured on IMG_SHAKETHAT_SKELETON_03.gif (40 x 55). */
(function () {
  var tag = document.currentScript;
  var URL_IDLE = (tag && tag.getAttribute('data-idle')) ||
    'https://nathalielawhead.com/candybox/new_theme_images/IMG_SHAKETHAT_SKELETON_03.gif';
  var PRESS = (tag && tag.getAttribute('data-press')) || 'wrist';
  var ONLY = tag && tag.getAttribute('data-only');

  var W = 40, H = 55, PAD = 14;       // image size, and spare room around it for the movement
  var TIP = [11, 2];                  // index fingertip = the click point
  var WRIST = [26, 52];
  // Parts of the image as [x, y, width, height] boxes, the joint each part turns on, and the
  // part it hangs from. Drawn in this order, so the palm covers the joints.
  var PARTS = [
    { id: 'thumb',  joint: [14, 45], boxes: [[0, 25, 10, 12], [0, 37, 15, 9]] },
    { id: 'midTip', joint: [25, 15], on: 'mid', boxes: [[21, 0, 8, 16]] },
    { id: 'mid',    joint: [27, 41], boxes: [[21, 13, 8, 24], [29, 0, 11, 37], [22, 37, 18, 6]] },
    { id: 'tip',    joint: [13, 14], on: 'finger', boxes: [[8, 0, 13, 16]] },
    { id: 'finger', joint: [16, 28], on: 'index', boxes: [[8, 13, 13, 17]] },
    { id: 'index',  joint: [18, 41], boxes: [[8, 27, 13, 10], [16, 37, 6, 6]] },
    { id: 'palm',   joint: [26, 52], boxes: [[15, 39, 25, 5], [10, 44, 30, 11]] }
  ];
  var ORDER = ['thumb', 'mid', 'midTip', 'index', 'finger', 'tip', 'palm'];   // parents first

  // A pose lists only what differs from rest. wrist = tilt in degrees (minus = back, plus = into
  // the page). size = distance (smaller = further in). y = fingertip offset. For each part:
  // name = turn in degrees, nameLen = its length as seen from the front.
  var REST = { wrist: 0, size: 1, y: 0 };
  PARTS.forEach(function (p) { REST[p.id] = 0; REST[p.id + 'Len'] = 1; });
  function P(o) { var p = {}; for (var k in REST) p[k] = k in o ? o[k] : REST[k]; return p; }
  function easeOut(t) { return 1 - (1 - t) * (1 - t); }
  function easeIn(t) { return t * t; }
  function easeBoth(t) { return t * t * (3 - 2 * t); }
  // down = [pose, milliseconds, easing] steps to pressed; up = steps back to rest.
  var PRESSES = {
    // The whole hand hinges at the wrist, finger stiff.
    wrist: {
      down: [
        [P({ wrist: -22, index: -2, mid: 3, thumb: -7, y: -2 }), 80, easeBoth],
        [P({ wrist: 35, index: 1, mid: -1, thumb: 8, midLen: .9, midTipLen: .9 }), 90, easeIn],
        [P({ wrist: 42, index: 4, mid: -3, thumb: 12, indexLen: .94, fingerLen: .94, tipLen: .94, midLen: .84, midTipLen: .84, y: 1 }), 80, easeOut]],
      up: [[P({ wrist: -7, index: -1, mid: 1, thumb: -2, y: -1 }), 150, easeBoth], [REST, 110, easeBoth]]
    },
    // Only the index finger works: lifts, bends at the knuckle and middle joint, pushes.
    finger: {
      down: [
        [P({ finger: 7, tip: 5, thumb: -3, wrist: -4, y: -2 }), 70, easeBoth],
        [P({ finger: 5, tip: -48, fingerLen: .82, tipLen: .9, midTip: -5, thumb: 5, wrist: 5 }), 80, easeIn],
        [P({ finger: 9, tip: -62, fingerLen: .72, tipLen: .86, midTip: -9, midLen: .97, thumb: 9, wrist: 9, y: 1 }), 80, easeOut]],
      up: [[P({ finger: 3, tip: 2, thumb: -1, y: -1 }), 140, easeBoth], [REST, 90, easeBoth]]
    },
    // Index and middle finger bend down together, the hand leans in behind them.
    two: {
      down: [
        [P({ finger: 6, tip: 4, mid: 2, midTip: 8, thumb: -6, wrist: -10, y: -2 }), 80, easeBoth],
        [P({ finger: 3, tip: -40, fingerLen: .82, tipLen: .9, midLen: .86, midTip: -34, midTipLen: .85, thumb: 8, wrist: 14 }), 90, easeIn],
        [P({ finger: 7, tip: -54, fingerLen: .72, tipLen: .85, midLen: .78, midTip: -48, midTipLen: .8, thumb: 13, wrist: 20, y: 1 }), 80, easeOut]],
      up: [[P({ finger: 2, tip: 1, midTip: 3, thumb: -2, wrist: -3, y: -1 }), 150, easeBoth], [REST, 100, easeBoth]]
    },
    // The arm drives the hand straight in; the finger buckles a little on contact.
    push: {
      down: [
        [P({ size: 1.1, thumb: -4, mid: 1, y: -2 }), 70, easeBoth],
        [P({ size: .86, wrist: 6, thumb: 2 }), 80, easeIn],
        [P({ size: .8, wrist: 10, finger: 9, tip: -20, fingerLen: .88, tipLen: .92, thumb: 8, mid: -1, midTip: -6, y: 1 }), 80, easeOut]],
      up: [[P({ size: 1.03, thumb: -1, y: -1 }), 140, easeBoth], [REST, 90, easeBoth]]
    }
  };

  // Draws the hand on its own canvas. scale = screen pixels per image pixel.
  function makeHand(img, scale, onRest) {
    var cv = document.createElement('canvas');
    cv.width = (W + 2 * PAD) * scale; cv.height = (H + 2 * PAD) * scale;
    var cx = cv.getContext('2d');
    var cuts = PARTS.map(function () {
      var c = document.createElement('canvas'); c.width = W + 4; c.height = H + 4; return c;   // 2px clear edge
    });
    var pose = REST, from, steps = null, step, began, kind = PRESSES.wrist, held = false, stage = 'rest';

    function draw(p) {
      var a = p.wrist * Math.PI / 180;
      var near = p.size * (1 - .2 * Math.sin(a));              // closer looks bigger, further looks smaller
      var hand = new DOMMatrix().translateSelf(WRIST[0], WRIST[1])
        .scaleSelf(near, near * Math.cos(a)).translateSelf(-WRIST[0], -WRIST[1]);
      var m = {}, turn = {};
      ORDER.forEach(function (id) {
        var q = PARTS.find(function (v) { return v.id === id; }), j = q.joint, at = { x: j[0], y: j[1] };
        turn[id] = p[id] + (q.on ? turn[q.on] : 0);
        if (q.on) at = m[q.on].transformPoint(new DOMPoint(j[0], j[1]));   // joint follows its parent
        m[id] = new DOMMatrix().translate(at.x, at.y).rotate(turn[id]).scale(1, p[id + 'Len']).translate(-j[0], -j[1]);
      });
      for (var id in m) m[id] = hand.multiply(m[id]);
      // Keep the fingertip on the click point, landing on whole screen pixels.
      var t = m.tip.transformPoint(new DOMPoint(TIP[0], TIP[1]));
      var dx = Math.round((TIP[0] - t.x + PAD) * scale), dy = Math.round((TIP[1] + p.y - t.y + PAD) * scale);

      cx.setTransform(1, 0, 0, 1, 0, 0);
      cx.clearRect(0, 0, cv.width, cv.height);
      PARTS.forEach(function (q, i) {
        var c = cuts[i].getContext('2d');
        c.clearRect(0, 0, W + 4, H + 4);
        q.boxes.forEach(function (b) { c.drawImage(img, b[0], b[1], b[2], b[3], b[0] + 2, b[1] + 2, b[2], b[3]); });
        var k = m[q.id];
        cx.setTransform(k.a * scale, k.b * scale, k.c * scale, k.d * scale, k.e * scale + dx, k.f * scale + dy);
        cx.imageSmoothingEnabled = false;           // nearest pixel: only the image's own colours
        cx.drawImage(cuts[i], -2, -2);
      });
    }
    function run(list, name) {
      stage = name; from = pose; step = 0; began = performance.now();
      if (!steps) { steps = list; requestAnimationFrame(tick); } else steps = list;
    }
    function tick(now) {
      if (!steps) return;
      var s = steps[step], t = Math.max(0, now - began) / s[1];
      while (t >= 1) {
        pose = from = s[0]; began += s[1]; step++;
        if (step === steps.length) {
          if (stage === 'down' && !held) { run(kind.up, 'up'); s = steps[0]; t = 0; break; }
          steps = null; draw(pose);
          if (stage === 'up') { stage = 'rest'; if (onRest) onRest(); } else stage = 'pushed';
          return;
        }
        s = steps[step]; t = Math.max(0, now - began) / s[1];
      }
      var e = s[2](t), p = {};
      for (var k in from) p[k] = from[k] + (s[0][k] - from[k]) * e;
      pose = p; draw(p);
      requestAnimationFrame(tick);
    }
    draw(REST);
    return {
      canvas: cv,
      pose: function (p) { pose = p; draw(p); },
      press: function (name) { kind = PRESSES[name] || PRESSES.wrist; held = true; run(kind.down, 'down'); },
      release: function () { held = false; if (stage === 'pushed') run(kind.up, 'up'); }
    };
  }
  window.skeletonHand = { make: makeHand, url: URL_IDLE, presses: PRESSES };

  function start() {
    var css = document.createElement('style');
    css.textContent =
      'html.skeleton-cursor, html.skeleton-cursor * { cursor: none !important; }' +
      '.skeleton-hand { position: fixed !important; left: 0; top: 0; margin: 0 !important;' +
      ' padding: 0 !important; border: 0 !important; max-width: none !important;' +
      ' pointer-events: none !important; z-index: 2147483647; opacity: 0;' +
      ' image-rendering: pixelated; }';
    document.head.appendChild(css);

    var idle = document.createElement('img');
    idle.alt = ''; idle.className = 'skeleton-hand'; idle.setAttribute('aria-hidden', 'true');
    // If the image can't load, nothing below runs and the normal CSS cursor stays.
    idle.onload = function () {
      var x = 0, y = 0, inside = false, moving = false;
      var hand = makeHand(idle, Math.max(1, Math.round(window.devicePixelRatio || 1)), function () {
        moving = false; show();
      });
      var cv = hand.canvas;
      cv.className = 'skeleton-hand'; cv.setAttribute('aria-hidden', 'true');
      cv.style.width = W + 2 * PAD + 'px'; cv.style.height = H + 2 * PAD + 'px';
      document.body.appendChild(cv);

      function show() {
        document.documentElement.classList.toggle('skeleton-cursor', inside);
        var l = Math.round(x) - TIP[0], t = Math.round(y) - TIP[1];
        idle.style.transform = 'translate(' + l + 'px,' + t + 'px)';
        cv.style.transform = 'translate(' + (l - PAD) + 'px,' + (t - PAD) + 'px)';
        idle.style.opacity = inside && !moving ? 1 : 0;
        cv.style.opacity = inside && moving ? 1 : 0;
      }
      function track(e) {
        inside = e.pointerType === 'mouse';         // leave touch and pen alone
        x = e.clientX; y = e.clientY;
        if (!e.buttons) hand.release();
        show();
      }
      addEventListener('pointermove', track, true);
      addEventListener('pointerdown', function (e) {
        track(e);
        var el = e.target.closest ? e.target : null, own = el && el.closest('[data-skeleton]');
        if (!inside || (ONLY && !(el && el.closest(ONLY)))) return;
        moving = true; hand.press(own ? own.getAttribute('data-skeleton') : PRESS); show();
      }, true);
      addEventListener('pointerup', hand.release, true);
      addEventListener('pointercancel', hand.release, true);
      addEventListener('blur', hand.release);
      document.addEventListener('mouseout', function (e) {
        if (!e.relatedTarget) { inside = false; show(); }
      });
    };
    idle.src = URL_IDLE;
    document.body.appendChild(idle);
  }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
