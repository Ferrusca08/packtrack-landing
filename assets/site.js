(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ASSETS = document.currentScript ? new URL('.', document.currentScript.src).href : 'assets/';
  const VER = document.currentScript ? new URL(document.currentScript.src).search : '';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* Nav glass + reading progress */
  const nav = $('#nav'), bar = $('#progress');
  const onScroll = () => {
    nav.classList.toggle('scrolled', scrollY > 24);
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
  };
  onScroll(); addEventListener('scroll', onScroll, { passive: true });

  /* Mobile menu */
  const mBtn = $('#menuBtn'), menu = $('#mobileMenu');
  const setMenu = (open) => {
    menu.classList.toggle('open', open);
    mBtn.setAttribute('aria-expanded', open);
    mBtn.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    $('use', mBtn).setAttribute('href', open ? '#i-x' : '#i-menu');
    if (open) nav.classList.add('scrolled'); else onScroll();
  };
  mBtn.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); mBtn.focus(); } });

  /* Current page in the nav */
  const here = location.pathname.split('/').pop() || 'index.html';
  $$('.nav-links a, .mobile-menu a').forEach(a => { if (a.getAttribute('href') === here) { a.classList.add('on'); a.setAttribute('aria-current', 'page'); } });

  /* Reveal on scroll */
  if (reduce) $$('.reveal').forEach(el => el.classList.add('visible'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
    }), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
    $$('.reveal').forEach(el => io.observe(el));
  }

  /* Story: the active step drives the phone screen */
  const stage = $('#stage'), steps = $$('.st');
  if (stage) {
  const stepIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    steps.forEach(s => s.classList.toggle('on', s === e.target));
    stage.dataset.step = e.target.dataset.step;
  }), { rootMargin: matchMedia('(max-width:900px)').matches ? '-72% 0px -26% 0px' : '-48% 0px -48% 0px' });
  steps.forEach(s => stepIO.observe(s));
  }

  /* Toast */
  const toast = $('#toast'); let tT;
  const say = (msg) => { $('#toastTxt').textContent = msg; toast.classList.add('show'); clearTimeout(tT); tT = setTimeout(() => toast.classList.remove('show'), 2400); };

  /* Tabs helper (modules + roles), with arrow-key support */
  const tabs = (list, onSelect) => {
    if (!list) return;
    const ts = $$('[role=tab]', list);
    const select = (t, focus) => {
      ts.forEach(x => {
        const on = x === t;
        x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) t.focus();
      onSelect && onSelect(t);
    };
    ts.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', e => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (d) { e.preventDefault(); select(ts[(i + d + ts.length) % ts.length], true); }
      });
    });
  };
  tabs($('#edificio .seg'));
  // Old links to #sin-app / #olvidados open the right tab
  const openCase = () => { const t = { '#sin-app': '#e-sin', '#olvidados': '#e-olv' }[location.hash]; if (t && $(t)) { $(t).click(); $('#edificio').scrollIntoView(); } };
  openCase(); addEventListener('hashchange', openCase);

  /* Hero tower: the building's three layers light in order (Caseta → Residentes → Administración),
     then separate as the hero scrolls away. SVG for everyone; tower3d.js mountHero adds WebGL on desktops.
     Both read the same classes (l-cas, l-res, l-adm) and the same 'urb:hero' scroll progress. */
  const ht = $('#heroTower');
  if (ht) {
    const svg = $('.ht-svg svg', ht);
    const RES = 7, FL = 9, FH = 20, X0 = 110, W = 130, BASE = 330, wW = (W - 16) / RES;
    let res = '';
    for (let f = 0; f < FL; f++) {
      const y = BASE - (f + 1) * FH;
      res += `<path class="side" d="M${X0 + W} ${y}l34 -16v${FH}l-34 16z"/><rect class="face" x="${X0}" y="${y}" width="${W}" height="${FH}"/>`;
      for (let c = 0; c < RES; c++) res += `<rect class="w" style="--c:${c}" x="${(X0 + 8 + c * wW).toFixed(1)}" y="${y + 5}" width="${(wW - 4).toFixed(1)}" height="${FH - 10}" rx="1.5"/>`;
      for (let c = 0; c < 3; c++) res += `<path class="ws" style="--c:${c + 4}" d="M${X0 + W + 6 + c * 10} ${y + 2 - c * 4.7}l7 -3.3v${FH - 10}l-7 3.3z"/>`;
    }
    const top = BASE - FL * FH;
    const adm = `<path class="side" d="M${X0 + W} ${top - 28}l34 -16v28l-34 16z"/><rect class="face" x="${X0}" y="${top - 28}" width="${W}" height="28"/>` +
      [0, 1, 2, 3].map(i => `<rect class="c" style="--c:${i}" x="${X0 + 8 + i * 29}" y="${top - 18}" width="25" height="8" rx="2"/>`).join('');
    const cas = `<path class="side" d="M${X0 + W} ${BASE}l34 -16v32l-34 16z"/><rect class="lobby" x="${X0}" y="${BASE}" width="${W}" height="32"/><rect class="door" x="${X0 + W / 2 - 20}" y="${BASE + 12}" width="40" height="20" rx="2"/>` +
      [0, 1].map(b => `<rect class="face" x="${X0 - 42 - b * 36}" y="${BASE + 8}" width="28" height="24" rx="3"/>` + [0, 1].map(j => `<rect class="l" style="--c:${b * 2 + j}" x="${X0 - 38 - b * 36 + j * 11}" y="${BASE + 14}" width="8" height="7" rx="1.5"/>`).join('')).join('');
    svg.innerHTML = `<ellipse class="gnd" cx="${X0 + W / 2 + 10}" cy="${BASE + 34}" rx="170" ry="26"/><g data-layer="cas">${cas}</g><g data-layer="res">${res}</g><g data-layer="adm">${adm}</g>`;

    // Separation of the layers, 0 = assembled. SVG moves 40 units per step; WebGL reads the same value.
    let introDone = reduce;
    const setSep = (v) => {
      window.urbHeroSep = v;
      ht.style.setProperty('--sep', (v * 40).toFixed(1));
      window.dispatchEvent(new CustomEvent('urb:hero', { detail: { sep: v } }));
    };
    // Intro, under 3 s: the building assembles in front of the visitor. Caseta lights, the residents'
    // floors drop onto it and light column by column, then the administration crown closes it.
    // It starts when the tower is really on screen (WebGL ready, or the SVG when there is no WebGL).
    let introStarted = false;
    const heroIntro = () => {
      if (introStarted) return; introStarted = true;
      if (reduce) { ht.classList.add('l-cas', 'l-res', 'l-adm'); return; }
      const at = (ms, fn) => setTimeout(fn, ms);
      at(250, () => ht.classList.add('l-cas'));
      at(800, () => { setSep(0.8); ht.classList.add('l-res'); });
      at(1600, () => { setSep(0); ht.classList.add('l-adm'); });
      at(2300, () => { introDone = true; lastP = -1; onScroll(); });
    };
    if (!reduce) setSep(1.6);
    window.addEventListener('urb:hero-ready', heroIntro, { once: true });
    window.urbHeroIntro = heroIntro;

    // Labels follow their layer (desktop); on narrow screens they are a plain list under the tower
    const wide = matchMedia('(min-width: 1080px)');
    const placeLabels = () => {
      if (!wide.matches || ht.classList.contains('gl')) return;
      const hr = ht.getBoundingClientRect();
      $$('.ht-lab', ht).forEach(el => {
        const g = $(`g[data-layer="${el.dataset.layer}"]`, svg).getBoundingClientRect();
        el.style.setProperty('--x', `${g.right - hr.left + 14}px`);
        el.style.setProperty('--y', `${g.top + g.height / 2 - hr.top}px`);
      });
    };
    // Scroll progress through the hero separates the layers (never pinned, never hijacked)
    const hero = $('#top');
    let ticking = false, lastP = -1;
    const onScroll = () => {
      ticking = false;
      if (!introDone) return;
      const p = reduce ? 0.5 : Math.max(0, Math.min(1, scrollY / (hero.offsetHeight * 0.55)));
      if (Math.abs(p - lastP) < 0.005) return;
      lastP = p;
      setSep(p);
      placeLabels();
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    addEventListener('resize', () => { lastP = -1; onScroll(); });
    if (reduce) setSep(0.5);
    placeLabels();
    // The SVG transition moves the layers; keep labels on them while it runs
    svg.addEventListener('transitionend', placeLabels);
  }

  /* Mobile dock: visible after the hero, hidden while pricing or the final CTA are on screen */
  const dock = $('#dock');
  let pastHero = false, ctaVisible = new Set();
  const paintDock = () => { const on = pastHero && !ctaVisible.size; dock.classList.toggle('on', on); document.body.classList.toggle('dock-on', on); };
  new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting; paintDock(); }, { threshold: 0 }).observe($('#heroTower') || $('.page-hero'));
  const ctaIO = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? ctaVisible.add(e.target) : ctaVisible.delete(e.target)); paintDock(); });
  ['#precios', '#demo', '#siguiente', 'footer'].forEach(sel => $(sel) && ctaIO.observe($(sel)));

  /* AI assistant demo: scripted conversations, no network */
  const CHAT = {
    res: {
      sub: 'Torre A · 101 · Miguel',
      hello: 'Hola, Miguel. Pregúntame del reglamento, tus paquetes, tu saldo o las amenidades.',
      qs: [
        { q: '¿Hasta qué hora puedo usar la alberca?', a: 'La alberca abre de <b>7:00 a 21:00</b>, todos los días menos el lunes, que es de mantenimiento. Puedes llevar hasta <b>4 invitados</b> por departamento.', src: 'Reglamento interno · art. 18' },
        { q: '¿Cuánto debo de mantenimiento?', a: 'Tienes pendiente la cuota de diciembre: <b class="num">$1,850.00</b>. Vence el día <b>10</b>; después se aplica un recargo de 5%.', src: 'Tu estado de cuenta' },
        { q: 'Apártame el asador el sábado a las 2', a: 'El Asador 2 está libre el sábado de 14:00 a 18:00. Te dejo la reserva lista:', card: { k: 'Reserva', i: 'calendar', tone: 'cyan', t: 'Asador 2', m: 'Sábado · 14:00 a 18:00 · hasta 15 personas', ok: 'Reservado. Lo ves en tus reservas.' } },
        { q: '¿Se permiten mascotas en el elevador?', a: 'No encontré eso en los documentos del edificio y prefiero no adivinar. <b>Le pasé tu pregunta a la administración</b> para que la responda.', src: 'Enviada a la administración', gap: true },
      ],
    },
    adm: {
      sub: 'Administración · 120 departamentos',
      hello: 'Hola, Laura. Puedo revisar cobranza, adeudos, comprobantes, incidencias y reservas, o preparar un aviso.',
      qs: [
        { q: '¿Quién debe más de dos cuotas?', a: '<b>3 departamentos</b> deben dos cuotas o más:', rows: [['Torre B · 204', '3 cuotas', '$5,550.00'], ['Torre A · 302', '2 cuotas', '$3,700.00'], ['Torre C · 110', '2 cuotas', '$3,700.00']], foot: 'Total vencido: <b class="num">$12,950.00</b>', src: 'Finanzas · hoy' },
        { q: '¿Qué comprobantes faltan por revisar?', a: 'Tienes <b>4 comprobantes</b> por revisar, por <b class="num">$7,400.00</b> en total. El más antiguo es de Torre A · 101, subido hace 3 días.', src: 'Finanzas · comprobantes' },
        { q: '¿Cuántas incidencias siguen abiertas?', a: 'Hay <b>5 abiertas</b>: 2 fugas, 2 luminarias y 1 de ruido. La más antigua es la fuga de Torre B, reportada hace 6 días.', src: 'Incidencias' },
        { q: 'Avisa que mañana cortan el agua de 9 a 13 h', a: 'Preparé el aviso para todos los residentes. Revísalo antes de publicarlo:', card: { k: 'Aviso', i: 'bell', tone: 'amber', t: 'Corte de agua mañana', m: 'Mañana de 9:00 a 13:00 no habrá agua en ninguna torre. Te recomendamos guardar agua desde hoy.', ok: 'Publicado. Ya les llegó a los residentes.' } },
      ],
    },
  };
  const log = $('#chatLog'), chips = $('#chatChips'), sub = $('#chatSub');
  if (log) {
    let who = 'res', used = new Set(), busy = false, gen = 0;
    const ico = (id) => `<svg class="ico"><use href="#i-${id}"/></svg>`;
    const add = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; };
    const renderChips = () => {
      const left = CHAT[who].qs.filter((_, i) => !used.has(i));
      chips.innerHTML = '';
      if (!left.length) {
        chips.innerHTML = `<p class="chat-done">Eso es todo en la demo. <button type="button" id="chatAgain">Empezar de nuevo</button></p>`;
        $('#chatAgain').addEventListener('click', () => reset(who, true));
        return;
      }
      CHAT[who].qs.forEach((x, i) => {
        if (used.has(i)) return;
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'chip'; b.disabled = busy;
        b.innerHTML = ico('send') + x.q;
        b.addEventListener('click', () => ask(i));
        chips.appendChild(b);
      });
    };
    const answer = (x) => {
      let h = x.a;
      if (x.rows) h += '<div class="rows">' + x.rows.map(r => `<div>${r[0]}<span>${r[1]}</span><span class="num">${r[2]}</span></div>`).join('') + '</div>';
      if (x.foot) h += `<p class="foot-l">${x.foot}</p>`;
      if (x.src) h += `<span class="src${x.gap ? ' gap' : ''}">${ico(x.gap ? 'message' : 'file')}${x.src}</span>`;
      add('msg bot', h);
      if (!x.card) return;
      const c = x.card;
      const card = add('propose', `<div class="k"><span class="s-bub tone-${c.tone}">${ico(c.i)}</span>${c.k} · por confirmar</div><b>${c.t}</b><p>${c.m}</p><div class="acts"><button type="button" class="yes">Confirmar</button><button type="button" class="no">Cancelar</button></div>`);
      const done = (ok) => {
        $('.acts', card).remove();
        if (ok) card.insertAdjacentHTML('beforeend', `<div class="ok">${ico('check')}${c.ok}</div>`);
        else { card.classList.add('off'); card.insertAdjacentHTML('beforeend', `<p style="margin-top:8px">Cancelado. No se hizo ningún cambio.</p>`); }
        log.scrollTop = log.scrollHeight;
      };
      $('.yes', card).addEventListener('click', () => done(true));
      $('.no', card).addEventListener('click', () => done(false));
    };
    const ask = (i) => {
      if (busy) return;
      const x = CHAT[who].qs[i], g = gen;
      used.add(i); busy = true; renderChips();
      add('msg me', x.q);
      const t = add('msg bot typing', '<i></i><i></i><i></i>');
      t.setAttribute('aria-label', 'Escribiendo');
      setTimeout(() => {
        if (g !== gen) return;
        t.remove(); answer(x); busy = false; renderChips();
      }, reduce ? 0 : 950);
    };
    const reset = (w, keepFocus) => {
      gen++; who = w; used = new Set(); busy = false;
      $$('.seg-ink button').forEach(b => b.setAttribute('aria-pressed', b.dataset.who === w));
      sub.textContent = CHAT[w].sub;
      log.innerHTML = '';
      add('msg bot', CHAT[w].hello);
      renderChips();
      if (keepFocus) { const f = $('.chip', chips); f && f.focus(); }
    };
    $$('.seg-ink button').forEach(b => b.addEventListener('click', () => { if (b.dataset.who !== who) reset(b.dataset.who); }));
    reset('res');
  }


  /* "Nobody left out" board */
