(() => {
  const root = document.documentElement;
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
  const nav = $('#nav');
  const progress = $('#scroll-progress');
  const menuBtn = $('#menu-btn');
  const menu = $('#menu-movil');
  const themeBtn = $('#theme-btn');
  const soundBtn = $('#sound-btn');
  const toTop = $('#to-top');
  const toTopRing = $('#to-top-progress');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;

  const store = {
    get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch (e) {} },
  };

  const sfx = (() => {
    let ctx = null;
    let lastHover = 0;
    const muted = () => root.classList.contains('is-muted');

    const audio = () => {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    };

    const tone = (freq, duration, { type = 'sine', gain = 0.05, to = null, delay = 0 } = {}) => {
      if (muted()) return;
      const ac = audio();
      if (!ac || ac.state !== 'running') return;
      const start = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (to) osc.frequency.exponentialRampToValueAtTime(to, start + duration);
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(amp).connect(ac.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    };

    ['pointerdown', 'keydown'].forEach((type) => window.addEventListener(type, audio, { once: true, passive: true }));

    return {
      hover() {
        const now = performance.now();
        if (now - lastHover < 90) return;
        lastHover = now;
        tone(520, 0.07, { gain: 0.012, to: 600 });
      },
      click() { tone(330, 0.1, { gain: 0.04, to: 220 }); },
      slide() { tone(392, 0.09, { gain: 0.03, to: 466 }); },
      open() { tone(392, 0.12, { gain: 0.03 }); tone(523, 0.16, { gain: 0.03, delay: 0.08 }); },
      close() { tone(523, 0.12, { gain: 0.028, to: 392 }); },
      dark() { tone(330, 0.32, { gain: 0.035, to: 165 }); },
      light() { tone(196, 0.32, { gain: 0.035, to: 392 }); },
      unmute() { tone(440, 0.12, { gain: 0.035 }); tone(554, 0.16, { gain: 0.035, delay: 0.08 }); },
    };
  })();

  const syncThemeUi = () => {
    const dark = root.classList.contains('dark');
    themeBtn.setAttribute('aria-label', dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    $('meta[name="theme-color"]').setAttribute('content', dark ? getComputedStyle(root).getPropertyValue('--ink-950').trim() : '#f8fafc');
  };
  syncThemeUi();

  themeBtn.addEventListener('click', () => {
    const goingDark = !root.classList.contains('dark');
    const apply = () => {
      root.classList.toggle('dark', goingDark);
      store.set('theme', goingDark ? 'dark' : 'light');
      syncThemeUi();
    };
    goingDark ? sfx.dark() : sfx.light();

    if (!document.startViewTransition || reduceMotion) return apply();

    const r = themeBtn.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 750, easing: 'cubic-bezier(0.7, 0, 0.3, 1)', pseudoElement: '::view-transition-new(root)' }
      );
    });
  });

  const paletteBtn = $('#palette-btn');
  const paletteMenu = $('#palette-menu');
  const syncPaletteUi = () => {
    const current = root.getAttribute('data-palette') || 'a';
    $$('.palette-option').forEach((opt) => {
      const active = opt.dataset.paletteOption === current;
      opt.setAttribute('aria-pressed', String(active));
      opt.querySelector('.palette-check').classList.toggle('opacity-0', !active);
    });
    syncThemeUi();
  };
  const setPaletteMenu = (open) => {
    if (!open && paletteMenu.contains(document.activeElement)) paletteBtn.focus();
    paletteMenu.classList.toggle('is-open', open);
    paletteMenu.inert = !open;
    paletteBtn.setAttribute('aria-expanded', String(open));
  };
  paletteMenu.inert = true;
  syncPaletteUi();
  paletteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.click();
    setPaletteMenu(!paletteMenu.classList.contains('is-open'));
  });
  document.addEventListener('click', (e) => {
    if (!paletteMenu.contains(e.target)) setPaletteMenu(false);
  });
  $$('.palette-option').forEach((opt) => {
    opt.addEventListener('click', () => {
      const key = opt.dataset.paletteOption;
      setPaletteMenu(false);
      if (key === root.getAttribute('data-palette')) return;
      const apply = () => {
        root.setAttribute('data-palette', key);
        store.set('palette', key);
        syncPaletteUi();
      };
      sfx.light();
      if (!document.startViewTransition || reduceMotion) return apply();
      const r = paletteBtn.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      document.startViewTransition(apply).ready.then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 750, easing: 'cubic-bezier(0.7, 0, 0.3, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      });
    });
  });

  const cvBtn = $('#cv-btn');
  if (cvBtn) cvBtn.addEventListener('click', sfx.click);

  const syncSoundUi = () => {
    const isMuted = root.classList.contains('is-muted');
    soundBtn.setAttribute('aria-pressed', String(isMuted));
    soundBtn.setAttribute('aria-label', isMuted ? 'Activar sonidos' : 'Silenciar sonidos');
  };
  syncSoundUi();

  soundBtn.addEventListener('click', () => {
    const isMuted = root.classList.toggle('is-muted');
    store.set('sound', isMuted ? 'off' : 'on');
    syncSoundUi();
    if (!isMuted) sfx.unmute();
  });

  const onScroll = () => {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    const ratio = max > 0 ? y / max : 0;
    progress.style.transform = `scaleX(${ratio})`;
    toTopRing.style.strokeDashoffset = String(138.2 * (1 - ratio));

    const solid = y > 24 || menu.classList.contains('is-open');
    ['bg-white/75', 'dark:bg-ink-950/75', 'backdrop-blur-xl', 'shadow-[0_8px_30px_-12px_rgb(var(--g1)/0.35)]'].forEach((c) => nav.classList.toggle(c, solid));

    const showTop = y > 300;
    toTop.classList.toggle('opacity-0', !showTop);
    toTop.classList.toggle('translate-y-4', !showTop);
    toTop.classList.toggle('pointer-events-none', !showTop);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  toTop.addEventListener('click', () => {
    sfx.click();
    if (reduceMotion) return window.scrollTo(0, 0);
    const from = window.scrollY;
    const duration = Math.min(650, 250 + from / 12);
    const start = performance.now();
    const ease = (t) => 1 - Math.pow(1 - t, 4);
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      window.scrollTo(0, from * (1 - ease(t)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  const setMenu = (open) => {
    if (!open && menu.contains(document.activeElement)) menuBtn.focus();
    menu.classList.toggle('is-open', open);
    menu.inert = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    onScroll();
  };
  menuBtn.addEventListener('click', () => {
    sfx.click();
    setMenu(!menu.classList.contains('is-open'));
  });
  $$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));

  const links = $$('.nav-link');
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${entry.target.id}`));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach((a) => {
    const section = $(a.getAttribute('href'));
    if (section) spy.observe(section);
  });

  const orbit = $('#orbit');
  if (orbit) {
    const rings = [
      { cx: 0.5, cy: 0.46, rx: 0.48, ry: 0.17, tilt: 0, speed: 0.26 },
      { cx: 0.5, cy: 0.46, rx: 0.48, ry: 0.17, tilt: 60, speed: -0.21 },
      { cx: 0.5, cy: 0.46, rx: 0.48, ry: 0.17, tilt: 120, speed: 0.23 },
    ];
    const items = $$('.orbit-item', orbit).map((el) => ({
      el,
      ring: rings[Number(el.dataset.ring)],
      offset: (Number(el.dataset.index) / Number(el.dataset.total)) * Math.PI * 2,
      half: el.offsetWidth / 2,
      z: '',
    }));
    let size = orbit.clientWidth;
    let running = false;
    let t = 0;
    let prev = 0;

    const place = () => {
      items.forEach((item) => {
        const { el, ring, offset, half } = item;
        const a = offset + t * ring.speed;
        const ex = Math.cos(a) * ring.rx * size;
        const ey = Math.sin(a) * ring.ry * size;
        const tilt = (ring.tilt * Math.PI) / 180;
        const x = ring.cx * size + ex * Math.cos(tilt) - ey * Math.sin(tilt);
        const y = ring.cy * size + ex * Math.sin(tilt) + ey * Math.cos(tilt);
        const depth = Math.sin(a);
        const scale = 0.72 + 0.38 * ((depth + 1) / 2);
        el.style.transform = `translate3d(${x - half}px, ${y - half}px, 0) scale(${scale})`;
        const overPhoto = x > size * 0.25 && x < size * 0.75 && y > size * 0.15 && y < size * 0.77;
        const front = depth > 0 && !overPhoto;
        el.style.opacity = String(front ? 0.75 + 0.25 * depth : 0.35 + 0.25 * ((depth + 1) / 2));
        const z = front ? '20' : '5';
        if (item.z !== z) { el.style.zIndex = z; item.z = z; }
      });
    };

    const loop = (now) => {
      if (!running) return;
      t += Math.min(0.05, (now - prev) / 1000 || 0);
      prev = now;
      place();
      requestAnimationFrame(loop);
    };

    new ResizeObserver(() => {
      size = orbit.clientWidth;
      items.forEach((item) => { item.half = item.el.offsetWidth / 2; });
      place();
    }).observe(orbit);
    place();

    if (!reduceMotion) {
      new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && !running) {
          running = true;
          prev = performance.now();
          requestAnimationFrame(loop);
        } else if (!entry.isIntersecting) {
          running = false;
        }
      }).observe(orbit);
    }
  }

  const modal = $('#tech-modal');
  $$('.tech-tile').forEach((tile) => {
    tile.addEventListener('click', () => {
      const d = tile.dataset;
      $('#tech-modal-icon').src = d.techIcon;
      $('#tech-modal-name').textContent = d.techName;
      $('#tech-modal-cat').textContent = d.techCat;
      $('#tech-modal-what').textContent = d.techWhat;
      $('#tech-modal-use').textContent = d.techUse;
      modal.showModal();
      sfx.open();
    });
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal || e.target.closest('[data-close]')) modal.close();
  });
  modal.addEventListener('close', () => sfx.close());

  const lightbox = $('#lightbox');
  const lbImg = $('#lb-img');
  const lbCap = $('#lb-cap');
  let lbGallery = null;

  const onSwipe = (el, onLeft, onRight) => {
    let startX = null;
    el.addEventListener('pointerdown', (e) => { startX = e.clientX; el.dataset.swiped = ''; });
    el.addEventListener('pointerup', (e) => {
      if (startX === null) return;
      const dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) < 45) return;
      el.dataset.swiped = '1';
      dx < 0 ? onLeft() : onRight();
    });
    el.addEventListener('pointercancel', () => { startX = null; });
  };

  const galleries = $$('[data-gallery]').map((gallery) => {
    const main = $('[data-gallery-main]', gallery);
    const count = $('[data-gallery-count]', gallery);
    const thumbs = $$('.gallery-thumb', gallery);
    const on = ['border-brand-400', 'shadow-[0_0_14px_-3px_rgb(var(--g1)/0.8)]'];
    const off = ['border-transparent', 'opacity-70'];
    const state = { index: 0, thumbs };

    const show = (i) => {
      const n = thumbs.length;
      state.index = (i + n) % n;
      const thumb = thumbs[state.index];
      thumbs.forEach((t) => {
        const active = t === thumb;
        t.setAttribute('aria-pressed', String(active));
        on.forEach((c) => t.classList.toggle(c, active));
        off.forEach((c) => t.classList.toggle(c, !active));
      });
      count.textContent = `${state.index + 1} / ${n}`;
      main.style.opacity = '0';
      const next = new Image();
      next.onload = () => {
        main.src = thumb.dataset.src;
        main.alt = thumb.dataset.alt;
        main.style.opacity = '1';
      };
      next.src = thumb.dataset.src;
      if (lbGallery === state) {
        lbImg.src = thumb.dataset.src;
        lbImg.alt = thumb.dataset.alt;
        lbCap.textContent = `${thumb.dataset.alt}  ·  ${state.index + 1} / ${n}`;
      }
    };
    state.show = show;

    thumbs.forEach((thumb, i) => thumb.addEventListener('click', () => {
      if (i === state.index) return;
      sfx.slide();
      show(i);
    }));
    $('[data-gallery-prev]', gallery).addEventListener('click', () => { sfx.slide(); show(state.index - 1); });
    $('[data-gallery-next]', gallery).addEventListener('click', () => { sfx.slide(); show(state.index + 1); });
    const zoom = () => {
      lbGallery = state;
      show(state.index);
      lightbox.showModal();
      sfx.open();
    };
    $('[data-gallery-zoom]', gallery).addEventListener('click', zoom);
    main.addEventListener('click', () => {
      if (main.dataset.swiped) { main.dataset.swiped = ''; return; }
      zoom();
    });
    onSwipe(main, () => { sfx.slide(); show(state.index + 1); }, () => { sfx.slide(); show(state.index - 1); });
    return state;
  });

  if (lightbox) {
    const step = (dir) => { if (lbGallery) { sfx.slide(); lbGallery.show(lbGallery.index + dir); } };
    $('[data-lb-prev]', lightbox).addEventListener('click', () => step(-1));
    $('[data-lb-next]', lightbox).addEventListener('click', () => step(1));
    $('[data-lb-close]', lightbox).addEventListener('click', () => lightbox.close());
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.close(); });
    lightbox.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
    lightbox.addEventListener('close', () => { lbGallery = null; sfx.close(); });
    onSwipe(lbImg, () => step(1), () => step(-1));
  }

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setMenu(false); setPaletteMenu(false); } });

  if (finePointer) {
    $$('.nav-link, .btn-led, .btn-outline, .icon-btn, .tech-tile, .gallery-thumb, .gallery-btn, .palette-option, .copy-btn, #to-top').forEach((el) => {
      el.addEventListener('pointerenter', sfx.hover);
    });
  }
  $$('.nav-link, #menu-movil a, .btn-led, .btn-outline').forEach((el) => el.addEventListener('click', sfx.click));

  const contactCodes = { w: [34, 37, 37, 35, 38, 38, 32, 47, 34, 33, 38, 46], m: [90, 114, 121, 114, 100, 114, 100, 71, 120, 123, 120, 86, 123, 118, 121, 87, 120, 98, 99, 123, 120, 120, 124, 57, 116, 120, 122] };
  const decode = (key) => contactCodes[key].map((n) => String.fromCharCode(n ^ 23)).join('');
  const contactHref = (key) => key === 'w'
    ? 'https://wa.me/' + decode('w') + '?text=Hola%20Alan%2C%20vi%20tu%20portafolio%20y%20quiero%20platicar%20sobre%20un%20proyecto.'
    : 'mailto:' + decode('m') + '?subject=Proyecto%20web';
  const contactText = (key) => {
    if (key !== 'w') return decode('m');
    const d = decode('w');
    return '+' + d.slice(0, 2) + ' ' + d.slice(2, 5) + ' ' + d.slice(5, 8) + ' ' + d.slice(8);
  };
  $$('[data-contact]').forEach((link) => {
    const arm = () => { link.href = contactHref(link.dataset.contact); };
    ['pointerenter', 'focus', 'touchstart', 'click', 'auxclick', 'contextmenu'].forEach((type) => link.addEventListener(type, arm, { passive: true }));
  });

  $$('.copy-btn').forEach((btn) => {
    const label = btn.querySelector('span');
    const original = label.textContent;
    btn.addEventListener('click', async () => {
      const value = contactText(btn.dataset.copy);
      try {
        await navigator.clipboard.writeText(value);
      } catch (e) {
        const field = document.createElement('textarea');
        field.value = value;
        document.body.appendChild(field);
        field.select();
        document.execCommand('copy');
        field.remove();
      }
      sfx.click();
      btn.classList.add('is-copied');
      label.textContent = '¡Copiado!';
      setTimeout(() => {
        btn.classList.remove('is-copied');
        label.textContent = original;
      }, 1800);
    });
  });

  const hero = $('#inicio');
  if (hero) {
    new IntersectionObserver(([entry]) => hero.classList.toggle('is-paused', !entry.isIntersecting)).observe(hero);
  }

  $('#year').textContent = new Date().getFullYear();
})();
