(() => {
  'use strict';
  const { iso, parse, add, diff, occurs, empty, merge, same, refQuery, refLong, ics } = Core;
  const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const REPO = 'JGG-IA/agenda-jgg-datos', FILE = 'datos.json';
  const MES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
  const DS = 'domingo lunes martes miércoles jueves viernes sábado'.split(' ');
  const REP = { '': 'No se repite', daily: 'Todos los días', weekdays: 'De lunes a viernes', weekly: 'Cada semana', monthly: 'Cada mes', yearly: 'Cada año' };
  const COL = { G: 'Verde', W: 'Blanco', R: 'Rojo', V: 'Morado' };
  const CHECK = '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  const ARR = p => `<svg viewBox="0 0 24 24"><path d="${p ? 'm9 5 7 7-7 7' : 'm15 5-7 7 7 7'}"/></svg>`;
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  let db = load('jgg.data', empty()), token = localStorage.getItem('jgg.token') || '';
  let bad = false, view = 'hoy', day = iso(new Date()), q = '';
  const today = () => iso(new Date());
  const gospel = d => d === '2026-12-31' ? { c: 'W', n: 'Día VII de la Octava de Navidad', o: ['San Silvestre I'], g: ['Jn 1,1-18'] } : d.startsWith('2027-') ? EVANGELIOS_2027[d.slice(5).replace('-', '')] : null;
  const nice = d => { const x = parse(d); return `${DS[x.getDay()]} ${x.getDate()} de ${MES[x.getMonth()]}`; };
  const h12 = t => { if (!t) return ''; const [h, m] = t.split(':'); return `${h % 12 || 12}:${m}\u00a0${h < 12 ? 'a.\u00a0m.' : 'p.\u00a0m.'}`; };
  const of = (d, t) => Object.values(db.items).filter(i => i.t === t && occurs(i, d)).sort((a, b) => t === 'meet' ? (a.start || '').localeCompare(b.start || '') : (a.start || '99').localeCompare(b.start || '99') || (a.ord ?? 1e15) - (b.ord ?? 1e15) || a.title.localeCompare(b.title));
  const isDone = (i, d) => !!db.done[i.id + '|' + d]?.v;
  const stamp = prev => Math.max(Date.now(), (prev?.u || 0) + 1);
  const persist = () => localStorage.setItem('jgg.data', JSON.stringify(db));
  const save = () => { try { persist(); } catch { toast('No hay espacio para guardar en este dispositivo'); } render(); queue(); };
  const put = it => { it.u = stamp(db.items[it.id]); db.items[it.id] = it; save(); };
  let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.className = 'on'; clearTimeout(tt); tt = setTimeout(() => t.className = '', 2600); };

  /* ---------- Vistas ---------- */
  const JEWEL = ['#ffc65c', '#fff3c4', '#ff9d6e', '#ffb627', '#f7a8bd'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const mins = t => { const [h, m] = t.split(':'); return h * 60 + +m; };
  const isHol = d => parse(d).getDay() === 0 || !!gospel(d)?.f;
  const pct = d => { const T = of(d, 'task'); return T.length ? T.filter(i => isDone(i, d)).length / T.length * 100 : 0; };
  const jewel = n => JEWEL[n % JEWEL.length];
  function streak() { let n = 0, d = today(); if (pct(d) < 100) d = add(d, -1); while (n < 999 && pct(d) === 100) { n++; d = add(d, -1); } return n; }
  function soon(i, d) {
    if (d !== today() || !i.start || isDone(i, d)) return '';
    const x = new Date(), now = x.getHours() * 60 + x.getMinutes(), a = mins(i.start), b = i.end ? mins(i.end) : a;
    return now >= a && now < b ? 'Ahora' : a > now ? (a - now < 60 ? `En ${a - now} min` : `En ${Math.floor((a - now) / 60)} h${(a - now) % 60 ? ` ${(a - now) % 60} min` : ''}`) : '';
  }
  // Paisaje: la altura del sol es la parte de tareas realizadas.
  const scene = $('#scene');
  function sun(d) { const p = pct(d); scene.style.setProperty('--p', p / 100); scene.classList.toggle('full', p === 100); }
  function layout() {
    const h = $('.hero'); if (!h) return; const H = $('.top').offsetHeight + h.offsetHeight, lim = { hoy: 192, mes: 160, eva: 60 }[view] || 84;
    scene.style.height = H + 'px'; scene.style.setProperty('--up', Math.max(30, H - lim - 58 - 88) + 'px');
  }
  // Parallax: cada capa se mueve según su distancia. T es el destino y P la posición suavizada.
  const LAY = [['.sun', .03, .45], ['.birds', .05, .5], ['.cloud', .06, .62], ['.cloud.b', .04, .7], ['.haze', .06, .37], ['.far', .12, .27], ['.mid', .21, .15], ['.chapel', .21, .15], ['.near', .32, 0], ['.pines.l', .55, -.06], ['.pines.r', .55, -.06]].map(([c, x, y]) => [$('#scene ' + c), x, y]);
  const T = { x: 0, t: 0, v: 0 }, P = { x: 0, t: 0, v: 0, y: 0 }; let raf = 0, t0 = 0;
  function move() { if (!raf && !calm.matches) { t0 = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame() {
    const n = performance.now(), dt = Math.max(8, Math.min(100, n - t0)); t0 = n; raf = 0; const y = Math.max(0, Math.min(scrollY, 700)); let more = false;
    for (const [k, to, e] of [['x', T.x, 110], ['t', T.t, 170], ['v', T.v, 170], ['y', y, 45]]) { P[k] += (to - P[k]) * (1 - Math.exp(-dt / e)); if (Math.abs(to - P[k]) < .2) P[k] = to; else more = true; }
    const X = lim(P.x + P.t, 165); for (const [e, kx, ky] of LAY) e.style.translate = `${(X * kx).toFixed(2)}px ${(P.y * ky + P.v * kx).toFixed(2)}px`;
    if (more) raf = requestAnimationFrame(frame);
  }
  const lim = (n, m) => Math.max(-m, Math.min(m, n));
  addEventListener('scroll', move, { passive: true });
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { T.t = (.5 - e.clientX / innerWidth) * 110; T.v = (.5 - e.clientY / innerHeight) * 30; move(); } }, { passive: true });
  // Al inclinar el celular: el punto de reposo se adapta a cómo se sostiene.
  let g0, b0; addEventListener('deviceorientation', e => { if (e.gamma == null || Math.abs(e.beta) > 80) return; g0 ??= e.gamma; b0 ??= e.beta; g0 += (e.gamma - g0) * .01; b0 += (e.beta - b0) * .01; T.t = lim((e.gamma - g0) * 5, 110); T.v = lim((e.beta - b0) * 2, 40); move(); });
  const sceneDay = () => ['hoy', 'mes', 'eva'].includes(view) ? day : today();
  const rg = (d, n) => { const p = pct(d); return `<span class="rg ${p === 100 ? 'sol' : ''}" style="--p:${p}">${n}</span>`; };
  const BOOK = '<svg viewBox="0 0 24 24"><path d="M12 6.5C10 5 7 4.5 3.5 4.8v13.4c3.5-.3 6.5.2 8.5 1.7 2-1.5 5-2 8.5-1.7V4.8C17 4.5 14 5 12 6.5zM12 6.5v13.4"/></svg>';
  /* ---------- Lectio divina ---------- */
  const SAN = { Mt: 'san Mateo', Mc: 'san Marcos', Lc: 'san Lucas', Jn: 'san Juan' };
  const GP = /(Mt|Mc|Lc|Jn) (\d[\d,.\-–a-c]*)/;
  const LAB = { 'Día': 'Misa del día', Noche: 'Misa de la noche', Vigilia: 'Misa de la vigilia', Crismal: 'Misa crismal', Cena: 'Misa de la Cena del Señor', Tarde: 'Misa de la tarde', Ramos: 'Procesión de Ramos', 'Pasión': 'Pasión de nuestro Señor Jesucristo' };
  const vers = v => v.replace(/,/g, ', ').replace(/\./g, '. ').replace('–', ' – ');
  function fiesta(g) {
    if (!g.r) return g.n; const n = g.n;
    for (const [a, b] of [['El ', 'del '], ['La ', 'de la '], ['Los ', 'de los '], ['Las ', 'de las '], ['Domingo de ', 'de '], ['Santos ', 'de los santos '], ['Santas ', 'de las santas '], ['Nuestra ', 'de Nuestra '], ['Bienaventurada ', 'de la Bienaventurada ']]) if (n.startsWith(a)) return `${g.r} ${b}${n.slice(a.length)}`;
    return `${g.r} de ${n}${n === 'Santa María, Madre de Dios' ? ' – Octava de Navidad' : ''}`;
  }
  // Cada lectura del día: etiqueta (vigilia, noche, «o bien»), cita y párrafos.
  const lect = d => (gospel(d)?.g || []).map(l => { const m = GP.exec(l); if (!m) return null; const p = l.slice(0, m.index).trim().replace(/:$/, ''); return { lab: p === 'o' ? 'O bien' : LAB[p] || '', ref: `${SAN[m[1]]} ${vers(m[2])}`, pas: p === 'Pasión' || m[0] === 'Jn 18,1–19,42', txt: (LECTURAS_2027[m[0]] || '').split('\n') }; }).filter(x => x?.txt[0]);
  const lecTit = d => { const x = parse(d); return `LECTIO DIVINA del ${DS[x.getDay()].toUpperCase()} ${x.getDate()} DE ${MES[x.getMonth()].toUpperCase()} DE ${x.getFullYear()}`; };
  const lecHead = x => `${x.pas ? 'Pasión de nuestro Señor Jesucristo' : 'Lectura del santo Evangelio'} según ${x.ref}`;
  const plano = d => { const g = gospel(d); return [`📖 ${lecTit(d)}`, fiesta(g), ...lect(d).flatMap(x => [...(x.lab && !x.pas ? [x.lab] : []), lecHead(x), x.txt.join('\n\n').replace(/_/g, ''), 'Palabra del Señor.'])].join('\n\n'); };
  const cursiva = t => esc(t).split('_').map((x, i) => i % 2 ? `<i>${x}</i>` : x).join('');
  let fz = +localStorage.getItem('jgg.fz') || 0;
  const REFP = /^(?:(o|[^:]+:) )?(Mt|Mc|Lc|Jn) (.+)$/;
  function hero(d) {
    const g = gospel(d);
    const one = g && g.g.length === 1 && REFP.exec(g.g[0]);
    const ref = !g ? '<p class="ref dbl">Evangelios disponibles para todo 2027</p>' : one ? `<p class="ref" style="--fs:${Math.min(46, Math.floor(390 / one[3].length))}px"><span class="bk">${esc((one[1] ? one[1] + ' ' : '') + refLong(one[2] + ' 1').slice(0, -2))}</span> <span class="vs">${esc(one[3])}</span></p>` : g.g.map(l => `<p class="ref dbl">${esc(refLong(l))}</p>`).join('');
    return `<div class="gospel"><small>Evangelio del día</small>${ref}${g ? `<p class="cel">${esc(g.n)}${g.r ? ` · ${g.r}` : ''}</p>` : ''}</div>
      ${g ? `<div class="acts"><button data-eva="${d}">${BOOK}Leer el Evangelio</button></div>` : ''}`;
  }
  const sub = (i, d) => [i.start && i.t === 'task' ? h12(i.start) : '', i.rep === 'daily' && i.until ? `Día ${diff(i.date, d) + 1} de ${diff(i.date, i.until) + 1}` : '', i.place, i.notes].filter(Boolean).join(' · ');
  const ck = (i, d) => `<button class="ck" role="checkbox" aria-checked="${isDone(i, d)}" aria-label="${esc(i.title)}: realizada" data-ck="${esc(i.id)}" data-d="${d}"><i>${CHECK}</i></button>`;
  const tx = (i, d) => `<button class="tx" data-edit="${esc(i.id)}" data-d="${d}"><b>${esc(i.title)}</b>${sub(i, d) ? `<small>${esc(sub(i, d))}</small>` : ''}${i.t === 'meet' ? `<span class="tag" data-soon="${esc(i.id)}" data-d="${d}">${soon(i, d)}</span>` : ''}</button>`;
  const meetRow = (i, d, n = 0) => `<div class="row meet ${isDone(i, d) ? 'done' : ''}" style="--n:${n}"><div class="tm">${h12(i.start)}<small>${h12(i.end)}</small></div>${tx(i, d)}${ck(i, d)}</div>`;
  const taskRow = (i, d, n) => `<div class="row ${isDone(i, d) ? 'done' : ''}" style="--n:${n + 1}">${ck(i, d)}${tx(i, d)}</div>`;
  const SHARE = '<svg viewBox="0 0 24 24"><path d="M12 15V4M8 7.5 12 4l4 3.5M6 12v6.5A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5V12"/></svg>';
  const PLUS = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>';
  const taskNote = d => { const T = of(d, 'task'), n = T.filter(i => isDone(i, d)).length, s = d === today() ? streak() : 0; return !T.length ? '' : n === T.length ? (s > 1 ? `Racha de ${s} días` : 'Día completo') : `${n} de ${T.length}`; };
  function dayBody(d) {
    const T = of(d, 'task'), M = of(d, 'meet'), g = gospel(d);
    const add2 = `<button class="add" data-new="meet">${PLUS}Programar reunión</button>`;
    return `${token && !bad ? '' : '<div class="link"><h2>Conecta tu agenda</h2><p>Hazlo una vez para ver aquí tus tareas y reuniones guardadas.</p><button class="btn" data-go="aju">Conectar</button></div>'}${g?.o ? `<p class="info">${esc(g.o.join(' · '))}</p>` : ''}${g?.x ? `<p class="info">${esc(g.x)}</p>` : ''}
      <div class="cols ${M.length ? 'has' : ''}"><div class="c1"><div class="stick"><div class="sec"><h2>Tareas</h2><span id="tn">${taskNote(d)}</span></div>${T.length ? `<div class="path" style="--p:${pct(d)}"><i></i></div>` : ''}</div><div class="list">${T.map((i, n) => taskRow(i, d, n)).join('')}<button class="add" data-new="task">${PLUS}Agregar tarea</button></div></div>
      <div class="c2"><div class="sec"><h2>Reuniones</h2><span>${M.length || ''}</span></div><div class="list">${M.map((i, n) => meetRow(i, d, n)).join('')}${add2}</div></div></div>`;
  }
  const dayNav = () => `<div class="dn"><button class="ic" data-day="${add(day, -1)}" aria-label="Día anterior">${ARR(0)}</button><h1>${nice(day)}<small>${day === today() ? 'Hoy' : day === add(today(), 1) ? 'Mañana' : day === add(today(), -1) ? 'Ayer' : day.slice(0, 4)}</small></h1>${day !== today() ? `<button class="ic" data-day="${today()}" aria-label="Volver a hoy"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.6-5.9L4 8.5M4 4v4.5h4.5"/></svg></button>` : ''}<button class="ic" data-day="${add(day, 1)}" aria-label="Día siguiente">${ARR(1)}</button></div>`;
  const color = d => gospel(d)?.c || 'G';
  const V = {
    hoy() {
      const s = add(day, -parse(day).getDay()), f = gospel(day)?.f;
      return `<section class="hero"><div class="week">${[0, 1, 2, 3, 4, 5, 6].map(n => { const d = add(s, n); return `<button data-day="${d}" aria-label="${nice(d)}" ${d === day ? 'aria-current="date"' : ''} class="${d === day ? 'sel ' : ''}${d === today() ? 'now' : ''}">${DS[n].slice(0, 3)}${rg(d, parse(d).getDate())}</button>`; }).join('')}</div>
        ${dayNav()}${f ? `<span class="fest">Festivo: ${esc(f)}</span>` : ''}
        ${hero(day)}</section><section class="body">${dayBody(day)}</section>`;
    },
    eva() {
      const g = gospel(day), L = lect(day), x = parse(day);
      return `<section class="hero ev">${dayNav()}</section><section class="body"><article class="hoja" style="--fz:${fz}">${g ? `<header><h2>📖 ${lecTit(day)}</h2><p class="cel">${esc(fiesta(g))}</p>${g.f ? `<span class="fest">Festivo: ${esc(g.f)}</span>` : ''}</header>
        <div class="tools"><div class="az" role="group" aria-label="Tamaño del texto"><button data-fz="-1" aria-label="Letra más pequeña" ${fz <= -1 ? 'disabled' : ''}>A</button><button data-fz="1" aria-label="Letra más grande" ${fz >= 4 ? 'disabled' : ''}>A</button></div><button data-share>${SHARE}Compartir</button></div>
        ${L.map(l => `<section class="lec">${l.lab && !l.pas ? `<p class="lab">${l.lab}</p>` : ''}<h3>${lecHead(l)}</h3>${l.txt.map(p => `<p>${cursiva(p)}</p>`).join('')}<p class="fin">Palabra del Señor.</p></section>`).join('')}
        ${g.x ? `<p class="nota">${esc(g.x)}</p>` : ''}<footer>Traducción católica de Félix Torres Amat (edición de 1836) con la ortografía actualizada. En cursiva, las aclaraciones del traductor. En la Misa se proclama la versión del Leccionario.</footer>` : `<header><h2>${cap(nice(day))} de ${x.getFullYear()}</h2></header><p>El Evangelio está disponible para todos los días de 2027.</p><button class="btn" data-eva="2027-01-01">Ir al 1 de enero de 2027</button>`}</article></section>`;
    },
    mes() {
      const f = parse(day.slice(0, 8) + '01'), y = f.getFullYear(), m = f.getMonth(), n = new Date(y, m + 1, 0).getDate(), g = gospel(day), T = of(day, 'task'), M = of(day, 'meet');
      let c = DS.map(d => `<span>${d.slice(0, 3)}</span>`).join('') + '<i></i>'.repeat(f.getDay());
      for (let i = 1; i <= n; i++) {
        const d = iso(new Date(y, m, i, 12)), x = gospel(d), R = of(d, 'meet'), gran = parse(d).getDay() === 0 || /Sol|Fie/.test(x?.r) || /(Jueves|Viernes) Santo/.test(x?.f);
        c += `<button data-sel="${d}" data-c="${x?.c || ''}" style="--n:${i}" aria-label="${nice(d)}${x?.f ? ', festivo ' + esc(x.f) : ''}${R.length ? `, ${R.length} ${R.length > 1 ? 'reuniones' : 'reunión'}` : ''}" ${d === day ? 'aria-current="date"' : ''} class="cell ${gran ? 'gran ' : ''}${x?.f ? 'hol ' : ''}${d === day ? 'sel ' : ''}${d === today() ? 'now' : ''}">${rg(d, i)}<span class="md">${R.slice(0, 3).map(() => '<i></i>').join('')}</span><span class="det">${x ? `<b>${esc(x.g[0].replace(/^[^:]+: /, ''))}</b>${x.r || x.f ? `<em>${esc(x.f || x.n)}</em>` : ''}` : ''}${R.slice(0, 2).map(r => `<u>${h12(r.start).split(' ')[0]} ${esc(r.title)}</u>`).join('')}${R.length > 2 ? `<u>+${R.length - 2} más</u>` : ''}</span></button>`;
      }
      return `<section class="hero mon"><div class="mh"><button class="ic" data-mon="-1" aria-label="Mes anterior">${ARR(0)}</button><h1>${cap(MES[m])} <span>${y}</span></h1><button class="ic" data-mon="1" aria-label="Mes siguiente">${ARR(1)}</button></div><div class="ms">${MES.map((k, i) => `<button data-ym="${y}-${String(i + 1).padStart(2, '0')}" aria-label="${cap(k)}" ${i === m ? 'aria-current="true"' : ''}>${cap(k.slice(0, 3))}</button>`).join('')}</div></section>
        <section class="body cal"><div class="c1"><div class="grid">${c}</div><div class="lg">${[['W', 'Blanco'], ['G', 'Verde'], ['V', 'Morado'], ['R', 'Rojo']].map(l => `<span><i class="q" data-c="${l[0]}"></i>${l[1]}</span>`).join('')}<span><i class="h"></i>Festivo</span><span><i class="m"></i>Reunión</span></div></div>
        <div class="c2"><div class="peek" data-c="${g?.c || ''}"><span class="cap">${cap(nice(day))}</span>${g ? `<p class="big">${g.g.map(l => esc(refLong(l))).join('<br>')}</p>${esc(fiesta(g))}` : ''}${g?.f ? `<br><span class="fest">Festivo: ${esc(g.f)}</span>` : ''}${T.length ? `<div class="path" style="--p:${pct(day)}"><i></i></div><small>${T.filter(i => isDone(i, day)).length} de ${T.length} tareas</small>` : ''}<div class="two"><button data-day="${day}">Abrir día</button>${g ? `<button data-eva="${day}">${BOOK}Evangelio</button>` : ''}</div></div>
        <div class="sec"><h2>Reuniones</h2><span>${M.length || ''}</span></div><div class="list">${M.map((i, n) => meetRow(i, day, n)).join('')}<button class="add" data-new="meet">${PLUS}Programar reunión</button></div></div></section>`;
    },
    reu() {
      let nx = null; const x = new Date(), now = x.getHours() * 60 + x.getMinutes();
      for (let n = 0; n < 366 && !nx; n++) { const d = add(today(), n), i = of(d, 'meet').find(i => !isDone(i, d) && (n || mins(i.end || i.start) > now)); if (i) nx = [i, d, n]; }
      return `<section class="hero next">${nx ? `<small>Próxima reunión</small><h1 class="big">${esc(nx[0].title)}</h1><p>${nx[2] === 0 ? 'Hoy' : nx[2] === 1 ? 'Mañana' : cap(nice(nx[1]))}, de ${h12(nx[0].start)} a ${h12(nx[0].end)}${nx[0].place ? `<br>${esc(nx[0].place)}` : ''}</p><span class="cd" ${nx[2] ? '' : `data-soon="${esc(nx[0].id)}" data-d="${nx[1]}"`}>${nx[2] ? (nx[2] === 1 ? 'Falta 1 día' : `Faltan ${nx[2]} días`) : soon(nx[0], nx[1])}</span>` : '<h1 class="big">Sin reuniones pendientes</h1><p>Programa una y aparecerá aquí con su cuenta regresiva.</p>'}</section>
        <section class="body reu"><input id="q" type="search" placeholder="Buscar reunión, lugar o nota" aria-label="Buscar reuniones" value="${esc(q)}"><div id="ml"></div><button class="add" style="margin-top:18px" data-new="meet">${PLUS}Programar reunión</button></section>`;
    },
    aju() {
      const S = Object.values(db.items).filter(i => !i.del && i.rep && (!i.until || i.until >= today())).sort((a, b) => (a.ord ?? 1e15) - (b.ord ?? 1e15));
      return `<section class="hero next"><h1 class="big">Ajustes</h1></section><section class="body masa"><section class="card"><h2>Mi agenda en todos mis dispositivos</h2>${token && !bad ? `<p>Este dispositivo está conectado. Los cambios se guardan en tu repositorio privado de GitHub.</p><button class="btn" data-act="sync">Sincronizar ahora</button><button class="btn alt" data-act="off">Desconectar este dispositivo</button>` :
        `<p>${bad ? 'La clave guardada venció o no tiene permiso. Pega una nueva; tu agenda sigue en este dispositivo. ' : ''}Conecta este dispositivo una sola vez para ver tus tareas y reuniones desde cualquier lugar.</p><ol><li>Abre <a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens/new?name=Agenda+JGG&amp;description=Clave+de+AGENDA+JGG&amp;target_name=JGG-IA&amp;expires_in=365&amp;contents=write">crear mi clave en GitHub</a>. El nombre, la duración y el permiso ya vienen puestos.</li><li>En «Repository access» elige «Only select repositories» y marca <b>agenda-jgg-datos</b>.</li><li>Toca «Generate token», copia la clave y pégala aquí.</li></ol><form id="tk"><label>Clave de GitHub<input name="t" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="github_pat_…"></label><button class="btn">Conectar</button></form><p style="margin:12px 0 0">La clave queda solo en este dispositivo. No la uses en equipos compartidos.</p>`}</section>
      <section class="card" style="--n:1"><h2>Lo que se repite</h2>${S.map(i => `<button class="rp" data-edit="${esc(i.id)}" data-d=""><b>${esc(i.title)}</b><small>${REP[i.rep]}${i.start ? ' · ' + h12(i.start) : ''}${i.until ? ' · hasta el ' + nice(i.until).replace(/^\S+ /, '') : ''}</small></button>`).join('') || '<p style="margin:0">Aún no hay tareas ni reuniones repetidas.</p>'}</section>
      <section class="card" style="--n:2"><h2>Copia de seguridad</h2><p>Guarda un archivo con toda tu agenda o recupera uno anterior.</p><button class="btn alt" data-act="exp">Descargar copia</button><button class="btn alt" data-act="imp">Recuperar copia</button><input id="fi" type="file" accept="application/json,.json" hidden></section>
      <section class="card" style="--n:3"><h2>Sobre los evangelios</h2><p>Citas de 2027 comparadas con el Ordo Colombiano de la Conferencia Episcopal hasta el 27 de noviembre. Desde el 28 de noviembre siguen el leccionario común. Cuando hay dos citas unidas por «o», ambas son válidas.</p><p>El texto es de la Sagrada Biblia traducida por Félix Torres Amat, edición católica de 1836 de uso libre, tomada de Wikisource y con la ortografía actualizada.</p><a href="Calendario-Evangelios-2027-Colombia.pdf" target="_blank">Calendario 2027 en PDF para imprimir</a></section></section>`;
    }
  };
  function meetList() {
    const box = $('#ml'); if (!box) return; const now = today(), s = q.trim().toLowerCase(); let o = '';
    for (let n = 0, c = 0, k = 0; n < 366 && c < 80; n++) { const d = add(now, n), M = of(d, 'meet').filter(i => !s || [i.title, i.place, i.notes].join(' ').toLowerCase().includes(s)); if (M.length) { c += M.length; const x = parse(d); o += `<div class="dg" style="--n:${Math.min(k++, 10)}"><div aria-label="${nice(d)}">${n === 0 ? 'Hoy' : DS[x.getDay()].slice(0, 3)}<span class="big">${x.getDate()}</span>${MES[x.getMonth()].slice(0, 3)}</div><div class="list">${M.map(i => meetRow(i, d)).join('')}</div></div>`; } }
    box.innerHTML = o || (s ? '<p class="empty">Ninguna reunión coincide con la búsqueda.</p>' : '');
  }
  function render() {
    document.body.dataset.c = color(sceneDay());
    document.querySelector('meta[name=theme-color]').content = { G: '#b5e0d3', W: '#f5c4b3', R: '#f9c096', V: '#cdc1f1' }[document.body.dataset.c];
    document.body.dataset.v = view; app.innerHTML = V[view](); const ac = $('.ms [aria-current]'); if (ac) ac.parentNode.scrollLeft = ac.offsetLeft - ac.parentNode.clientWidth / 2 + ac.offsetWidth / 2; if (view === 'reu') meetList(); layout(); sun(sceneDay());
    document.querySelectorAll('[data-v]:not(body)').forEach(b => b.dataset.v === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  }
  let et; function go(v, d, dir) {
    const from = day; dir ??= v === view && d ? Math.sign(diff(from, d)) : 0; view = v; if (d) day = d; render(); scrollTo(0, 0);
    app.classList.add('enter'); clearTimeout(et); et = setTimeout(() => app.classList.remove('enter'), 1100);
    if (dir) P.x = dir * 150; P.y = 0; move();
    if (!calm.matches) app.animate([{ transform: dir ? `translateX(${dir * 70}px)` : 'translateY(10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.9,.25,1)' });
  }
  // Marcar sin redibujar la pantalla, para que se vea el movimiento.
  function tick(id, d, btn) {
    const k = id + '|' + d, v = !db.done[k]?.v; db.done[k] = { v, u: stamp(db.done[k]) };
    try { persist(); } catch { toast('No hay espacio para guardar en este dispositivo'); } queue();
    btn.setAttribute('aria-checked', v); btn.closest('.row').classList.toggle('done', v); btn.classList.toggle('hit', v);
    if (v) { navigator.userActivation?.hasBeenActive && navigator.vibrate?.(14); burst(btn, 7, '#ffc65c'); }
    document.querySelectorAll(`[data-soon="${CSS.escape(id)}"][data-d="${d}"]`).forEach(e => e.textContent = soon(db.items[id], d));
    if (db.items[id].t !== 'task' || view !== 'hoy') return;
    const p = pct(d), rise = () => { if (day !== d || view !== 'hoy') return; const p = pct(d); sun(d); $('.path')?.style.setProperty('--p', p); };
    $('#tn').textContent = taskNote(d); const r = $('.week .sel .rg'); r.style.setProperty('--p', p); r.classList.toggle('sol', p === 100);
    if (!v || calm.matches) return rise();
    fly(btn, () => { rise(); if (p === 100) { const s = $('.sun'); setTimeout(() => burst(visible(s) ? s : $('.path i'), 34), 500); toast('¡Día completo!'); } });
  }
  const visible = e => e.getBoundingClientRect().bottom > 30;
  // Una luz va de la tarea al sol.
  function fly(btn, end) {
    const a = btn.getBoundingClientRect(), s = $('.sun'), b = (visible(s) ? s : $('.path i')).getBoundingClientRect(), e = document.createElement('i'); e.className = 'fly'; document.body.append(e);
    const x = a.left + a.width / 2, y = a.top + a.height / 2, X = b.left + b.width / 2, Y = b.top + b.height / 2;
    e.animate([{ transform: `translate(${x}px,${y}px) scale(.4)` }, { transform: `translate(${(x + X) / 2 + 40}px,${(y + Y) / 2}px) scale(1.2)`, offset: .5 }, { transform: `translate(${X}px,${Y}px) scale(.7)` }], { duration: 480, easing: 'ease-in-out', fill: 'both' }); e.style.cssText = 'left:0;top:0'; setTimeout(() => { e.remove(); end(); }, 480);
  }
  function burst(el, n, c) {
    if (calm.matches || !el.animate) return; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, fx = document.createElement('div'); fx.className = 'fx'; document.body.append(fx); setTimeout(() => fx.remove(), 1700);
    for (let i = 0; i < n; i++) { const b = document.createElement('i'); b.className = 'bit'; b.style.cssText = `left:${x - 6}px;top:${y - 9}px;background:${c || jewel(i)}`; fx.append(b); const a = Math.PI * 2 * i / n + Math.random() * .5, k = (n > 10 ? 130 : 34) * (.6 + Math.random() * .8);
      b.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: `translate(${Math.cos(a) * k}px,${Math.sin(a) * k}px) rotate(${a}rad) scale(${n > 10 ? 1 : .55})`, opacity: 1, offset: .55 }, { transform: `translate(${Math.cos(a) * k * 1.2}px,${Math.sin(a) * k + (n > 10 ? 190 : 12)}px) rotate(${a * 3}rad) scale(.3)`, opacity: 0 }], { duration: n > 10 ? 1500 : 560, easing: 'cubic-bezier(.15,.7,.4,1)' }).onfinish = () => b.remove(); }
  }

  /* ---------- Formulario ---------- */
  function edit(id, t, d) {
    const old = id && db.items[id], i = old ? { ...old } : { t, date: day, title: '', rep: '', start: t === 'meet' ? '09:00' : '', end: t === 'meet' ? '10:00' : '' };
    const draw = () => {
      const M = i.t === 'meet';
      dlg.innerHTML = `<form><div class="sh"><h2>${old ? 'Editar' : M ? 'Programar reunión' : 'Nueva tarea'}</h2><button type="button" class="ic" data-x aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      ${old ? '' : `<div class="seg"><button type="button" data-t="task" aria-pressed="${!M}">Tarea</button><button type="button" data-t="meet" aria-pressed="${M}">Reunión</button></div>`}
      <label>${M ? 'Motivo de la reunión' : 'Tarea'}<input name="title" required maxlength="140" autocomplete="off" value="${esc(i.title)}"></label>
      <label>${i.rep ? 'Empieza el' : 'Fecha'}<input name="date" type="date" required value="${i.date}"></label><div class="chips">${[['Hoy', today()], ['Mañana', add(today(), 1)], ['Próximo lunes', add(today(), (8 - parse(today()).getDay()) % 7 || 7)]].map(c => `<button type="button" data-dt="${c[1]}" aria-pressed="${i.date === c[1]}">${c[0]}</button>`).join('')}</div>
      ${M ? `<div class="pair"><label>Hora de inicio<input name="start" type="time" required value="${i.start}"></label><label>Hora de fin<input name="end" type="time" required value="${i.end}"></label></div><div class="chips" style="margin-top:9px">${[['30 min', 30], ['1 hora', 60], ['2 horas', 120]].map(c => `<button type="button" data-du="${c[1]}" aria-pressed="${!!i.start && !!i.end && mins(i.end) - mins(i.start) === c[1]}">${c[0]}</button>`).join('')}</div><label>Lugar o enlace<input name="place" maxlength="300" autocomplete="off" value="${esc(i.place)}"></label>` : `<label>Hora (opcional)<input name="start" type="time" value="${i.start || ''}"></label>`}
      <div class="pair"><label>Repetir<select name="rep">${Object.entries(REP).map(([k, v]) => `<option value="${k}" ${k === (i.rep || '') ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label ${i.rep ? '' : 'hidden'} id="ul">Hasta (opcional)<input name="until" type="date" value="${i.until || ''}"></label></div>
      <label>Notas<textarea name="notes" maxlength="2000">${esc(i.notes)}</textarea></label><p class="warn" id="w" role="alert"></p>
      <button class="btn">Guardar</button>${old && M ? '<button type="button" class="btn alt" data-ics>Añadir al calendario del celular</button>' : ''}
      ${old && old.rep && d ? '<button type="button" class="btn del" data-skip>Quitar solo este día</button>' : ''}${old ? `<button type="button" class="btn del" data-del>${old.rep ? 'Eliminar todas las repeticiones' : 'Eliminar'}</button>` : ''}</form>`;
      const f = dlg.querySelector('form'), read = () => { for (const [k, v] of new FormData(f)) i[k] = v.trim(); if (!i.rep) i.until = ''; };
      const check = () => { read(); f.querySelectorAll('[data-dt]').forEach(b => b.setAttribute('aria-pressed', b.dataset.dt === i.date)); f.querySelectorAll('[data-du]').forEach(b => b.setAttribute('aria-pressed', !!i.start && !!i.end && mins(i.end) - mins(i.start) === +b.dataset.du)); $('#ul').hidden = !i.rep; const w = $('#w'); w.textContent = ''; if (M && i.date && i.start && i.end) { const c = of(i.date, 'meet').find(o => o.id !== id && o.start < i.end && i.start < o.end); if (c) w.textContent = `Se cruza con «${c.title}» (${h12(c.start)} a ${h12(c.end)}).`; } };
      f.oninput = check;
      f.onsubmit = e => {
        e.preventDefault(); read(); const w = $('#w');
        if (!i.title) return w.textContent = 'Escribe un nombre.', f.title.focus();
        if (M && i.end <= i.start) return w.textContent = 'La hora de fin debe ser posterior a la de inicio.';
        if (i.until && i.until < i.date) return w.textContent = 'La fecha final debe ser posterior al inicio.';
        for (const k of ['until', 'place', 'notes', 'start', 'end', 'rep']) if (!i[k]) delete i[k];
        if (!old) { i.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); i.ord = Date.now(); if (view !== 'reu') day = i.date; }
        dlg.close(); put(i); toast(old ? 'Cambios guardados' : M ? 'Reunión programada' : 'Tarea agregada');
      };
      f.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if ('x' in b.dataset) dlg.close();
        if (b.dataset.dt) { f.date.value = b.dataset.dt; check(); }
        if (b.dataset.du) { const e = Math.min(1439, mins(f.start.value || '09:00') + +b.dataset.du); f.end.value = String(Math.floor(e / 60)).padStart(2, '0') + ':' + String(e % 60).padStart(2, '0'); check(); }
        if (b.dataset.t && b.dataset.t !== i.t) { read(); i.t = b.dataset.t; if (i.t === 'meet') { i.start ||= '09:00'; i.end ||= '10:00'; } else { i.start = i.end = ''; delete i.place; } draw(); }
        if ('ics' in b.dataset) file(ics(old), 'reunion.ics', 'text/calendar');
        if ('skip' in b.dataset) { dlg.close(); put({ ...old, skip: { ...old.skip, [d]: 1 } }); toast('Quitada solo de este día'); }
        if ('del' in b.dataset) { if (b.dataset.sure) { dlg.close(); put({ id: old.id, t: old.t, title: old.title, date: old.date, del: true }); toast('Eliminada'); } else { b.dataset.sure = 1; b.textContent = 'Toca otra vez para eliminar'; } }
      };
    };
    draw(); dlg.showModal(); if (!old) dlg.querySelector('[name=title]').focus();
  }
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  const file = (txt, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); };

  /* ---------- Sincronización con el repositorio privado ---------- */
  const status = (c, t) => { const s = $('#sync'); s.className = 'sync ' + c; s.textContent = t; };
  let timer, busy = false, again = false;
  const queue = () => { if (!token) return; status('busy', 'Guardando'); clearTimeout(timer); timer = setTimeout(sync, 2000); };
  const gh = (o = {}) => fetch(`https://api.github.com/repos/${REPO}/contents/${FILE}`, { cache: 'no-store', ...o, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token } });
  const b64 = s => { let r = ''; for (const c of new TextEncoder().encode(s)) r += String.fromCharCode(c); return btoa(r); };
  const un64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
  async function sync() {
    if (!token) return status('', 'Conectar');
    if (busy) { again = true; return; }
    busy = true; clearTimeout(timer); status('busy', 'Sincronizando');
    try {
      for (let n = 0; ; n++) {
        const r = await gh(); if (r.status === 401 || r.status === 403) throw Error('auth'); if (!r.ok && r.status !== 404) throw Error(r.status);
        const j = r.ok ? await r.json() : null, remote = j ? JSON.parse(un64(j.content)) : empty();
        const before = JSON.stringify(db); db = merge(db, remote); persist();
        if (JSON.stringify(db) !== before && !dlg.open && document.activeElement?.tagName !== 'INPUT') render();
        if (j && same(db, remote)) break;
        const w = await gh({ method: 'PUT', body: JSON.stringify({ message: 'Actualizar agenda', content: b64(JSON.stringify(db, null, 1)), ...(j && { sha: j.sha }) }) });
        if (w.ok) break; if (w.status === 401 || w.status === 403 || w.status === 404) throw Error('auth');
        if ((w.status !== 409 && w.status !== 422) || n > 3) throw Error(w.status);
      }
      bad = false; status('ok', 'Al día'); return true;
    } catch (e) { if (e.message === 'auth') bad = true; status('err', e.message === 'auth' ? 'Revisar clave' : navigator.onLine ? 'Sin guardar en la nube' : 'Sin internet'); return e.message === 'auth' ? 'auth' : false; }
    finally { busy = false; if (again) { again = false; queue(); } }
  }

  async function compartir() {
    const text = plano(day);
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast('Evangelio copiado'); } catch { toast('No se pudo copiar en este navegador'); }
  }

  /* ---------- Eventos ---------- */
  app.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
    if (s.day) go(view === 'eva' && b.closest('.dn') ? 'eva' : 'hoy', s.day); else if (s.eva) go('eva', s.eva);
    else if (s.sel) { day = s.sel; render(); app.querySelector('.cell.sel')?.focus({ preventScroll: true }); }
    else if (s.ym) { const k = s.ym === today().slice(0, 7) ? today() : s.ym + '-01'; go('mes', k); }
    else if (s.fz) { fz = lim(fz + +s.fz, 4); if (fz < -1) fz = -1; localStorage.setItem('jgg.fz', fz); $('.hoja').style.setProperty('--fz', fz); app.querySelector('[data-fz="-1"]').disabled = fz <= -1; app.querySelector('[data-fz="1"]').disabled = fz >= 4; }
    else if ('share' in s) compartir();
    else if (s.mon) { const f = parse(day.slice(0, 8) + '01'); f.setMonth(f.getMonth() + +s.mon); day = iso(f).slice(0, 7) === today().slice(0, 7) ? today() : iso(f); go('mes', day, +s.mon); }
    else if (s.ck) tick(s.ck, s.d, b);
    else if (s.edit) edit(s.edit, null, s.d); else if (s.new) edit(null, s.new); else if (s.go) go(s.go);
    else if (s.act === 'sync') sync(); else if (s.act === 'exp') file(JSON.stringify(db, null, 1), `agenda-jgg-${today()}.json`, 'application/json');
    else if (s.act === 'imp') $('#fi').click();
    else if (s.act === 'off') { if (s.sure) { token = ''; localStorage.removeItem('jgg.token'); db = empty(); localStorage.removeItem('jgg.data'); status('', 'Conectar'); render(); toast('Dispositivo desconectado'); } else { s.sure = 1; b.textContent = 'Toca otra vez: se borra la agenda de este dispositivo'; } }
  });
  app.addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value; meetList(); } });
  app.addEventListener('change', async e => {
    if (e.target.id !== 'fi' || !e.target.files[0]) return;
    try { const j = JSON.parse(await e.target.files[0].text()); if (!j.items || !j.done) throw 0; db = merge(db, j); save(); toast('Copia recuperada'); } catch { toast('Ese archivo no es una copia de la agenda'); }
  });
  app.addEventListener('submit', async e => {
    e.preventDefault(); const b = e.target.querySelector('button'); token = e.target.t.value.trim(); if (!token) return; b.disabled = true; b.textContent = 'Conectando…';
    const r = await sync(); if (r === true) { localStorage.setItem('jgg.token', token); go('hoy'); toast('Agenda conectada'); }
    else { token = ''; b.disabled = false; b.textContent = 'Conectar'; status('', 'Conectar'); toast(r === 'auth' ? 'GitHub no aceptó la clave. Revisa el repositorio y el permiso Contents.' : 'No se pudo conectar. Revisa tu internet e intenta de nuevo.'); }
  });
  document.querySelector('.tabs').onclick = e => { const b = e.target.closest('[data-v]'); if (b) go(b.dataset.v, ['hoy', 'eva'].includes(b.dataset.v) && view === b.dataset.v ? today() : null); };
  $('#gear').onclick = () => go('aju');
  // Flechas del teclado en el computador
  addEventListener('keydown', e => { if (dlg.open || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input,select,textarea') || !/^Arrow(Left|Right)$/.test(e.key)) return; const n = e.key === 'ArrowLeft' ? -1 : 1; if (view === 'hoy' || view === 'eva') go(view, add(day, n)); else if (view === 'mes') app.querySelector(`[data-mon="${n}"]`).click(); });
  $('#fab').onclick = () => edit(null, view === 'reu' ? 'meet' : 'task');
  $('#sync').onclick = () => token && !bad ? sync() : go('aju');
  // Deslizar: la pantalla sigue el dedo y cambia de día o de mes.
  let x0, y0, drag = 0; app.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; drag = e.touches.length > 1 || e.target.matches('input') || !['hoy', 'mes', 'eva'].includes(view) || e.target.closest('.ms') ? -1 : 0; }, { passive: true });
  app.addEventListener('touchmove', e => { if (drag < 0) return; const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0; if (!drag) { if (Math.abs(dy) > 12) return drag = -1; if (Math.abs(dx) < 14) return; drag = 1; } if (!calm.matches) { app.style.transform = `translateX(${dx * .55}px)`; app.style.opacity = 1 - Math.min(.5, Math.abs(dx) / 500); T.x = Math.max(-150, Math.min(150, dx)); move(); } }, { passive: true });
  const drop = e => { const dx = (e.changedTouches[0]?.clientX ?? x0) - x0, tr = app.style.transform; app.style.transform = app.style.opacity = ''; T.x = 0; move(); if (drag !== 1) return; drag = 0;
    if (e.type === 'touchend' && Math.abs(dx) > 64) { const n = dx < 0 ? 1 : -1; if (view !== 'mes') go(view, add(day, n)); else app.querySelector(`[data-mon="${n}"]`).click(); } else if (tr) app.animate([{ transform: tr }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,1.5,.5,1)' }); };
  app.addEventListener('touchend', drop, { passive: true }); app.addEventListener('touchcancel', drop, { passive: true });
  addEventListener('resize', layout); document.fonts?.ready.then(layout);
  setInterval(() => document.querySelectorAll('[data-soon]').forEach(e => { const i = db.items[e.dataset.soon]; if (i) e.textContent = soon(i, e.dataset.d); }), 20000);
  let last = today(); document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (today() !== last) { if (day === last) day = today(); last = today(); if (!dlg.open) render(); } sync(); });
  addEventListener('online', sync); setInterval(() => { if (!document.hidden && token && !dlg.open) sync(); }, 90000);
  go('hoy'); sync(); if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