if ($('#pending')) {
  const pend = $('#pending');
  $$('.board button.act').forEach(b => b.addEventListener('click', () => {
    const row = b.closest('.row-n');
    if (row.classList.contains('done')) return;
    const now = new Date(), hh = String(now.getHours()).padStart(2, '0'), mm = String(now.getMinutes()).padStart(2, '0');
    row.classList.add('done');
    b.innerHTML = `<svg class="ico"><use href="#i-check"/></svg>${b.dataset.done} ${hh}:${mm}`;
    b.setAttribute('aria-disabled', 'true');
    const left = $$('.board .row-n:not(.done)').length;
    pend.textContent = left;
    if (!left) say('Todo avisado. Queda registrado con hora y guardia.');
  }));
  }

  /* Forgotten packages day scrubber */
if ($('#days')) {
  const days = $('#days'), fill = $('#fill'), thumb = $('#thumb');
  const fmt = (d) => { const t = new Date(2026, 11, 17); t.setDate(t.getDate() + d); return t.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' }); };
  const stageFor = (d) => {
    if (d < 3) return { pill: ['Recién llegado', 'p-blue'], rT: 'Aviso de llegada', rP: 'Recibió su código de retiro al momento.', aT: 'En caseta', aP: 'El paquete aparece en la lista de pendientes.' };
    if (d < 15) {
      const n = Math.floor((d - 3) / 4) + 1, next = 3 + n * 4;
      const today = (d - 3) % 4 === 0;
      return { pill: [`Recordatorio ${n}`, 'p-blue'], rT: today ? `Recordatorio ${n} enviado hoy` : `Recordatorio ${n} enviado`, rP: `UrbantIA le recuerda cada 4 días. Siguiente: día ${next < 15 ? next : 15}.`, aT: 'En caseta', aP: 'Si no tiene app, la caseta lo ve en "Por avisar" para avisarle por interfón.' };
    }
    if (d < 30) return { pill: ['Olvidado', 'p-amber'], rT: 'Último aviso', rP: `"Tu paquete se devolverá el ${fmt(30 - d)}." Fecha real de devolución incluida.`, aT: 'Alerta en "Olvidados"', aP: 'Administración y caseta lo ven con los días que lleva y la fecha de devolución.' };
    return { pill: ['Por devolver', 'p-red'], rT: 'Aviso de devolución', rP: 'Recibe el aviso de que su paquete fue devuelto, con fecha y motivo.', aT: 'El guardia lo marca devuelto', aP: 'Queda registrado quién lo devolvió, cuándo y por qué.' };
  };
  const paintDays = () => {
    const d = +days.value, p = d / 30 * 100, s = stageFor(d);
    fill.style.width = p + '%'; thumb.style.left = p + '%';
    $('#dayN').textContent = d;
    $('#dayLbl').textContent = d === 1 ? 'día en caseta' : 'días en caseta';
    const pill = $('#dayPill'); pill.textContent = s.pill[0]; pill.className = 'pill ' + s.pill[1];
    $('#resT').textContent = s.rT; $('#resP').textContent = s.rP;
    $('#admT').textContent = s.aT; $('#admP').textContent = s.aP;
    days.setAttribute('aria-valuetext', `${d} días: ${s.pill[0]}`);
    $$('.track .mk.big').forEach((m, i) => m.classList.toggle('hit', d >= [0, 15, 30][i]));
  };
  days.addEventListener('input', () => { stopPlay(); paintDays(); });
  paintDays();
  let playT = null;
  const stopPlay = () => { if (playT) { clearInterval(playT); playT = null; } };
  const play = (to = 30) => {
    stopPlay(); if (+days.value >= to) days.value = 0;
    playT = setInterval(() => { days.value = +days.value + 1; paintDays(); if (+days.value >= to) stopPlay(); }, reduce ? 0 : 110);
  };
  $('#playDays').addEventListener('click', () => play(30));
  if (!reduce) {
    const fio = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { fio.disconnect(); setTimeout(() => { if (+days.value === 0) play(15); }, 500); }
    }), { threshold: .6 });
    fio.observe($('#track'));
  }
  }

  /* Pricing calculator: three account types, each with its own features and quantity.
     PRICES is the single source of truth for every number shown in the calculator. */
