(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Rotating hero role / typewriter ---------- */
  const typedRole = $('#typed-role');
  if (typedRole && !reduce) {
    const roles = ['Software Engineer', 'Full-Stack Developer', 'AI & Data Enthusiast', 'Cloud Learner'];
    let roleIndex = 0, character = roles[0].length, deleting = true;
    const typeRole = () => {
      const role = roles[roleIndex];
      character += deleting ? -1 : 1;
      typedRole.textContent = role.slice(0, character);
      let delay = deleting ? 45 : 95;
      if (!deleting && character === role.length) {
        deleting = true;
        delay = 2000;
      } else if (deleting && character === 0) {
        deleting = false;
        roleIndex = (roleIndex + 1) % roles.length;
        delay = 350;
      }
      setTimeout(typeRole, delay);
    };
    setTimeout(typeRole, 2000);
  }

  /* ---------- Ambient background music ---------- */
  const audio = $('#portfolio-audio'), musicToggle = $('#music-toggle');
  const musicLabel = $('.music-label', musicToggle);
  let musicRequest = 0;
  function setMusic(on) {
    const request = ++musicRequest;
    if (on) {
      audio.play().then(() => {
        if (request !== musicRequest || audio.paused) return;
        musicToggle.classList.add('on'); musicToggle.setAttribute('aria-pressed', 'true');
        musicToggle.setAttribute('aria-label', 'Turn background music off'); musicLabel.textContent = 'Music: On';
      }).catch(() => { musicLabel.textContent = 'Click for music'; });
    } else {
      audio.pause();
      audio.currentTime = 0;
      musicToggle.classList.remove('on'); musicToggle.setAttribute('aria-pressed', 'false');
      musicToggle.setAttribute('aria-label', 'Turn background music on'); musicLabel.textContent = 'Music: Off';
    }
  }
  musicToggle.addEventListener('click', () => setMusic(!musicToggle.classList.contains('on')));

  // Start ordinary visits at Home, while preserving explicit section links.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash) {
    const openHome = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    openHome();
    addEventListener('pageshow', openHome, { once: true });
  }


  /* ---------- Navigation ---------- */
  const nav = $('#nav'), menu = $('#menu'), dot = $('#dot');
  const links = $$('nav a');
  $('#burger').onclick = () => menu.classList.toggle('open');
  links.forEach(a => a.addEventListener('click', () => menu.classList.remove('open')));
  addEventListener('scroll', () => nav.classList.toggle('solid', scrollY > 40), { passive: true });
  const secObs = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    links.forEach(a => {
      const on = a.getAttribute('href') === '#' + e.target.id;
      a.classList.toggle('active', on);
      if (on) dot.style.transform = `translateX(${a.offsetLeft + a.offsetWidth / 2 - 4}px)`;
    });
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('section').forEach(s => secObs.observe(s));

  /* ---------- Scroll reveal (cards only) ---------- */
  const revObs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); revObs.unobserve(e.target); }
  }), { threshold: .12 });
  $$('.card:not(.cert):not(.project),.chip,.stop,.title').forEach(el => { el.classList.add('reveal'); revObs.observe(el); });

  /* ---------- Skill descriptions ---------- */
  const skillsMotion = $('#skills-motion');
  skillsMotion?.addEventListener('click', () => {
    const paused = $('#skills').classList.toggle('chains-paused');
    skillsMotion.setAttribute('aria-pressed', String(paused));
    skillsMotion.textContent = paused ? 'Resume tech chains' : 'Pause tech chains';
  });
  $$('.node').forEach(n => {
    const show = () => { $$('.node.on').forEach(x => x.classList.remove('on')); n.classList.add('on'); $('#skill-desc').textContent = `> ${n.textContent}: ${n.dataset.desc}`; };
    n.addEventListener('mouseenter', show); n.addEventListener('focus', show); n.addEventListener('click', show);
  });

  /* ---------- N8N concept folder cards ---------- */
  const conceptCards = $$('.workflow-card'), conceptModal = $('#concept-modal');
  const conceptModalTitle = $('#concept-modal-title'), conceptModalDescription = $('#concept-modal-description');
  let activeConceptTrigger = null;
  const closeConceptModal = () => {
    if (conceptModal) { conceptModal.hidden = true; document.body.style.overflow = ''; }
    activeConceptTrigger?.setAttribute('aria-expanded', 'false');
    activeConceptTrigger = null;
  };
  conceptCards.forEach(card => {
    const trigger = $('.concept-trigger', card);
    if (!trigger) return;
    trigger.addEventListener('click', () => {
      if (!conceptModal) return;
      conceptModalTitle.textContent = trigger.dataset.title;
      conceptModalDescription.textContent = trigger.dataset.description;
      conceptModal.hidden = false; document.body.style.overflow = 'hidden';
      activeConceptTrigger?.setAttribute('aria-expanded', 'false');
      activeConceptTrigger = trigger;
      trigger.setAttribute('aria-expanded', 'true');
      $('.concept-modal-close', conceptModal)?.focus({ preventScroll: true });
    });
  });
  $('.concept-modal-close', conceptModal)?.addEventListener('click', closeConceptModal);
  conceptModal?.addEventListener('click', e => { if (e.target === conceptModal) closeConceptModal(); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && conceptModal && !conceptModal.hidden) closeConceptModal();
  });

  /* ---------- Journey ---------- */
  $$('.stop').forEach(s => s.addEventListener('click', () => {
    $$('.stop.on').forEach(x => x.classList.remove('on')); s.classList.add('on');
    $('#journey-info').textContent = `> ${$('span', s).textContent}: ${s.dataset.info}`;
  }));

  /* ---------- Horizontal certification carousel ---------- */
  $$('.cert-carousel:not(#project-carousel)').forEach(certCarousel => {
    const certTrack = $('.certs', certCarousel);
    const certCards = Array.from(certTrack.children);
    let certIndex = 0, certTimer, dragStart = null;
    const moveCerts = (nextIndex, animate = true) => {
      certIndex = (nextIndex + certCards.length) % certCards.length;
      const card = certCards[certIndex];
      if (!card) return;
      // Scroll only the horizontal viewport; never pull the page off Home.
      const viewport = $('.cert-viewport', certCarousel);
      certTrack.style.transitionDuration = animate && !reduce ? '650ms' : '0ms';
      certTrack.style.transform = `translateX(${viewport.clientWidth / 2 - card.offsetLeft - card.offsetWidth / 2}px)`;
      certCards.forEach((card, i) => {
        card.classList.toggle('is-active', i === certIndex);
        card.classList.toggle('is-prev', i === (certIndex - 1 + certCards.length) % certCards.length);
        card.classList.toggle('is-next', i === (certIndex + 1) % certCards.length);
      });
    };
    const restartCerts = () => {
      clearInterval(certTimer);
      if (certCards.length > 1) certTimer = setInterval(() => {
        moveCerts(certIndex + 1);
      }, 4500);
    };
    const jumpCert = step => { moveCerts(certIndex + step); restartCerts(); };
    $('.cert-nav.prev', certCarousel).addEventListener('click', e => { e.stopPropagation(); jumpCert(-1); });
    $('.cert-nav.next', certCarousel).addEventListener('click', e => { e.stopPropagation(); jumpCert(1); });
    certCarousel.addEventListener('pointerdown', e => {
      // Capturing an arrow press retargets its click to the carousel.
      // Leave interactive controls alone; capture only card-background drags.
      if (e.button !== 0 || e.target.closest('button,a') || !e.target.closest('.cert-viewport')) return;
      clearInterval(certTimer);
      dragStart = e.clientX;
      certCarousel.setPointerCapture?.(e.pointerId);
    });
    certCarousel.addEventListener('pointerup', e => {
      if (dragStart === null) return;
      const distance = e.clientX - dragStart; dragStart = null;
      if (certCarousel.hasPointerCapture?.(e.pointerId)) certCarousel.releasePointerCapture(e.pointerId);
      if (Math.abs(distance) > 40) moveCerts(certIndex + (distance < 0 ? 1 : -1));
      restartCerts();
    });
    certCarousel.addEventListener('pointercancel', () => { dragStart = null; restartCerts(); });
    addEventListener('resize', () => moveCerts(certIndex, false));
    moveCerts(Math.min(2, certCards.length - 1), false); restartCerts();
  });

  /* ---------- Looping project carousel ---------- */
  const projectCarousel = $('#project-carousel');
  const projectTrack = projectCarousel?.querySelector('.cert-viewport > .projects, .cert-viewport > .certs');
  const projectViewport = projectTrack?.parentElement;
  // Already-running Flask instances can still serve the older certification-style track.
  if (projectTrack) { projectTrack.classList.remove('certs'); projectTrack.classList.add('projects'); }
  const projectCards = projectTrack ? $$('.project', projectTrack) : [];
  if (projectCards.length > 1) {
    const count = projectCards.length;
    const copyCard = card => {
      const copy = card.cloneNode(true);
      $$('a,button', copy).forEach(control => { control.tabIndex = -1; });
      copy.setAttribute('aria-hidden', 'true');
      return copy;
    };
    projectTrack.prepend(...projectCards.slice(-2).map(copyCard));
    projectTrack.append(...projectCards.slice(0, 2).map(copyCard));
    const slides = $$('.project', projectTrack);
    const offset = 2;
    let index = offset, settling, paused = false;
    const align = (animate = false) => {
      const card = slides[index];
      projectTrack.style.transitionDuration = animate ? '650ms' : '0ms';
      projectTrack.style.transform = `translateX(${(projectViewport.clientWidth - card.offsetWidth) / 2 - card.offsetLeft}px)`;
      slides.forEach((slide, position) => {
        slide.classList.toggle('is-active', (position - index) % count === 0);
      });
    };
    const settle = () => {
      clearTimeout(settling);
      settling = undefined;
      if (index < offset || index >= offset + count) {
        index = offset + (index - offset + count) % count;
        align();
      }
    };
    const move = direction => {
      if (settling) return;
      index += direction;
      if (reduce) { settle(); align(); return; }
      align(true);
      settling = setTimeout(settle, 680);
    };
    projectTrack.classList.add('is-looping');
    align();
    new ResizeObserver(() => { settle(); align(); }).observe(projectViewport);
    $('.cert-nav.prev', projectCarousel).onclick = () => move(-1);
    $('.cert-nav.next', projectCarousel).onclick = () => move(1);
    if (!reduce) {
      let projectMotion = $('#project-motion');
      if (!projectMotion) {
        projectMotion = document.createElement('button');
        projectMotion.type = 'button'; projectMotion.id = 'project-motion';
        projectMotion.className = 'btn mono'; projectMotion.textContent = 'Pause projects';
        projectCarousel.after(projectMotion);
      }
      let lastInteraction = -Infinity;
      projectCarousel.addEventListener('pointerdown', () => { lastInteraction = performance.now(); });
      projectMotion.hidden = false;
      projectMotion.onclick = () => {
        paused = !paused;
        projectTrack.classList.toggle('is-paused', paused);
        projectMotion.textContent = paused ? 'Resume projects' : 'Pause projects';
      };
      setInterval(() => {
        if (!paused && $('#lightbox').hidden &&
            performance.now() - lastInteraction >= 4500 && !projectCarousel.querySelector(':focus-visible')) move(1);
      }, 4500);
    }
  }
  if (!reduce && matchMedia('(hover:hover)').matches) $$('.tilt').forEach(c => {
    c.addEventListener('mousemove', e => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      c.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-4px)`;
    });
    c.addEventListener('mouseleave', () => c.style.transform = '');
  });


  /* ---------- Project screenshot galleries + lightbox ---------- */
  const lb = $('#lightbox'), lbImg = $('#lb-img'), lbCap = $('#lb-cap');
  let active = null;
  function setShot(g, i, scrollThumb = true) {
    if (!g || !g.thumbs.length) return;
    g.i = (i + g.thumbs.length) % g.thumbs.length;
    const t = g.thumbs[g.i], main = $('.gal-main img', g.el);
    main.src = t.dataset.src; main.alt = t.dataset.cap;
    $('.gal-cap', g.el).textContent = `${t.dataset.cap} (${g.i + 1}/${g.thumbs.length})`;
    g.thumbs.forEach(x => x.classList.toggle('on', x === t));
    if (scrollThumb && lb.hidden) {
      const strip = t.parentElement;
      const offset = t.getBoundingClientRect().left - strip.getBoundingClientRect().left;
      strip.scrollBy({ left: offset - (strip.clientWidth - t.offsetWidth) / 2, behavior: reduce ? 'instant' : 'smooth' });
    }
    if (!lb.hidden) { lbImg.src = t.dataset.src; lbImg.alt = t.dataset.cap; lbCap.textContent = `${t.dataset.cap} (${g.i + 1}/${g.thumbs.length})`; }
  }
  function enableSwipe(surface, step) {
    let start;
    surface.addEventListener('touchstart', e => { start = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
    surface.addEventListener('touchcancel', () => { start = null; });
    surface.addEventListener('touchend', e => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX;
      const dy = e.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) < 35 || Math.abs(dx) <= Math.abs(dy)) return;
      e.preventDefault(); step(dx < 0 ? 1 : -1);
    }, { passive: false });
  }
  enableSwipe(lbImg, step => setShot(active, active.i + step));
  $$('.gallery').forEach(el => {
    const g = { el, thumbs: $$('.thumb', el), i: 0 };
    if (!g.thumbs.length) return;
    enableSwipe($('.gal-main', el), step => setShot(g, g.i + step));
    g.thumbs.forEach((t, i) => t.addEventListener('click', () => setShot(g, i)));
    $('.gal-stage .prev', el).onclick = () => setShot(g, g.i - 1);
    $('.gal-stage .next', el).onclick = () => setShot(g, g.i + 1);
    $('.gal-main', el).onclick = () => {
      active = g; lb.hidden = false;
      document.body.style.overflow = 'hidden';
      $('.lb-close', lb).focus({ preventScroll: true });
      setShot(g, g.i, false);
    };
    setShot(g, 0, false);
  });
  const closeLb = () => {
    lb.hidden = true; document.body.style.overflow = '';
    if (active) $('.gal-main', active.el).focus({ preventScroll: true });
  };
  $('.lb-close', lb).onclick = closeLb;
  lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
  $('.prev', lb).onclick = () => setShot(active, active.i - 1);
  $('.next', lb).onclick = () => setShot(active, active.i + 1);
  addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (['Escape', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    if (e.key === 'Tab') {
      const buttons = $$('button', lb), first = buttons[0], last = buttons[buttons.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    if (e.key === 'Escape') closeLb();
    if (e.key === 'ArrowLeft') setShot(active, active.i - 1);
    if (e.key === 'ArrowRight') setShot(active, active.i + 1);
  });

  /* ---------- Contact form -> Flask + SQLite ---------- */
  $('#copy-email').addEventListener('click', async () => {
    const link = $('#contact-email');
    const feedback = $('#copy-status');
    try {
      await navigator.clipboard.writeText(link.textContent.trim());
      feedback.textContent = 'Email copied.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(link);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      feedback.textContent = document.execCommand('copy') ? 'Email copied.' : 'Select and copy the email address above.';
    }
  });
  const form = $('#contact-form'), status = $('#form-status');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    if (form.dataset.emailMode === 'true') {
      const fields = new FormData(form);
      const subject = 'Portfolio enquiry from ' + fields.get('name').trim();
      const body = fields.get('message').trim() + '\n\nFrom: ' + fields.get('name').trim() + '\nEmail: ' + fields.get('email').trim();
      window.location.href = $('#contact-email').href + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      status.textContent = '> Send the draft in your email app. If no app opens, copy the email address and send your message manually.';
      return;
    }
    const btn = $('button', form); btn.disabled = true; status.textContent = '> sending...';
    try {
      const res = await fetch('/api/contact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const data = await res.json();
      const ok = res.ok && data.ok;
      status.textContent = ok ? '> message sent. Thank you!' : '> ' + (data.error || 'Could not send your message. Please try again.');
      if (ok) form.reset();
    } catch { status.textContent = '> Could not send your message. Please try again or use the email address beside this form.'; }
    btn.disabled = false;
  });
})();
