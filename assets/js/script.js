/* =====================================================================
   REP ONE FITNESS CLUB — interactions
   ===================================================================== */
(() => {
  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDesktop = matchMedia('(hover:hover) and (pointer:fine) and (min-width: 980px)').matches;

  /* ------------------ Nav scroll state ------------------ */
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 20);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ------------------ Mobile menu ------------------ */
  const burger = $('#burger');
  const menu = $('#mobileMenu');
  const toggleMenu = (open) => {
    const isOpen = typeof open === 'boolean' ? open : !menu.classList.contains('is-open');
    menu.classList.toggle('is-open', isOpen);
    document.body.classList.toggle('menu-open', isOpen);
    burger.setAttribute('aria-expanded', String(isOpen));
    menu.setAttribute('aria-hidden', String(!isOpen));
    document.body.style.overflow = isOpen ? 'hidden' : '';
  };
  burger.addEventListener('click', () => toggleMenu());
  $$('#mobileMenu a').forEach(a => a.addEventListener('click', () => toggleMenu(false)));
  // ESC closes menu
  window.addEventListener('keydown', e => { if (e.key === 'Escape') toggleMenu(false); });

  /* ------------------ Footer year ------------------ */
  $('#year').textContent = new Date().getFullYear();

  /* ------------------ Split title (data-split) ------------------ */
  $$('[data-split]').forEach(el => {
    if (el.dataset.splitDone) return;
    el.dataset.splitDone = '1';
    const html = el.innerHTML.trim();
    const parts = html.split(/(<em>.*?<\/em>|\s+)/g).filter(Boolean);
    el.innerHTML = '';
    parts.forEach(p => {
      if (/^\s+$/.test(p)) { el.appendChild(document.createTextNode(' ')); return; }
      const word = document.createElement('span');
      word.className = 'sw-word';
      const inner = document.createElement('i');
      inner.innerHTML = p;
      word.appendChild(inner);
      el.appendChild(word);
    });
  });

  /* ------------------ Reveal on scroll ------------------ */
  const revealEls = $$('[data-rev], [data-split]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          if (e.target.matches('[data-split]')) {
            $$('.sw-word > i', e.target).forEach((w, i) => {
              w.style.transitionDelay = `${0.04 * i + 0.05}s`;
            });
          }
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('is-visible'));
  }

  /* ------------------ Counters ------------------ */
  $$('[data-count]').forEach(el => {
    const co = new IntersectionObserver((entries, obs) => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        obs.disconnect();
        const target = parseInt(el.dataset.count, 10);
        const dur = 1600;
        const start = performance.now();
        const tick = (t) => {
          const p = Math.min(1, (t - start) / dur);
          const v = Math.floor(target * (1 - Math.pow(1 - p, 3)));
          el.textContent = v.toLocaleString('en-IN');
          if (p < 1) requestAnimationFrame(tick);
          else el.textContent = target.toLocaleString('en-IN');
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.4 });
    co.observe(el);
  });

  /* ------------------ Magnetic CTAs (desktop only, gentle) ------------------ */
  if (isDesktop && !reduce) {
    $$('.magnetic').forEach(btn => {
      let raf;
      const reset = () => { btn.style.transform = ''; };
      btn.addEventListener('mousemove', (e) => {
        cancelAnimationFrame(raf);
        const r = btn.getBoundingClientRect();
        const dx = e.clientX - r.left - r.width / 2;
        const dy = e.clientY - r.top - r.height / 2;
        raf = requestAnimationFrame(() => {
          btn.style.transform = `translate(${dx * 0.12}px, ${dy * 0.16}px)`;
        });
      });
      btn.addEventListener('mouseleave', reset);
      btn.addEventListener('blur', reset);
    });
  }

  /* ------------------ 3D Tilt (services, desktop) ------------------ */
  if (isDesktop && !reduce) {
    $$('[data-tilt]').forEach(card => {
      const inner = $('.tilt__inner', card);
      let raf;
      const onMove = (e) => {
        cancelAnimationFrame(raf);
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        raf = requestAnimationFrame(() => {
          inner.style.transform = `perspective(900px) rotateX(${py * -6}deg) rotateY(${px * 8}deg)`;
        });
      };
      const onLeave = () => { inner.style.transform = ''; };
      card.addEventListener('mousemove', onMove);
      card.addEventListener('mouseleave', onLeave);
    });
  }

  /* ============================================================
     Testimonials Carousel — drag, autoplay, pause on hover
     ============================================================ */
  const tCarousel = (() => {
    const viewport = $('#testViewport');
    const track    = $('#testTrack');
    const prevBtn  = $('#testPrev');
    const nextBtn  = $('#testNext');
    const dotsWrap = $('#testDots');
    if (!viewport || !track) return;

    const items = $$('.testimonial', track);
    const getPerView = () => {
      const w = window.innerWidth;
      if (w <= 768) return 1;
      if (w <= 1200) return 2;
      return 3;
    };

    let perView = getPerView();
    let pageCount = Math.max(1, items.length - perView + 1);
    let index = 0;
    let autoplayId = null;
    const AUTOPLAY_MS = 5000;

    // Build dots
    const buildDots = () => {
      if (!dotsWrap) return;
      dotsWrap.innerHTML = '';
      for (let i = 0; i < pageCount; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', `Testimonial group ${i + 1}`);
        b.addEventListener('click', () => { go(i); restartAutoplay(); });
        dotsWrap.appendChild(b);
      }
    };

    const updateDots = () => {
      if (!dotsWrap) return;
      $$('button', dotsWrap).forEach((d, i) => d.classList.toggle('is-active', i === index));
    };

    const slideWidth = () => {
      if (!items[0]) return 0;
      const itemRect = items[0].getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(track).gap) || 24;
      return itemRect.width + gap;
    };

    const go = (i) => {
      index = ((i % pageCount) + pageCount) % pageCount;
      const x = -index * slideWidth();
      track.style.transform = `translate3d(${x}px, 0, 0)`;
      updateDots();
    };

    const next = () => go(index + 1);
    const prev = () => go(index - 1);

    nextBtn && nextBtn.addEventListener('click', () => { next(); restartAutoplay(); });
    prevBtn && prevBtn.addEventListener('click', () => { prev(); restartAutoplay(); });

    // Autoplay
    const startAutoplay = () => {
      if (reduce || pageCount <= 1) return;
      stopAutoplay();
      autoplayId = setInterval(next, AUTOPLAY_MS);
    };
    const stopAutoplay = () => { if (autoplayId) { clearInterval(autoplayId); autoplayId = null; } };
    const restartAutoplay = () => { startAutoplay(); };

    // Pause on hover (desktop)
    viewport.addEventListener('mouseenter', stopAutoplay);
    viewport.addEventListener('mouseleave', startAutoplay);
    viewport.addEventListener('focusin', stopAutoplay);
    viewport.addEventListener('focusout', startAutoplay);

    // Pause when tab hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopAutoplay(); else startAutoplay();
    });

    // Drag / swipe
    let isDown = false, startX = 0, currentX = 0, startTransform = 0;
    const onDown = (clientX) => {
      isDown = true;
      startX = clientX;
      const m = /translate3d\((-?\d+\.?\d*)px/.exec(track.style.transform);
      startTransform = m ? parseFloat(m[1]) : 0;
      track.classList.add('is-dragging');
      viewport.classList.add('is-dragging');
      stopAutoplay();
    };
    const onMove = (clientX) => {
      if (!isDown) return;
      currentX = clientX - startX;
      track.style.transform = `translate3d(${startTransform + currentX}px, 0, 0)`;
    };
    const onUp = () => {
      if (!isDown) return;
      isDown = false;
      track.classList.remove('is-dragging');
      viewport.classList.remove('is-dragging');
      const threshold = slideWidth() * 0.18;
      if (currentX < -threshold) next();
      else if (currentX > threshold) prev();
      else go(index);
      currentX = 0;
      startAutoplay();
    };

    viewport.addEventListener('mousedown', e => { onDown(e.clientX); e.preventDefault(); });
    window.addEventListener('mousemove', e => onMove(e.clientX));
    window.addEventListener('mouseup', onUp);

    viewport.addEventListener('touchstart', e => onDown(e.touches[0].clientX), { passive: true });
    viewport.addEventListener('touchmove',  e => onMove(e.touches[0].clientX), { passive: true });
    viewport.addEventListener('touchend',   onUp);

    // Keyboard
    viewport.tabIndex = 0;
    viewport.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft')  { prev(); restartAutoplay(); }
      if (e.key === 'ArrowRight') { next(); restartAutoplay(); }
    });

    // Resize handler
    const onResize = () => {
      const newPerView = getPerView();
      if (newPerView !== perView) {
        perView = newPerView;
        pageCount = Math.max(1, items.length - perView + 1);
        if (index >= pageCount) index = 0;
        buildDots();
      }
      go(index);
    };
    window.addEventListener('resize', onResize);

    buildDots();
    // Wait one tick so widths settle
    requestAnimationFrame(() => { go(0); startAutoplay(); });

    return { go, next, prev };
  })();

  /* ------------------ Enquiry → WhatsApp ------------------ */
  const form = $('#enquireForm');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const name  = (f.get('name')    || '').toString().trim();
      const phone = (f.get('phone')   || '').toString().trim();
      const goal  = (f.get('goal')    || '').toString().trim();
      const type  = (f.get('type')    || '').toString().trim();
      const msg   = (f.get('message') || '').toString().trim();
      if (!name || !phone || !goal || !type) {
        form.querySelectorAll('[required]').forEach(el => {
          if (!el.value) {
            el.style.borderColor = '#E11D2A';
            el.addEventListener('input', () => { el.style.borderColor = ''; }, { once: true });
          }
        });
        return;
      }
      const lines = [
        'Hi REP ONE FITNESS CLUB, I want to join.',
        '',
        `Name: ${name}`,
        `Phone: ${phone}`,
        `Goal: ${goal}`,
        `Training Type: ${type}`,
        `Message: ${msg || '-'}`
      ];
      window.open(`https://wa.me/919361082268?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener');
    });
  }

  /* ------------------ Smooth in-page scroll ------------------ */
  $$('a[href^="#"]').forEach(a => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (!id || id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 88;
      window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - (navH - 8), behavior: 'smooth' });
    });
  });

  /* ------------------ Active nav link ------------------ */
  const navLinks = $$('.nav__links a[data-link]');
  const sections = navLinks.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if (sections.length) {
    const linkIO = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          navLinks.forEach(l => l.classList.toggle('is-active', l.getAttribute('href') === `#${e.target.id}`));
        }
      });
    }, { rootMargin: '-50% 0px -45% 0px' });
    sections.forEach(s => linkIO.observe(s));
  }

  /* ------------------ Hero subtle parallax ------------------ */
  const heroBg = $('#heroBg');
  if (heroBg && !reduce) {
    let raf = false;
    window.addEventListener('scroll', () => {
      if (raf) return;
      raf = true;
      requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, 800);
        heroBg.style.transform = `scale(1.04) translateY(${y * 0.08}px)`;
        raf = false;
      });
    }, { passive: true });
  }

  /* ============================================================
     GSAP scroll experiences (horizontal gallery only)
     ============================================================ */
  const initGSAP = () => {
    if (!window.gsap || !window.ScrollTrigger) return;
    if (reduce) return;
    gsap.registerPlugin(ScrollTrigger);

    const hg = $('.hgallery');
    const hgPin = $('.hgallery__pin');
    const hgTrack = $('#hgTrack');
    if (hg && hgPin && hgTrack && window.innerWidth > 768) {
      const distance = () => Math.max(0, hgTrack.scrollWidth - window.innerWidth);
      gsap.to(hgTrack, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: hgPin,
          start: 'top top',
          end: () => `+=${distance()}`,
          pin: hgPin,
          scrub: 0.8,
          anticipatePin: 1,
          invalidateOnRefresh: true
        }
      });
    }

    ScrollTrigger.refresh();
  };

  if (document.readyState === 'complete') initGSAP();
  else window.addEventListener('load', initGSAP);

})();