if ($('#precios')) {
  const PRICES = {
    res: { n: 'Residente', unit: 'depto', unitPl: 'deptos', all: 14, min: 40, volFrom: 301, volDisc: .10, f: {
      paq:    { n: 'Avisos de paquetes', d: 'Aviso al instante con foto y código de retiro, recordatorios, y enviar a alguien más por él', p: 3, i: 'package', t: 'blue' },
      pases:  { n: 'Pases QR para visitas', d: 'Invitados, eventos con cupo y personal con horario; aviso cuando llegan', p: 3, i: 'qr', t: 'violet' },
      amen:   { n: 'Reservar amenidades', d: 'Horarios, aforo y reglas, sin dobles reservas', p: 2, i: 'calendar', t: 'cyan' },
      avisos: { n: 'Avisos y reportes', d: 'Comunicados oficiales y reportes con foto y seguimiento', p: 2, i: 'bell', t: 'amber' },
      asam:   { n: 'Votar en asambleas', d: 'Asistencia, voto desde el teléfono y resultados', p: 2, i: 'vote', t: 'violet' },
      cuenta: { n: 'Estado de cuenta y pagos', d: 'Adeudos, saldo, referencia SPEI para pagar y subir comprobantes', p: 3, i: 'dollar', t: 'green' },
      ia:     { n: 'Asistente con IA', d: 'Responde con el reglamento y sus datos; prepara reservas, pases y reportes para que el residente confirme', p: 3, i: 'sparkle', t: 'blue' },
    }, incl: 'Incluye sin costo: reglamento y documentos, horarios de servicios y mantenimiento, y la familia en la misma cuenta.' },
    cas: { n: 'Caseta', unit: 'caseta', unitPl: 'casetas', all: 299, min: 1, f: {
      paq:    { n: 'Recepción de paquetes', d: 'Lectura de la guía con foto o dictado; entrega con código, firma o identificación; recordatorios y devoluciones', p: 199, i: 'scan', t: 'blue' },
      vis:    { n: 'Control de visitas', d: 'Escaneo de pases QR, invitados de eventos, gafete de salida y bitácora', p: 149, i: 'qr', t: 'violet' },
    }, incl: 'Incluye sin costo: funciona sin internet, turnos de guardias y lista de vecinos sin app.' },
    adm: { n: 'Administración', unit: 'administrador', unitPl: 'administradores', all: 349, min: 1, extra: 99, f: {
      base:   { n: 'Panel web y app de administración', d: 'Padrón e invitaciones, torres y deptos, guardias y turnos, documentos, horarios y mantenimiento', p: 149, i: 'monitor', t: 'blue', fixed: true },
      fin:    { n: 'Finanzas', d: 'Cargos del mes, recargos y condonaciones, comprobantes, saldos por depto y exportar a Excel', p: 149, i: 'dollar', t: 'green' },
      asam:   { n: 'Asambleas', d: 'Convocatoria, indivisos, quórum, mayoría simple o calificada, voto presencial y acta', p: 79, i: 'vote', t: 'violet' },
      ia:     { n: 'Asistente con IA', d: 'Cobranza, adeudos e incidencias al momento; redacta avisos', p: 79, i: 'sparkle', t: 'cyan' },
    }, incl: 'Incluye sin costo: administrar lo que contrates para residentes (avisos, reportes, amenidades), varios condominios en una cuenta y modo caseta en tu teléfono.' },
  };
  // Module bundles used by the quick presets and the "Agregar a mi cotización" buttons in Módulos
  const BUNDLES = {
    caseta:    { n: 'Caseta', res: ['paq', 'pases'], cas: ['paq', 'vis'], adm: [] },
    comunidad: { n: 'Comunidad', res: ['amen', 'avisos', 'asam'], cas: [], adm: ['asam'] },
    finanzas:  { n: 'Finanzas', res: ['cuenta'], cas: [], adm: ['fin'] },
    ia:        { n: 'Asistente con IA', res: ['ia'], cas: [], adm: ['ia'] },
  };
  // A feature on one account that needs its counterpart on another to work
  const NEEDS = [
    [['res', 'paq'], ['cas', 'paq'], 'Para avisar paquetes, la caseta necesita <b>Recepción de paquetes</b>.'],
    [['cas', 'paq'], ['res', 'paq'], 'Agrega <b>Avisos de paquetes</b> para que cada residente reciba su código.'],
    [['res', 'pases'], ['cas', 'vis'], 'Para validar los pases QR, la caseta necesita <b>Control de visitas</b>.'],
    [['cas', 'vis'], ['res', 'pases'], 'Agrega <b>Pases QR para visitas</b> para que los residentes autoricen desde su app.'],
    [['res', 'cuenta'], ['adm', 'fin'], 'Para mostrar estados de cuenta, la administración necesita <b>Finanzas</b>.'],
    [['res', 'asam'], ['adm', 'asam'], 'Para votar, la administración necesita <b>Asambleas</b>.'],
  ];
  const ACCTS = ['res', 'cas', 'adm'];
  // Building modules switched on by each feature (same names as the admin panel's plan)
  const MODULES = [
    ['Paquetes', [['res', 'paq'], ['cas', 'paq']]], ['Visitas', [['res', 'pases'], ['cas', 'vis']]],
    ['Amenidades', [['res', 'amen']]], ['Comunidad', [['res', 'avisos']]], ['Asambleas', [['res', 'asam'], ['adm', 'asam']]],
    ['Finanzas', [['res', 'cuenta'], ['adm', 'fin']]], ['Asistente', [['res', 'ia']]], ['Asistente de administración', [['adm', 'ia']]],
  ];
  const money = (n, dec = 0) => '$' + n.toLocaleString('es-MX', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const uR = $('#unitsR'), uN = $('#unitsN'), sw = $('#switching');
  const qtyEl = { cas: $('#qty-cas'), adm: $('#qty-adm') };

  ACCTS.forEach(a => {
    const A = PRICES[a];
    $(`#mods-${a}`).innerHTML = Object.entries(A.f).map(([k, f]) => `
      <label class="mod-opt${f.fixed ? ' fixed' : ''}">
        <input type="checkbox" name="f-${a}" value="${k}"${f.fixed ? ' checked disabled' : ''} />
        <span class="box"><svg class="ico"><use href="#i-check"/></svg></span>
        <span class="bub tone-${f.t}"><svg class="ico"><use href="#i-${f.i}"/></svg></span>
        <span><b>${f.n}</b><small>${f.d}${f.fixed ? ' · siempre incluido' : ''}</small></span>
        <span class="pr num">${money(f.p)}<small> /${A.unit}</small></span>
      </label>`).join('') + (A.incl ? `<p class="incl"><svg class="ico"><use href="#i-check"/></svg>${A.incl}</p>` : '');
    $(`[data-bundle="${a}"]`).innerHTML = `Todas: <span class="num">${money(A.all)}</span> /${A.unit}`;
  });
  const boxes = (a) => $$(`input[name=f-${a}]`);
  const sel = (a) => boxes(a).filter(b => b.checked).map(b => b.value);
  const setSel = (a, list) => boxes(a).forEach(b => { if (!PRICES[a].f[b.value].fixed) b.checked = list.includes(b.value); });
  const has = ([a, k]) => sel(a).includes(k);

  // Price of one account with the chosen features; everything selected (or more expensive) = "all" price
  const acctRate = (a, fs) => {
    const A = PRICES[a], keys = Object.keys(A.f);
    const list = fs.reduce((s, k) => s + A.f[k].p, 0);
    const optional = keys.filter(k => !A.f[k].fixed);
    const onlyFixed = fs.every(k => A.f[k].fixed);
    const allOn = keys.every(k => fs.includes(k));
    const capped = !allOn && list >= A.all;
    return { list, rate: allOn || capped ? A.all : list, allOn, capped, onlyFixed, optional };
  };

  // S: optional {res, cas, adm} feature lists to price a package without touching the checkboxes
  const calc = (S) => {
    const units = Math.max(1, Math.min(5000, Math.round(+uN.value || 0)));
    const out = { units, acct: {}, monthly: 0, list: 0 };
    for (const a of ACCTS) {
      const A = PRICES[a], fs = S ? S[a] : sel(a), r = acctRate(a, fs);
      let qty = a === 'res' ? units : Math.max(A.min, Math.round(+qtyEl[a].value || A.min));
      const active = a === 'adm' ? true : fs.length > 0;
      const billable = a === 'res' ? Math.max(units, A.min) : qty;
      const disc = a === 'res' && r.allOn && units >= A.volFrom ? A.volDisc : 0;
      const rate = active ? +(r.rate * (1 - disc)).toFixed(2) : 0;
      // Additional administrators share the first one's features at a flat price
      const extraN = A.extra && active ? billable - 1 : 0;
      const sub = +((A.extra ? Math.min(billable, 1) : billable) * rate + extraN * (A.extra || 0)).toFixed(2);
      out.acct[a] = { ...r, fs, qty, billable, disc, rate, sub, active, extraN };
      out.monthly += sub;
      out.list += active ? (A.extra ? r.list + extraN * A.extra : billable * r.list) : 0;
    }
    out.monthly = +out.monthly.toFixed(2);
    out.free = sw.getAttribute('aria-checked') === 'true' ? 2 : 1;
    out.firstYear = out.monthly * (12 - out.free);
    out.allEverything = ACCTS.every(a => out.acct[a].allOn);
    return out;
  };

  const tip = () => {
    for (const [from, to, msg] of NEEDS) if (has(from) && !has(to)) return { msg, add: to };
    const q = calc();
    for (const a of ACCTS) {
      const A = PRICES[a], r = q.acct[a];
      if (!r.active || r.allOn || r.onlyFixed) continue;
      const missing = Object.keys(A.f).filter(k => !r.fs.includes(k));
      const extra = A.all - r.rate;
      if (missing.length && extra <= Math.min(...missing.map(k => A.f[k].p)))
        return { msg: extra <= 0 ? `${A.n}: con lo que elegiste, <b>todas las funciones</b> te salen al mismo precio.` : `${A.n}: agrega lo que falta por solo <b class="num">${money(extra)}</b> más por ${A.unit} y tienes todas las funciones.`, addAll: a };
    }
    if (q.acct.res.allOn && q.units >= 250 && q.units < PRICES.res.volFrom) return { msg: `A partir de ${PRICES.res.volFrom} departamentos, residentes con todas las funciones tiene 10% de descuento.` };
    return null;
  };

  /* Live tower: the quote's building lights a layer per account and a window column per feature.
     The SVG is the baseline everyone sees; assets/tower3d.js replaces it with WebGL on capable desktops
     and listens to the same 'urb:plan' event. */
  const TW = { res: Object.keys(PRICES.res.f), cas: Object.keys(PRICES.cas.f), adm: Object.keys(PRICES.adm.f) };
  const towerEl = $('#tower');
  const floorsFor = (u) => Math.max(3, Math.min(12, Math.round(Math.sqrt(u) * 0.55)));
  if (towerEl) {
    const FH = 9, X0 = 132, W = 104, BASE = 140, S = '<svg viewBox="0 0 320 176" aria-hidden="true">';
    const win = (f, i) => { const w = (W - 14) / 7; return `<rect class="w" data-k="${TW.res[i]}" x="${(X0 + 8 + i * w).toFixed(1)}" y="${BASE - (f + 1) * FH + 2}" width="${(w - 3).toFixed(1)}" height="${FH - 4}" rx="1"/>`; };
    let floors = '';
    for (let f = 0; f < 12; f++) floors += `<g class="fl" data-f="${f}" style="--d:${f * 30}ms"><path class="side" d="M${X0 + W} ${BASE - (f + 1) * FH}l26 -12v${FH}l-26 12z"/><rect class="face" x="${X0}" y="${BASE - (f + 1) * FH}" width="${W}" height="${FH}"/>${TW.res.map((_, i) => win(f, i)).join('')}</g>`;
    const crown = `<g class="crown"><path class="side" d="M${X0 + W} ${BASE - 14}l26 -12v14l-26 12z"/><rect class="face" x="${X0}" y="${BASE - 14}" width="${W}" height="14"/>${TW.adm.map((k, i) => `<rect class="c" data-k="${k}" x="${X0 + 6 + i * 24}" y="${BASE - 10}" width="20" height="6" rx="1.5"/>`).join('')}</g>`;
    const booths = [0, 1, 2].map(i => `<g class="bo" data-b="${i}"><rect class="face" x="${108 - i * 34}" y="${BASE + 2}" width="26" height="20" rx="2"/>${TW.cas.map((k, j) => `<rect class="l" data-k="${k}" x="${112 - i * 34 + j * 10}" y="${BASE + 8}" width="7" height="6" rx="1"/>`).join('')}</g>`).join('');
    towerEl.innerHTML = `<div class="tw-svg">${S}<line class="gnd" x1="20" x2="300" y1="${BASE + 24}" y2="${BASE + 24}"/>${floors}${crown}<rect class="lobby" x="${X0}" y="${BASE}" width="${W}" height="24"/><path class="side" d="M${X0 + W} ${BASE}l26 -12v24l-26 12z"/>${booths}<text class="more" x="20" y="${BASE + 16}"></text></svg></div>
      <div class="tw-legend"><span class="adm"><i></i>Administración <b class="num" data-n="adm"></b></span><span class="res"><i></i>Residentes <b class="num" data-n="res"></b></span><span class="cas"><i></i>Caseta <b class="num" data-n="cas"></b></span></div>`;
  }
  const paintTower = (q) => {
    if (!towerEl) return;
    const n = floorsFor(q.units), on = { res: q.acct.res.active ? q.acct.res.fs : [], cas: q.acct.cas.active ? q.acct.cas.fs : [], adm: q.acct.adm.fs };
    $$('.fl', towerEl).forEach(g => g.classList.toggle('on', +g.dataset.f < n));
    $$('.w', towerEl).forEach(r => r.classList.toggle('lit', on.res.includes(r.dataset.k)));
    $$('.c', towerEl).forEach(r => r.classList.toggle('lit', on.adm.includes(r.dataset.k)));
    const nb = Math.min(3, q.acct.cas.qty);
    $$('.bo', towerEl).forEach(g => g.classList.toggle('on', +g.dataset.b < nb));
    $$('.l', towerEl).forEach(r => r.classList.toggle('lit', on.cas.includes(r.dataset.k)));
    $('.crown', towerEl).style.transform = `translateY(${-n * 9}px)`;
    $('.more', towerEl).textContent = q.acct.cas.qty > 3 ? `+${q.acct.cas.qty - 3}` : '';
    for (const a of ACCTS) $(`[data-n="${a}"]`, towerEl).textContent = `${on[a].length}/${TW[a].length}`;
    towerEl.setAttribute('aria-label', `Tu edificio: ${q.units} departamentos, ${q.acct.cas.qty} caseta${q.acct.cas.qty > 1 ? 's' : ''}. Encendidas: ${on.res.length} de ${TW.res.length} funciones de residente, ${on.cas.length} de ${TW.cas.length} de caseta y ${on.adm.length} de ${TW.adm.length} de administración.`);
    window.urbPlan = { floors: n, units: q.units, casetas: q.acct.cas.qty, keys: TW, on };
    window.dispatchEvent(new CustomEvent('urb:plan', { detail: window.urbPlan }));
  };
  // Price counts to its new value in 300 ms; with reduced motion it changes at once
  let countT = null;
  const countTo = (el, from, to) => {
    cancelAnimationFrame(countT);
    if (reduce || from === null || from === to) { el.textContent = money(to); return; }
    const t0 = performance.now(), step = (t) => {
      const k = Math.min(1, (t - t0) / 300), e = 1 - Math.pow(1 - k, 3);
      el.textContent = money(Math.round(from + (to - from) * e));
      if (k < 1) countT = requestAnimationFrame(step); else el.textContent = money(to);
    };
    countT = requestAnimationFrame(step);
  };

  // Packages: the same bundles the quick buttons apply, priced for the current building
  const WA = '525615419178';
  const FIXED = (a) => Object.keys(PRICES[a].f).filter(k => PRICES[a].f[k].fixed);
  const planNames = (q) => q === 'all' ? Object.keys(BUNDLES) : q.split(',');
  const bundleSel = (names) => Object.fromEntries(ACCTS.map(a => [a, [...new Set([...FIXED(a), ...names.flatMap(n => BUNDLES[n][a])])]]));
  const sameSel = (S) => ACCTS.every(a => { const cur = sel(a); return cur.length === S[a].length && S[a].every(k => cur.includes(k)); });
  const custom = $('#custom'), customT = $('#customT');
  const openCustom = (on) => { custom.classList.toggle('open', on); customT.setAttribute('aria-expanded', on); };
  customT.addEventListener('click', () => openCustom(!custom.classList.contains('open')));
  const TOTAL_F = ACCTS.reduce((n, a) => n + Object.keys(PRICES[a].f).length, 0);

  let lastTotal = null;
  const render = () => {
    const q = calc();
    paintTower(q);
    $$('.plan').forEach(b => {
      const S = bundleSel(planNames(b.dataset.quick));
      $('[data-pp]', b).textContent = money(calc(S).monthly) + ' /mes';
      b.setAttribute('aria-pressed', sameSel(S));
    });
    const nSel = ACCTS.reduce((n, a) => n + sel(a).length, 0);
    $('#customSum').textContent = `${nSel} de ${TOTAL_F} funciones elegidas`;
    const any = q.monthly > 0;
    $('#qBody').hidden = !any; $('#qEmpty').hidden = any;
    $('#qbar').classList.toggle('empty', !any);
    ACCTS.forEach(a => {
      const r = q.acct[a];
      $(`#sub-${a}`).textContent = r.active ? money(r.sub) : '—';
      $(`[data-bundle="${a}"]`).classList.toggle('on', r.allOn || r.capped);
    });
    $('#planName').textContent = q.allEverything ? 'Todo incluido' : 'A tu medida';
    $$('.add-btn').forEach(b => {
      const B = BUNDLES[b.dataset.add], on = ACCTS.every(a => B[a].every(k => sel(a).includes(k)));
      b.setAttribute('aria-pressed', on);
      b.innerHTML = on ? '<svg class="ico"><use href="#i-check"/></svg>En tu cotización' : '<svg class="ico"><use href="#i-plus"/></svg>Agregar a mi cotización';
    });
    if (!any) { $('#srTotal').textContent = 'Sin funciones seleccionadas'; return; }

    const tot = $('#total'); countTo(tot, lastTotal, q.monthly);
    if (lastTotal !== null && lastTotal !== q.monthly) { tot.classList.remove('bump'); void tot.offsetWidth; tot.classList.add('bump'); }
    lastTotal = q.monthly;
    $('#perU').textContent = money(q.monthly / q.units, 2);
    $('#qbTotal').textContent = $('#qsTotal').textContent = money(q.monthly);
    $('#qbPer').textContent = $('#qsPer').textContent = money(q.monthly / q.units, 2);

    const L = [];
    for (const a of ACCTS) {
      const A = PRICES[a], r = q.acct[a];
      if (!r.active) continue;
      const what = r.allOn ? 'todas las funciones' : r.capped ? 'todas las funciones, al mismo precio que tu selección' : r.fs.map(k => A.f[k].n).join(', ');
      const qtyTxt = r.extraN ? `1 × ${money(r.rate)} + ${r.extraN} adicional${r.extraN > 1 ? 'es' : ''} × ${money(A.extra)}` : `${r.billable} ${r.billable === 1 ? A.unit : A.unitPl} × ${money(r.rate, r.rate % 1 ? 2 : 0)}`;
      L.push([`<b>${A.n}</b> · ${qtyTxt}<small>${what}</small>`, money(r.sub)]);
    }
    const saved = q.list - q.monthly;
    if (saved > 0.5) L.push(['Ahorro por elegir todas las funciones', '−' + money(saved) + ' /mes', 'save']);
    if (q.acct.res.disc) L.push(['Incluye descuento por volumen (10%)', '', 'save']);
    if (q.acct.res.active && q.units < PRICES.res.min) L.push([`Mínimo facturable: ${PRICES.res.min} deptos`, `tienes ${q.units}`]);
    L.push([`Primer año (${q.free === 2 ? '2 meses gratis' : '1 mes de prueba gratis'})`, money(q.firstYear), 'first']);
    $('#lines').innerHTML = $('#qsLines').innerHTML = L.map(([a, b, c]) => `<div class="ln ${c || ''}"><span>${a}</span><span class="num">${b}</span></div>`).join('');

    const t = tip(), tp = $('#tip'), tt = $('#tipTxt');
    tp.hidden = !t;
    if (t) {
      tt.innerHTML = t.msg + (t.add || t.addAll ? ' <button type="button" id="tipAdd">Agregar</button>' : '');
      const ab = $('#tipAdd', tt);
      if (ab) ab.addEventListener('click', () => {
        if (t.add) setSel(t.add[0], [...sel(t.add[0]), t.add[1]]);
        else setSel(t.addAll, Object.keys(PRICES[t.addAll].f));
        render(); say('Agregado a tu cotización');
      });
    }
    $('#srTotal').textContent = `Total: ${money(q.monthly)} al mes más IVA`;

    const lines = ACCTS.filter(a => q.acct[a].active).map(a => {
      const A = PRICES[a], r = q.acct[a];
      const qtyTxt = r.extraN ? `1 × ${money(r.rate)} + ${r.extraN} adicional(es) × ${money(A.extra)}` : `${r.billable} ${r.billable === 1 ? A.unit : A.unitPl} × ${money(r.rate, 2)}`;
      return `${A.n}: ${qtyTxt} = ${money(r.sub)} (${r.allOn || r.capped ? 'todas las funciones' : r.fs.map(k => A.f[k].n).join(', ')})`;
    });
    const mods = MODULES.filter(([, need]) => need.some(([a, k]) => q.acct[a].active && q.acct[a].fs.includes(k))).map(([n]) => n);
    const body = [`Hola, me interesa UrbantIA para mi condominio.`, ``, `Departamentos: ${q.units}`, ...lines, `Total estimado: ${money(q.monthly)} al mes + IVA`, `Módulos: ${mods.join(', ') || 'ninguno'}`, q.free === 2 ? 'Vengo de otro sistema.' : '', ``, `Cotización: ${shareURL()}`].filter(x => x !== '').join('\n');
    const mail = `mailto:hola@urbantia.mx?subject=${encodeURIComponent('Cotización UrbantIA · ' + q.units + ' deptos')}&body=${encodeURIComponent(body)}`;
    $$('.js-mail').forEach(a => { a.href = mail; });
    $$('.js-wa').forEach(a => { a.href = `https://wa.me/${WA}?text=${encodeURIComponent(body)}`; });
    shareText = `Cotización UrbantIA para ${q.units} departamentos: ${money(q.monthly)} al mes + IVA (${money(q.monthly / q.units, 2)} por depto).`;
  };
  let shareText = '';

  const shareURL = () => {
    const q = calc(), u = new URL(location.href);
    u.hash = 'precios'; u.search = '';
    u.searchParams.set('deptos', q.units);
    u.searchParams.set('residente', sel('res').join(','));
    u.searchParams.set('casetas', q.acct.cas.qty);
    u.searchParams.set('caseta', sel('cas').join(','));
    u.searchParams.set('admins', q.acct.adm.qty);
    u.searchParams.set('admin', sel('adm').filter(k => !PRICES.adm.f[k].fixed).join(','));
    if (q.free === 2) u.searchParams.set('cambio', '1');
    return u.toString();
  };

  const applyBundles = (names) => {
    ACCTS.forEach(a => setSel(a, [...new Set(names.flatMap(n => BUNDLES[n][a]))]));
  };

  const setUnits = (v, from) => {
    v = Math.max(1, Math.min(5000, Math.round(+v || 0)));
    if (from !== 'n') uN.value = v;
    uR.value = Math.min(1000, Math.max(10, v));
    uR.style.setProperty('--p', ((uR.value - 10) / 990 * 100) + '%');
    render();
  };
  const setQty = (a, v) => {
    const el = qtyEl[a];
    el.value = Math.max(+el.min, Math.min(+el.max, Math.round(+v || +el.min)));
    render();
  };
  uR.addEventListener('input', () => setUnits(uR.value, 'r'));
  uN.addEventListener('input', () => { if (uN.value !== '') setUnits(uN.value, 'n'); });
  uN.addEventListener('blur', () => setUnits(uN.value));
  $$('.presets button[data-u]').forEach(b => b.addEventListener('click', () => setUnits(b.dataset.u)));
  $$('.stepper').forEach(s => {
    const a = s.dataset.qty, el = qtyEl[a];
    $$('button', s).forEach(b => b.addEventListener('click', () => setQty(a, +el.value + +b.dataset.d)));
    el.addEventListener('input', () => { if (el.value !== '') render(); });
    el.addEventListener('blur', () => setQty(a, el.value));
  });
  $$('[data-quick]').forEach(b => b.addEventListener('click', () => {
    applyBundles(planNames(b.dataset.quick));
    render(); say(`Paquete ${b.dataset.name} elegido`);
  }));
  ACCTS.forEach(a => boxes(a).forEach(b => b.addEventListener('change', render)));
  sw.addEventListener('click', () => { sw.setAttribute('aria-checked', sw.getAttribute('aria-checked') !== 'true'); render(); });
  tabs($('.acct-tabs'));

  $$('.add-btn').forEach(b => b.addEventListener('click', () => {
    const B = BUNDLES[b.dataset.add], on = !ACCTS.every(a => B[a].every(k => sel(a).includes(k)));
    ACCTS.forEach(a => setSel(a, on ? [...new Set([...sel(a), ...B[a]])] : sel(a).filter(k => !B[a].includes(k))));
    render();
    say(on ? `${B.n} agregado a tu cotización` : `${B.n} quitado de tu cotización`);
  }));

  // Phones open the system share sheet (WhatsApp, Mensajes, correo); elsewhere the link is copied
  const canShare = !!navigator.share && matchMedia('(pointer: coarse)').matches;
  $$('.js-share').forEach(b => {
    if (canShare) { $('span', b).textContent = 'Compartir cotización'; $('use', b).setAttribute('href', '#i-send'); }
    b.addEventListener('click', async () => {
      const url = shareURL();
      if (canShare) {
        try { await navigator.share({ title: 'Cotización UrbantIA', text: shareText, url }); } catch (e) { /* closed by the user */ }
        return;
      }
      try { await navigator.clipboard.writeText(url); say('Enlace copiado'); }
      catch { prompt('Copia este enlace:', url); }
    });
  });

  /* Phones: a price bar stays at the bottom while choosing features, so every change shows its price.
     It hides when the full quote is on screen or the keyboard is up, and opens the breakdown as a sheet. */
  const qbar = $('#qbar'), sheet = $('#qsheet'), quoteEl = $('.quote');
  let inCalc = false, quoteOn = false, typing = false;
  const paintBar = () => {
    const on = inCalc && !quoteOn && !typing && !sheet.open;
    qbar.classList.toggle('on', on); document.body.classList.toggle('qbar-on', on);
  };
  new IntersectionObserver(([e]) => { inCalc = e.isIntersecting; paintBar(); }, { rootMargin: '-30% 0px 0px 0px' }).observe($('.calc-in'));
  new IntersectionObserver(([e]) => { quoteOn = e.isIntersecting; paintBar(); }, { threshold: .25 }).observe(quoteEl);
  $('.calc-in').addEventListener('focusin', e => { if (e.target.type === 'number') { typing = true; paintBar(); } });
  $('.calc-in').addEventListener('focusout', () => { typing = false; paintBar(); });
  const closeSheet = () => { sheet.classList.remove('up'); setTimeout(() => { sheet.close(); paintBar(); }, reduce ? 0 : 220); };
  $('#qbarOpen').addEventListener('click', () => { sheet.showModal(); requestAnimationFrame(() => sheet.classList.add('up')); paintBar(); });
  $('#qsClose').addEventListener('click', closeSheet);
  sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
  sheet.addEventListener('cancel', e => { e.preventDefault(); closeSheet(); });

  $('#fine').textContent = `Precios en MXN al mes, más IVA. Residentes: por departamento, mínimo ${PRICES.res.min} departamentos facturables y 10% de descuento con todas las funciones a partir de ${PRICES.res.volFrom}. Caseta: por teléfono o tablet de acceso. Administración: precio del primer administrador según sus funciones; cada adicional $${PRICES.adm.extra} con las mismas funciones. Asistente con IA: hasta 10 preguntas al día por residente y 20 por administrador. 1 mes de prueba gratis.`;

  // Restore a shared quote from the URL (default: Caseta). Old links with ?funciones= still work.
  const P = new URLSearchParams(location.search);
  const list = (k) => (P.get(k) || '').split(',').filter(Boolean);
  if (P.has('residente') || P.has('caseta') || P.has('admin')) {
    setSel('res', list('residente')); setSel('cas', list('caseta')); setSel('adm', list('admin'));
    qtyEl.cas.value = P.get('casetas') || 1; qtyEl.adm.value = P.get('admins') || 1;
  } else if (P.has('funciones')) {
    const old = list('funciones'), map = { paqueteria: 'caseta', visitas: 'caseta', amenidades: 'comunidad', avisos: 'comunidad', asambleas: 'comunidad', finanzas: 'finanzas' };
    applyBundles([...new Set(old.map(k => map[k]).filter(Boolean))]);
  } else if (P.has('agregar')) {
    applyBundles([...new Set(['caseta', ...list('agregar').filter(k => BUNDLES[k])])]);
    say('Agregado a tu cotización');
  } else applyBundles(['caseta']);
  if (P.get('cambio') === '1') sw.setAttribute('aria-checked', 'true');
  setUnits(P.get('deptos') || 120);
  // A shared or added selection that is not one of the packages opens the detail right away
  if (!$$('.plan').some(b => b.getAttribute('aria-pressed') === 'true')) openCustom(true);
  }

  /* "Start" line draws when visible */
  const sIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('drawn'); sIO.disconnect(); } }), { threshold: .4 });
  if ($('#start')) sIO.observe($('#start'));

  /* FAQ accordion (one open at a time) */
  $$('.qa button').forEach(b => b.addEventListener('click', () => {
    const qa = b.closest('.qa'), open = !qa.classList.contains('open');
    $$('.qa').forEach(x => { x.classList.remove('open'); $('button', x).setAttribute('aria-expanded', 'false'); });
    if (open) { qa.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
  }));

  /* Parcel story (paquetes.html): read the label (photo or dictation) → confirm → the parcel lands
     in its apartment's bin → the resident is notified. Under 4 s; with reduced motion it shows the end state.
     parcels.js adds real physics on capable desktops; without it the bin simply lights up. */
  const pk = $('#parcels');
  if (pk) {
    const RUNS = [
      { d: '302', bin: 3, name: 'MIGUEL ORTEGA', carrier: 'amazon', carrierN: 'Amazon', code: '971801', mode: 'ocr', size: 0 },
      { d: '101', bin: 0, name: 'LAURA PÉREZ', carrier: 'DHL', carrierN: 'DHL', code: '384120', mode: 'voz', size: 2 },
      { d: '201', bin: 2, name: 'CARMEN RUIZ', carrier: 'Mercado Libre', carrierN: 'Mercado Libre', code: '550912', mode: 'ocr', size: 3 },
      { d: '102', bin: 1, name: 'JORGE SALAS', carrier: 'Estafeta', carrierN: 'Estafeta', code: '207346', mode: 'voz', size: 1 },
    ];
    const F = (k) => $(`[data-f="${k}"]`, pk);
    let i = 0, timers = [], busy = false;
    const later = (ms, fn) => timers.push(setTimeout(fn, ms));
    const done = (r) => {
      pk.classList.add('s-done');
      $$('.pk-svg .bin', pk).forEach((b, j) => b.classList.toggle('lit', j === r.bin));
      busy = false;
    };
    const run = (r) => {
      timers.forEach(clearTimeout); timers = []; busy = true;
      pk.classList.remove('s-read', 's-ok', 's-done');
      pk.dataset.mode = r.mode;
      F('carrier').textContent = r.carrier; F('name').textContent = r.name; F('addr').textContent = `TORRE A · DEPTO ${r.d}`;
      F('d').textContent = r.d; F('carrier2').textContent = r.carrierN; F('code').textContent = r.code;
      if (reduce) { pk.classList.add('s-read', 's-ok'); done(r); return; }
      void pk.offsetWidth;
      pk.classList.add('s-read');
      later(1150, () => {
        pk.classList.add('s-ok');
        window.dispatchEvent(new CustomEvent('urb:parcel', { detail: { bin: r.bin, size: r.size } }));
        const onLand = (e) => { if (e.detail.bin === r.bin) { window.removeEventListener('urb:parcel-landed', onLand); done(r); } };
        window.addEventListener('urb:parcel-landed', onLand);
        // Without physics (or if it stalls) the bin lights after the fall would have ended
        later(window.parcelGL ? 3200 : 900, () => { window.removeEventListener('urb:parcel-landed', onLand); if (busy) done(r); });
      });
    };
    $('.pk-again', pk).addEventListener('click', () => { i = (i + 1) % RUNS.length; run(RUNS[i]); });
    if (reduce) run(RUNS[0]);
    else {
      const pio = new IntersectionObserver(es => { if (es[0].isIntersecting) { pio.disconnect(); setTimeout(() => run(RUNS[0]), window.parcelGL ? 200 : 600); } }, { threshold: 0.5 });
      // Give the physics scene a moment to load before the first run
      setTimeout(() => pio.observe(pk), 900);
    }
  }

  /* WebGL scenes: only on desktops that can afford them, never with reduced motion.
     The page is complete without them; each scene mounts when it is 200px from the viewport. */
  const canGL = (() => {
    if (reduce || !matchMedia('(min-width: 900px)').matches || (navigator.hardwareConcurrency || 8) <= 4) return false;
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
  })();
  const lazyScene = (el, file) => {
    if (!el || !canGL) return;
    const io = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return;
      io.disconnect();
      const go = () => import(ASSETS + file + VER).then(m => m[el.dataset.mount || 'mount'](el)).catch(err => { console.warn('3D desactivado:', err); if (el.id === 'heroTower') window.urbHeroIntro?.(); });
      if (el.id === 'heroTower') go();
      else 'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 200);
    }, { rootMargin: '200px' });
    io.observe(el);
  };
  lazyScene($('#heroTower'), 'tower3d.js');
  if (window.urbHeroIntro) { if (canGL) setTimeout(window.urbHeroIntro, 3500); else setTimeout(window.urbHeroIntro, 300); }
  lazyScene($('#tower'), 'tower3d.js');
  lazyScene($('#parcels'), 'parcels.js');
})();
