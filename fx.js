/* ==========================================================
   fx.js — animações do carrinho
   O produto voa em curva até a sacola, a sacola dá um pulo,
   o contador “estala” e um punhado de confete sai do botão.
   Tudo respeita “reduzir movimento” do sistema.
   ========================================================== */
(function (global) {
  'use strict';
  var S = global.Shop;

  function css(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }
  function palette() { return [css('--accent', '#ffd60a'), '#ffffff', css('--brand', '#1c2fd0'), '#ff5d73', '#2ec4b6']; }
  function bez(t, a, b, c) {
    var u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * b.x + t * t * c.x, y: u * u * a.y + 2 * u * t * b.y + t * t * c.y };
  }
  function restart(el, cls) {
    if (!el) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    el.addEventListener('animationend', function h(e) { if (e.target === el) { el.classList.remove(cls); el.removeEventListener('animationend', h); } });
  }

  // produto voando até o carrinho
  function flyToCart(src, rect, targetEl) {
    return new Promise(function (resolve) {
      var tr = targetEl && targetEl.getBoundingClientRect();
      if (S.reduced() || !rect || !tr || !tr.width) { resolve(); return; }
      var size = Math.max(64, Math.min(rect.width, rect.height, 150));
      var p0 = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      var p2 = { x: tr.left + tr.width / 2, y: tr.top + tr.height / 2 };
      var lift = Math.max(140, Math.abs(p0.y - p2.y) * 0.55);
      var p1 = { x: (p0.x + p2.x) / 2 + (p0.x < p2.x ? -40 : 40), y: Math.min(p0.y, p2.y) - lift };
      var dur = 980, steps = 22, i;

      var el = document.createElement('div');
      el.className = 'fly';
      el.style.width = el.style.height = size + 'px';
      el.style.backgroundImage = 'url("' + String(src).replace(/"/g, '%22') + '")';
      document.body.appendChild(el);

      var frames = [];
      for (i = 0; i <= steps; i++) {
        var t = i / steps, p = bez(t, p0, p1, p2);
        var sc = 1 - 0.82 * Math.pow(t, 1.6);
        frames.push({
          transform: 'translate(' + (p.x - size / 2) + 'px,' + (p.y - size / 2) + 'px) scale(' + sc + ') rotate(' + (t * 330) + 'deg)',
          borderRadius: (4 + t * 46) + '%',
          opacity: t > 0.94 ? 0.2 : 1,
          offset: t
        });
      }
      var trails = [];
      for (i = 1; i <= 9; i++) {
        var tt = i / 10, pp = bez(tt, p0, p1, p2);
        var d = document.createElement('i');
        d.className = 'trail';
        d.style.left = pp.x + 'px'; d.style.top = pp.y + 'px';
        d.style.animationDelay = Math.round(tt * dur * 0.82) + 'ms';
        document.body.appendChild(d); trails.push(d);
      }
      var anim = el.animate(frames, { duration: dur, easing: 'cubic-bezier(.5,.02,.35,1)', fill: 'forwards' });
      var done = false;
      function finish() {
        if (done) return; done = true;
        el.remove(); resolve();
        setTimeout(function () { trails.forEach(function (n) { n.remove(); }); }, 700);
      }
      anim.onfinish = finish;
      setTimeout(finish, dur + 200);
    });
  }

  // confete de papel picado saindo do ponto clicado
  function burst(x, y, n) {
    if (S.reduced()) return;
    var colors = palette(); n = n || 16;
    for (var i = 0; i < n; i++) {
      var el = document.createElement('i');
      el.className = 'spark';
      var a = Math.random() * Math.PI * 2, dist = 46 + Math.random() * 74;
      var dx = Math.cos(a) * dist, dy = Math.sin(a) * dist, sz = 6 + Math.random() * 6;
      el.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + sz + 'px;height:' + (Math.random() > .5 ? sz : sz * 1.9) + 'px;background:' + colors[i % colors.length] + ';';
      document.body.appendChild(el);
      (function (node) {
        var an = node.animate([
          { transform: 'translate(-50%,-50%) rotate(0deg) scale(1)', opacity: 1 },
          { transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + (dy + 36) + 'px)) rotate(' + (Math.random() * 540 - 270) + 'deg) scale(.2)', opacity: 0 }
        ], { duration: 650 + Math.random() * 400, easing: 'cubic-bezier(.12,.7,.3,1)', fill: 'forwards' });
        an.onfinish = function () { node.remove(); };
      })(el);
    }
  }

  // chuva de confete (pedido enviado)
  function confetti() {
    if (S.reduced()) return;
    var colors = palette(), W = window.innerWidth, H = window.innerHeight;
    for (var i = 0; i < 90; i++) {
      var el = document.createElement('i');
      el.className = 'confetti';
      var w = 6 + Math.random() * 7, h = 10 + Math.random() * 10;
      el.style.cssText = 'width:' + w + 'px;height:' + h + 'px;background:' + colors[i % colors.length] + ';left:' + (Math.random() * W) + 'px;';
      document.body.appendChild(el);
      (function (node) {
        var drift = (Math.random() - .5) * 220;
        var an = node.animate([
          { transform: 'translate(0,-30px) rotate(0deg)', opacity: 1 },
          { transform: 'translate(' + drift + 'px,' + (H + 40) + 'px) rotate(' + (360 + Math.random() * 720) + 'deg)', opacity: 1 }
        ], { duration: 1700 + Math.random() * 1700, delay: Math.random() * 450, easing: 'cubic-bezier(.3,.2,.5,1)', fill: 'forwards' });
        an.onfinish = function () { node.remove(); };
      })(el);
    }
  }

  // “+1” subindo do carrinho
  function floatText(target, text) {
    if (S.reduced() || !target) return;
    var r = target.getBoundingClientRect();
    var el = document.createElement('i');
    el.className = 'float-plus'; el.textContent = text;
    el.style.left = (r.left + r.width / 2 - 14) + 'px'; el.style.top = (r.bottom - 6) + 'px';
    document.body.appendChild(el);
    var an = el.animate([
      { transform: 'translateY(0) scale(.5)', opacity: 0 },
      { transform: 'translateY(8px) scale(1.15)', opacity: 1, offset: .2 },
      { transform: 'translateY(34px) scale(1)', opacity: 0 }
    ], { duration: 900, easing: 'ease-out', fill: 'forwards' });
    an.onfinish = function () { el.remove(); };
  }

  // contagem animada de valores (total do carrinho)
  function tween(el, to, fmt) {
    var from = parseFloat(el.dataset.v || '0'); el.dataset.v = to;
    if (S.reduced() || from === to) { el.textContent = fmt(to); return; }
    var t0 = performance.now(), dur = 480;
    function step(t) {
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (k < 1 && el.isConnected) requestAnimationFrame(step); else el.textContent = fmt(to);
    }
    requestAnimationFrame(step);
  }

  global.Shop.FX = { flyToCart: flyToCart, burst: burst, confetti: confetti, floatText: floatText, tween: tween, restart: restart };
})(window);
