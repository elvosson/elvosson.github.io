// Elvosson – prohlížeč fotek na celou obrazovku a jemné animace
{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nav = document.querySelector('.nav');
  const hero = document.querySelector('.hero');
  const par = [...document.querySelectorAll('.cover, .st')];
  const words = [...document.querySelectorAll('.words')];
  let lastY = scrollY, ticking = false;

  // jeden výpočet na snímek: navigace, paralaxa, rozsvěcení slov
  const frame = () => {
    ticking = false;
    const vh = innerHeight, y = scrollY;
    if (nav) {
      nav.classList.toggle('solid', y > 80);
      if (Math.abs(y - lastY) > 4) nav.classList.toggle('hide', y > lastY && y > vh * 0.6 && !document.querySelector('.lb.on'));
    }
    lastY = y;
    if (reduce) return;
    if (hero) hero.style.setProperty('--h', Math.min(1, y / vh).toFixed(4));
    for (const el of par) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      el.style.setProperty('--p', ((vh - r.top) / (vh + r.height)).toFixed(4));
    }
    for (const el of words) {
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.15)));
      const ws = el.querySelectorAll('.l > span');
      const n = Math.round(p * ws.length);
      ws.forEach((s, i) => s.classList.toggle('on', i < n));
    }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
  addEventListener('resize', frame);

  // velká věta: na počítači každá věta na jednom řádku – písmo se zmenší tak, aby se nejdelší vešla
  const fit = () => words.forEach(el => {
    el.style.fontSize = '';
    if (innerWidth < 900) return;
    const widest = Math.max(...[...el.querySelectorAll('.l')].map(l => l.scrollWidth));
    if (widest > el.clientWidth) el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) * el.clientWidth / widest * 0.98) + 'px';
  });
  fit();
  addEventListener('resize', fit);
  if (document.fonts) document.fonts.ready.then(fit);
  frame();

  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('.reveal, .g .ph').forEach(el => io.observe(el));

  // lightbox
  const lb = document.createElement('div');
  lb.className = 'lb';
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-modal', 'true');
  lb.setAttribute('aria-label', 'Photograph');
  lb.innerHTML = '<img alt=""><button class="x" aria-label="Close">×</button><button class="pv" aria-label="Previous">‹</button><button class="nx" aria-label="Next">›</button><div class="c"></div>';
  document.body.append(lb);
  const big = lb.querySelector('img'), count = lb.querySelector('.c');
  let items = [], i = 0, opener = null;

  const src = a => a.dataset.webp || a.href;
  const show = () => {
    const a = items[i], small = a.querySelector('img');
    big.style.backgroundImage = `url("${small.currentSrc || small.src}")`;
    big.src = src(a);
    big.alt = small.alt;
    count.textContent = '';
    if (a.dataset.text) { const b = document.createElement('b'); b.textContent = a.dataset.text; count.append(b); }
    const m = document.createElement('span');
    m.textContent = [a.dataset.meta, `${i + 1} / ${items.length}`].filter(Boolean).join('   ·   ');
    count.append(m);
    [items[i + 1], items[i - 1]].forEach(n => { if (n) new Image().src = src(n); });
  };
  const open = a => {
    items = [...a.closest('[data-gallery]').querySelectorAll('.ph')];
    i = items.indexOf(a); opener = a;
    show();
    lb.classList.add('on');
    document.body.style.overflow = 'hidden';
    lb.querySelector('.x').focus();
  };
  const close = () => {
    lb.classList.remove('on');
    document.body.style.overflow = '';
    if (opener) opener.focus({ preventScroll: true });
  };
  const step = d => { i = (i + d + items.length) % items.length; show(); };

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-gallery] .ph');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    open(a);
  });
  lb.querySelector('.x').addEventListener('click', close);
  lb.querySelector('.pv').addEventListener('click', () => step(-1));
  lb.querySelector('.nx').addEventListener('click', () => step(1));
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('on')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
  });
  let x0 = null;
  lb.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    x0 = null;
  });
}
