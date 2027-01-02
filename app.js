(() => {
  'use strict';
  const { iso, parse, add, diff, span, startOf, occurs, avisos, empty, merge, prune, same, refQuery, refLong, ics } = Core;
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
  const of = (d, t) => Object.values(db.items).filter(i => i.t === t && occurs(i, d)).sort((a, b) => t === 'meet' ? tramo(a, d).a - tramo(b, d).a || a.title.localeCompare(b.title) : (a.start || '99').localeCompare(b.start || '99') || (a.ord ?? 1e15) - (b.ord ?? 1e15) || a.title.localeCompare(b.title));
  // La parte de un evento que cae en el día d, en minutos. Sin hora de inicio dura todo el día.
  const tramo = (i, d) => { const s = startOf(i, d) || d, n = span(i), k = diff(s, d), p = !k, u = k === n; return { s, n: n + 1, k: k + 1, p, u, a: i.start && p ? mins(i.start) : -1, b: i.end && u ? mins(i.end) : i.start && !n ? mins(i.start) : 1440 }; };
  const rango = (a, b) => { const x = parse(a), y = parse(b); return `${x.getDate()}${x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear() ? '' : ' de ' + MES[x.getMonth()]} al ${y.getDate()} de ${MES[y.getMonth()]}`; };
  // Un evento de varios días se marca una sola vez.
  const key = (i, d) => i.id + '|' + (span(i) && startOf(i, d) || d);
  const isDone = (i, d) => !!db.done[key(i, d)]?.v;
  const stamp = prev => Math.max(Date.now(), (prev?.u || 0) + 1);
  const persist = () => localStorage.setItem('jgg.data', JSON.stringify(db));
  const save = () => { try { persist(); } catch { toast('No hay espacio para guardar en este dispositivo'); } render(); queue(); };
  const put = it => { it.u = stamp(db.items[it.id]); db.items[it.id] = it; save(); };
  let tt; const toast = (m, undo) => { const t = $('#toast'); t.textContent = m; if (undo) { const b = document.createElement('button'); b.textContent = 'Deshacer'; b.onclick = () => { t.className = ''; undo(); }; t.append(b); } t.className = 'on'; clearTimeout(tt); tt = setTimeout(() => t.className = '', undo ? 6000 : 2600); };

  /* ---------- Vistas ---------- */
  const JEWEL = ['#ffc65c', '#fff3c4', '#ff9d6e', '#ffb627', '#f7a8bd'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const mins = t => { const [h, m] = t.split(':'); return h * 60 + +m; };
  const isHol = d => parse(d).getDay() === 0 || !!gospel(d)?.f;
  const pct = d => { const T = of(d, 'task'); return T.length ? T.reduce((n, i) => { const a = avance(i, d); return n + (a.t ? a.n / a.t : isDone(i, d) ? 1 : 0); }, 0) / T.length * 100 : 0; };
  const ent = p => p >= 100 ? 100 : Math.min(99, Math.round(p));
  // Ítems: cada uno guarda su marca aparte, así dos dispositivos no se pisan, y todos pesan igual.
  // En las diarias la marca es de cada día; si la tarea está realizada, todos sus ítems cuentan como hechos.
  const sk = (i, x, d) => i.id + (i.t === 'task' ? '|' + d : '') + '|' + x.i;
  const subOn = (i, x, d) => i.t === 'task' && isDone(i, d) || !!db.done[sk(i, x, d)]?.v;
  const avance = (i, d) => { const t = i.sub?.length || 0, n = t ? i.sub.filter(x => subOn(i, x, d)).length : 0; return { t, n, p: t ? Math.round(n / t * 100) : 0 }; };
  const avTxt = a => `<b>${a.p} %</b> · ${a.n} de ${a.t} ítem${a.t > 1 ? 's' : ''}`;
  const shut = new Set(load('jgg.shut', []));
  const avBox = (i, d) => { const a = avance(i, d), c = shut.has(i.id); return !a.t ? '' : `<button class="av" data-fold="${esc(i.id)}" aria-expanded="${!c}"><span class="bar" style="--p:${a.p}"><i></i></span><span class="avt">${avTxt(a)}</span>${ARR(1)}</button><div class="its" ${c ? 'hidden' : ''}>${i.sub.map(x => `<button class="it" role="checkbox" aria-checked="${subOn(i, x, d)}" data-sk="${esc(x.i)}" data-id="${esc(i.id)}" data-d="${d || ''}"><i>${CHECK}</i><span>${esc(x.n)}</span></button>`).join('')}</div>`; };
  const jewel = n => JEWEL[n % JEWEL.length];
  function streak() { let n = 0, d = today(); if (pct(d) < 100) d = add(d, -1); while (n < 999 && pct(d) === 100) { n++; d = add(d, -1); } return n; }
  function soon(i, d) {
    if (d !== today() || isDone(i, d)) return '';
    const t = tramo(i, d), x = new Date(), now = x.getHours() * 60 + x.getMinutes(), w = t.a - now;
    if (!i.start && t.n === 1) return '';
    return w <= 0 ? (now < t.b ? 'Ahora' : '') : w < 60 ? `En ${w} min` : `En ${Math.floor(w / 60)} h${w % 60 ? ` ${w % 60} min` : ''}`;
  }
  // Paisaje: la altura del sol es la parte de tareas realizadas.
  const scene = $('#scene');
  function sun(d) { const p = pct(d); scene.style.setProperty('--p', p / 100); scene.classList.toggle('full', p === 100); yo(d, p); }
  // El personaje acompaña cada pantalla; en Día cambia con el avance de las tareas.
  const me = $('#me');
  function yo(d, p) {
    const libre = isHol(d) || parse(d).getDay() === 6; // entre semana, el día avanza como una producción
    const n = view === 'hoy' ? p <= 0 ? 'cafe' : libre ? (p < 50 ? 'plantas' : p < 100 ? 'bici' : 'fiesta') : p < 25 ? 'guion' : p < 50 ? 'accion' : p < 75 ? 'camara' : p < 100 ? 'edicion' : 'wrap' : view === 'eva' ? 'leer' : view === 'mes' ? 'caminata' : view === 'aju' ? 'laptop' : view === 'not' ? 'cafe' : $('.hero .cd') ? 'carro' : 'dormido';
    if (me.dataset.n === n) return; me.dataset.n = n; me.src = `yo/${n}.webp`;
    if (!calm.matches) me.animate([{ scale: .5, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  }
  // Sticker de cada tarea o evento según las palabras de su nombre.
  const STK = [['rosario', /rosario|camandula|coronilla/], ['virgen', /virgen|(santa|ave) maria|inmaculada|angelus/], ['sanjose', /san jose(?! del)/], ['biblia', /biblia|lectio|salmo/], ['live', /en vivo|\blive\b|transmi(tir|sion)/], ['video', /videocamara|camara de video/], ['macbook', /macbook|\bmac\b/], ['pc', /\bpc\b|computador/],
    ['guion', /guion|storyboard|escaleta|libreto/], ['color', /coloriz|etalonaj|correccion de color|\bcolor\b/], ['render', /render|exportar/], ['cambios', /cambios|correcciones|ajustes/], ['edicion', /edicion|editar|montaje|postproduc|premiere|davinci|subtitul/], ['sonido', /sonido|audio|microfono|locucion|voz en off|podcast/],
    ['equipo', /(revisar|alistar|preparar|empacar|cargar|recoger|devolver|limpiar) (el |los |la |las )?(equipo|lente|camara|bateria)|revision de equipo|lentes?\b|baterias?\b/], ['camara', /camara|filmar|filmacion|fotos?\b|fotograf/], ['accion', /rodaje|rodar|dirigir|casting|\bproduccion|\baccion\b/], ['wrap', /entrega|\bwrap\b|estreno|publicar|lanzamiento/],
    ['guitarra', /cancion|cant[ao]|guitarra|musica|ensay|coro\b|alabanza/], ['leer', /evangelio|lectio|leer|lectura|libro|biblia|estudi|rosario|\bor[ao]|novena|tr[ae]i?ntena|misa\b|devoci/], ['fiesta', /cumple|fiesta|celebra|anivers|grado\b|boda|matrimonio|bautizo/], ['grabar', /grab|video|reel|youtube|tiktok|instagram|contenido|en vivo|podcast/], ['bici', /bici|ciclis|ejercicio|gimnasio|\bgym|entren|deporte/], ['caminata', /camina|sender|retiro|paseo|montana|excursi|correr|trotar|peregrin/], ['mercado', /mercado|compra|supermerc|tienda/], ['sopa', /cocin|almuerzo|\bcena|desayun|receta|comida/], ['ropa', /ropa|lavar|lavander|planchar|\baseo|limpi|organizar|ordenar/], ['plantas', /planta|regar|jardin|matas\b|huerta/], ['carro', /viaj|carro|conduc|manejar|recoger|aeropuerto|taller|llevar a/], ['dormido', /dormir|descans|siesta|acostar/], ['cafe', /cafe\b|pensar|decidir|reflexi|planear/], ['laptop', /trabaj|correo|email|reunion|informe|factur|pag[ao]r?\b|cotiz|computador|web\b|pagina|diseno|cliente|llama|renovar|tramite|zoom|meet\b|curso|clase/]];
  // Nombres para el selector; `ic` guarda el elegido y, si no hay, decide el nombre de la tarea.
  const STN = { no: 'Sin sticker', rosario: 'Rosario', virgen: 'Virgen María', sanjose: 'San José', biblia: 'Biblia', live: 'En vivo', video: 'Videocámara', macbook: 'MacBook', pc: 'PC', guion: 'Guion', equipo: 'Equipo', accion: '¡Acción!', camara: 'Cámara', sonido: 'Sonido', edicion: 'Edición', color: 'Color', render: 'Render', cambios: 'Cambios', wrap: 'Wrap', grabar: 'Grabar', laptop: 'Portátil', leer: 'Leer', guitarra: 'Guitarra', cafe: 'Café', bici: 'Bicicleta', caminata: 'Caminata', carro: 'Carro', mercado: 'Mercado', sopa: 'Cocina', ropa: 'Ropa', plantas: 'Plantas', fiesta: 'Fiesta', dormido: 'Descanso' };
  const auto = s => { const t = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return STK.find(x => x[1].test(t))?.[0] || ''; };
  const elegido = i => Object.hasOwn(STN, i.ic || '') ? i.ic : '';
  const stk = i => { const n = elegido(i) || auto(i.title); return n && n !== 'no' ? `<img class="stk" src="yo/${n}.webp" alt="" loading="lazy">` : ''; };
  // Icono del título: se guarda como un elemento más para que pase a los otros dispositivos.
  const marca = () => { const n = db.items.marca?.ic; return n !== 'no' && Object.hasOwn(STN, n || '') ? n : 'cara'; };
  const pintaMarca = () => { const m = $('#logo img'), n = marca(); if (m.getAttribute('src') !== `yo/${n}.webp`) m.src = `yo/${n}.webp`; m.className = n === 'cara' ? '' : 'st'; };
  function elegirMarca() {
    const { no, ...L } = STN, a = marca();
    dlg.innerHTML = `<form method="dialog"><div class="sh"><h2>Icono del título</h2><button class="ic" aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="sg alto" role="radiogroup" aria-label="Icono del título">${[['cara', 'Mi cara'], ...Object.entries(L)].map(([k, v]) => `<label><input type="radio" name="ic" value="${k}" ${k === a ? 'checked' : ''}><img src="yo/${k}.webp" alt="" loading="lazy"><span>${v}</span></label>`).join('')}</div><button class="btn">Listo</button></form>`;
    dlg.querySelector('form').onchange = e => put({ id: 'marca', t: 'conf', ic: e.target.value });
    dlg.showModal(); dlg.querySelector(':checked').focus();
  }
  function layout() {
    const h = $('.hero'); if (!h) return; const H = $('.top').offsetHeight + h.offsetHeight, lim = { hoy: 192, mes: 160, eva: 60 }[view] || 84;
    scene.style.height = H + 'px'; scene.style.setProperty('--up', Math.max(30, H - lim - 58 - 88) + 'px');
  }
  // Parallax: cada capa se mueve según su distancia. T es el destino y P la posición suavizada.
  const LAY = [['.sun', .03, .45], ['.birds', .05, .5], ['.cloud', .06, .62], ['.cloud.b', .04, .7], ['.haze', .06, .37], ['.far', .12, .27], ['.mid', .21, .15], ['.chapel', .21, .15], ['.near', .32, 0], ['.pines.l', .55, -.06], ['.pines.r', .55, -.06], ['#me', .4, -.03]].map(([c, x, y]) => [$('#scene ' + c), x, y]);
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
  const dur = (i, d, L) => { const t = tramo(i, d); return t.n > 1 ? `${L ? t.n + ' días' : `Día ${t.k} de ${t.n}`} · ${rango(t.s, add(t.s, t.n - 1))}` : ''; };
  const sub = (i, d, L) => [i.t === 'meet' ? dur(i, d, L) : '', i.start && i.t === 'task' ? h12(i.start) : '', i.rep === 'daily' && i.until && !span(i) ? `Día ${diff(i.date, d) + 1} de ${diff(i.date, i.until) + 1}` : '', i.place, i.notes].filter(Boolean).join(' · ');
  const ck = (i, d) => `<button class="ck" role="checkbox" aria-checked="${isDone(i, d)}" aria-label="${esc(i.title)}: ${i.t === 'meet' ? 'realizado' : 'realizada'}" data-ck="${esc(i.id)}" data-d="${d}"><i>${CHECK}</i></button>`;
  const tx = (i, d, L) => `<button class="tx" data-edit="${esc(i.id)}" data-d="${d}">${stk(i)}<b>${esc(i.title)}</b>${sub(i, d, L) ? `<small>${esc(sub(i, d, L))}</small>` : ''}${i.t === 'meet' ? `<span class="tag" data-soon="${esc(i.id)}" data-d="${d}">${soon(i, d)}</span>` : ''}</button>`;
  const hora = (i, d) => { const t = tramo(i, d); return !i.start || (!t.p && !t.u) ? 'Todo el día' : t.n === 1 ? `${h12(i.start)}${i.end ? `<small>${h12(i.end)}</small>` : ''}` : t.p ? `Desde ${h12(i.start)}` : `Hasta ${h12(i.end)}`; };
  const meetRow = (i, d, n = 0, L) => `<div class="row meet ${isDone(i, d) ? 'done' : ''}" style="--n:${n}"><div class="tm">${hora(i, d)}</div>${tx(i, d, L)}${ck(i, d)}</div>`;
  const taskRow = (i, d, n) => `<div class="pt" style="--n:${n + 1}"><div class="row ${isDone(i, d) ? 'done' : ''}">${ck(i, d)}${tx(i, d)}</div>${avBox(i, d)}</div>`;
  const SHARE = '<svg viewBox="0 0 24 24"><path d="M12 15V4M8 7.5 12 4l4 3.5M6 12v6.5A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5V12"/></svg>';
  const PLUS = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>';
  const taskNote = d => { const T = of(d, 'task'), n = T.filter(i => isDone(i, d)).length, s = d === today() ? streak() : 0; return !T.length ? '' : `${ent(pct(d))} % · ${n === T.length ? (s > 1 ? `Racha de ${s} días` : 'Día completo') : `${n} de ${T.length}`}`; };
  // Pendientes: no tienen fecha. Siguen en la lista hasta que se realizan (`fin` guarda cuándo).
  const pend = () => Object.values(db.items).filter(i => i.t === 'pend' && !i.del && !i.fin).sort((a, b) => (a.ord || 0) - (b.ord || 0));
  const pendRow = (i, n) => `<div class="pt" style="--n:${n + 1}"><div class="row"><button class="ck" role="checkbox" aria-checked="false" aria-label="${esc(i.title)}: realizada" data-pk="${esc(i.id)}"><i>${CHECK}</i></button><button class="tx" data-edit="${esc(i.id)}" data-d="">${stk(i)}<b>${esc(i.title)}</b>${i.notes ? `<small>${esc(i.notes)}</small>` : ''}</button></div>${avBox(i)}</div>`;
  const pendBox = () => { const L = pend(); return `<div class="sec"><h2>Tareas pendientes</h2><span id="pn">${L.length || ''}</span></div><div class="list">${L.map(pendRow).join('') || '<div class="nada"><img src="yo/dormido.webp" alt=""><p><b>Nada pendiente</b>Puedes descansar tranquilo.</p></div>'}<button class="add" data-new="pend">${PLUS}Agregar pendiente</button></div>`; };
  // Frase del día: cambia cada día y es la misma en todos los dispositivos.
  const frase = d => FRASES[((diff('2027-01-01', d) % FRASES.length) + FRASES.length) % FRASES.length];
  const fraseBox = d => `<figure class="frase"><div class="aur"><svg viewBox="0 0 120 120">${Array.from({ length: 12 }, (_, n) => `<path transform="rotate(${n * 30} 60 60)" d="M60 3l1.900 4.300 4.700.5-3.500 3.100 1 4.600-4.100-2.400-4.100 2.400 1-4.600-3.500-3.100 4.700-.5z"/>`).join('')}</svg><img src="yo/virgen.webp" alt=""></div><figcaption>Frase del día</figcaption><blockquote>${esc(frase(d))}</blockquote><cite>Tratado de la Verdadera Devoción a María<span>San Luis María de Montfort</span></cite><button class="ic" data-frase aria-label="Compartir la frase">${SHARE}</button></figure>`;
  // Notas importantes: no tienen fecha y siguen ahí hasta que se eliminan.
  const TONO = { a: 'Amarillo', r: 'Rosado', v: 'Verde', z: 'Azul', m: 'Morado' };
  const tono = i => Object.hasOwn(TONO, i.c || '') ? i.c : 'a';
  const notas = () => Object.values(db.items).filter(i => i.t === 'nota' && !i.del).sort((a, b) => (b.ord || 0) - (a.ord || 0));
  const fecha = d => { const x = parse(d); return `${x.getDate()} de ${MES[x.getMonth()]}${d.slice(0, 4) === today().slice(0, 4) ? '' : ' de ' + d.slice(0, 4)}`; };
  const notaBtn = i => `<button class="nt" data-nota="${esc(i.id)}"><span>${esc(i.txt)}</span></button>`;
  const notasBox = () => { const L = notas(); return `<div class="notas"><div class="sec"><h2>Notas importantes</h2>${L.length ? `<button class="ver" data-go="not">Ver todas (${L.length})</button>` : ''}</div><div class="tira"><button class="nt mas" data-nota="">${PLUS}<span>${L.length ? 'Nueva nota' : 'Escribe aquí lo que no quieres olvidar'}</span></button>${L.slice(0, 8).map(i => `<div class="pos" data-t="${tono(i)}">${notaBtn(i)}</div>`).join('')}</div></div>`; };
  function editNota(id) {
    const old = db.items[id], i = old || { c: 'a', txt: '' };
    dlg.innerHTML = `<form><div class="sh"><h2>${old ? 'Editar nota' : 'Nueva nota'}</h2><button type="button" class="ic" data-x aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="pos hj" data-t="${tono(i)}"><textarea name="txt" maxlength="4000" aria-label="Nota" placeholder="Escribe tu nota">${esc(i.txt)}</textarea></div><div class="tonos" role="radiogroup" aria-label="Color de la nota">${Object.entries(TONO).map(([k, v]) => `<label class="pos" data-t="${k}"><input type="radio" name="c" value="${k}" aria-label="${v}" ${k === tono(i) ? 'checked' : ''}></label>`).join('')}</div><p class="warn" id="w" role="alert"></p><button class="btn">Guardar</button>${old ? '<button type="button" class="btn del" data-del>Eliminar nota</button>' : ''}</form>`;
    const f = dlg.querySelector('form');
    f.onchange = () => { f.querySelector('.hj').dataset.t = f.c.value; };
    f.onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('x' in b.dataset) dlg.close(); if ('del' in b.dataset) { dlg.close(); quitarNota(id); } };
    f.onsubmit = e => {
      e.preventDefault(); const txt = f.txt.value.trim(); if (!txt) { $('#w').textContent = 'Escribe la nota.'; return f.txt.focus(); }
      dlg.close(); put(old ? { ...db.items[id], t: 'nota', txt, c: f.c.value } : { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), t: 'nota', txt, c: f.c.value, date: today(), ord: Date.now() }); toast(old ? 'Cambios guardados' : 'Nota guardada');
    };
    dlg.showModal(); if (!old) f.txt.focus();
  }
  // Se elimina de una vez, pero por unos segundos se puede deshacer.
  function quitarNota(id) { const o = db.items[id]; if (!o || o.del) return; put({ id, t: 'nota', del: true }); toast('Nota eliminada', () => put({ ...o })); }
  const tareas = d => d === today() ? 'de HOY' : 'del día';
  // Avisos de eventos que empiezan mañana o pasado mañana. Solo salen al ver la fecha de hoy.
  const BELL = '<svg viewBox="0 0 24 24"><path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4"/></svg>';
  const avisoBox = d => { const L = d === today() ? avisos(db, d) : []; return L.length ? `<section class="avs" aria-label="Eventos que se acercan">${L.map(({ it, d, n }) => `<button class="avi ${n === 1 ? 'ya' : ''}" data-edit="${esc(it.id)}" data-d="${d}">${BELL}<span><b>${n === 1 ? 'Mañana' : 'En 2 días'}: ${esc(it.title)}</b><small>${esc([nice(d), it.start ? h12(it.start) : 'todo el día', it.place].filter(Boolean).join(' · '))}</small></span></button>`).join('')}</section>` : ''; };
  function dayBody(d) {
    const T = of(d, 'task'), M = of(d, 'meet'), g = gospel(d);
    const add2 = `<button class="add" data-new="meet">${PLUS}Programar evento</button>`;
    return `${token && !bad ? '' : '<div class="link"><h2>Conecta tu agenda</h2><p>Hazlo una vez para ver aquí tus tareas y eventos guardados.</p><button class="btn" data-go="aju">Conectar</button></div>'}${g?.o ? `<p class="info">${esc(g.o.join(' · '))}</p>` : ''}${g?.x ? `<p class="info">${esc(g.x)}</p>` : ''}
      ${avisoBox(d)}${fraseBox(d)}<div class="cols ${M.length ? 'has' : ''}"><div class="c1"><div class="cua"><div class="stick"><div class="sec"><h2>Tareas ${tareas(d)}</h2><span id="tn">${taskNote(d)}</span></div>${T.length ? `<div class="path" style="--p:${pct(d)}"><i></i></div>` : ''}</div><div class="list">${T.map((i, n) => taskRow(i, d, n)).join('')}<button class="add" data-new="task">${PLUS}Agregar tarea ${tareas(d)}</button></div></div><div class="cua pend">${pendBox()}</div></div>
      <div class="c2"><div class="sec"><h2>Eventos</h2><span>${M.length || ''}</span></div><div class="list">${M.map((i, n) => meetRow(i, d, n)).join('')}${add2}</div>${notasBox()}</div></div>`;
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
      let car = {}; // carril de cada evento de varios días, para que su franja siga a la misma altura
      for (let i = 1; i <= n; i++) {
        const d = iso(new Date(y, m, i, 12)), x = gospel(d), A = of(d, 'meet'), R = A.filter(r => !span(r)), W = A.filter(r => span(r)), old = car; car = {};
        for (const r of W) if (old[key(r, d)] != null) car[key(r, d)] = old[key(r, d)];
        for (const r of W) if (car[key(r, d)] == null) { let l = 0; while (Object.values(car).includes(l)) l++; car[key(r, d)] = l; }
        const F = W.filter(r => car[key(r, d)] < 2), fr = F.length ? Math.max(...F.map(r => car[key(r, d)])) + 1 : 0, mas = R.length - (fr ? 1 : 2) + W.length - F.length, gran = parse(d).getDay() === 0 || /Sol|Fie/.test(x?.r) || /(Jueves|Viernes) Santo/.test(x?.f);
        c += `<button data-sel="${d}" data-c="${x?.c || ''}" style="--n:${i}" aria-label="${nice(d)}${x?.f ? ', festivo ' + esc(x.f) : ''}${A.length ? `, ${A.length} ${A.length > 1 ? 'eventos' : 'evento'}` : ''}" ${d === day ? 'aria-current="date"' : ''} class="cell ${fr ? `f${fr} ` : ''}${gran ? 'gran ' : ''}${x?.f ? 'hol ' : ''}${d === day ? 'sel ' : ''}${d === today() ? 'now' : ''}">${rg(d, i)}<span class="md">${R.slice(0, 3).map(() => '<i></i>').join('')}</span><span class="det">${x ? `<b>${esc(x.g[0].replace(/^[^:]+: /, ''))}</b>${x.r || x.f ? `<em>${esc(x.f || x.n)}</em>` : ''}` : ''}${R.slice(0, fr ? 1 : 2).map(r => `<u>${r.start ? h12(r.start).split('\u00a0')[0] + ' ' : ''}${esc(r.title)}</u>`).join('')}${mas > 0 ? `<u>+${mas} más</u>` : ''}</span>${F.map(r => { const t = tramo(r, d); return `<span class="fr ${t.p ? 'ini ' : ''}${t.u ? 'fin' : ''}" style="--l:${car[key(r, d)]}">${t.p || i === 1 || !parse(d).getDay() ? esc(r.title) : ''}</span>`; }).join('')}</button>`;
      }
      return `<section class="hero mon"><div class="mh"><button class="ic" data-mon="-1" aria-label="Mes anterior">${ARR(0)}</button><h1>${cap(MES[m])} <span>${y}</span></h1><button class="ic" data-mon="1" aria-label="Mes siguiente">${ARR(1)}</button></div><div class="ms">${MES.map((k, i) => `<button data-ym="${y}-${String(i + 1).padStart(2, '0')}" aria-label="${cap(k)}" ${i === m ? 'aria-current="true"' : ''}>${cap(k.slice(0, 3))}</button>`).join('')}</div></section>
        <section class="body cal"><div class="c1"><div class="grid">${c}</div><div class="lg">${[['W', 'Blanco'], ['G', 'Verde'], ['V', 'Morado'], ['R', 'Rojo']].map(l => `<span><i class="q" data-c="${l[0]}"></i>${l[1]}</span>`).join('')}<span><i class="h"></i>Festivo</span><span><i class="m"></i>Evento</span></div></div>
        <div class="c2"><div class="peek" data-c="${g?.c || ''}"><span class="cap">${cap(nice(day))}</span>${g ? `<p class="big">${g.g.map(l => esc(refLong(l))).join('<br>')}</p>${esc(fiesta(g))}` : ''}${g?.f ? `<br><span class="fest">Festivo: ${esc(g.f)}</span>` : ''}${T.length ? `<div class="path" style="--p:${pct(day)}"><i></i></div><small>${ent(pct(day))} % · ${T.filter(i => isDone(i, day)).length} de ${T.length} tareas</small>` : ''}<div class="two"><button data-day="${day}">Abrir ${day === today() ? 'HOY' : 'día'}</button>${g ? `<button data-eva="${day}">${BOOK}Evangelio</button>` : ''}</div></div>
        <div class="sec"><h2>Eventos</h2><span>${M.length || ''}</span></div><div class="list">${M.map((i, n) => meetRow(i, day, n)).join('')}<button class="add" data-new="meet">${PLUS}Programar evento</button></div></div></section>`;
    },
    reu() {
      let nx = null; const x = new Date(), now = x.getHours() * 60 + x.getMinutes();
      for (let n = 0; n < 366 && !nx; n++) { const d = add(today(), n), i = of(d, 'meet').find(i => !isDone(i, d) && (n || tramo(i, d).b > now)); if (i) nx = [i, d, n]; }
      const cuando = (i, d, n) => { const t = tramo(i, d), D = n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : cap(nice(d)), e = add(t.s, t.n - 1);
        return t.n === 1 ? `${D}, ${i.start ? `de ${h12(i.start)} a ${h12(i.end)}` : 'todo el día'}` : `Del ${nice(t.s)}${i.start ? `, ${h12(i.start)},` : ''} al ${nice(e)}${i.end ? `, ${h12(i.end)}` : ''}`; };
      const falta = (i, d, n) => { const t = tramo(i, d); return n ? (n === 1 ? 'Falta 1 día' : `Faltan ${n} días`) : t.k > 1 ? `En curso, día ${t.k} de ${t.n}` : soon(i, d) || 'Hoy'; };
      return `<section class="hero next">${nx ? `<small>Próximo evento</small><h1 class="big">${esc(nx[0].title)}</h1><p>${cuando(...nx)}${nx[0].place ? `<br>${esc(nx[0].place)}` : ''}</p><span class="cd" ${nx[2] || !nx[0].start || tramo(nx[0], nx[1]).k > 1 ? '' : `data-soon="${esc(nx[0].id)}" data-d="${nx[1]}"`}>${falta(...nx)}</span>` : '<h1 class="big">Sin eventos pendientes</h1><p>Programa uno y aparecerá aquí con su cuenta regresiva.</p>'}</section>
        <section class="body reu"><input id="q" type="search" placeholder="Buscar evento, lugar o nota" aria-label="Buscar eventos" value="${esc(q)}"><div id="ml"></div><button class="add" style="margin-top:18px" data-new="meet">${PLUS}Programar evento</button></section>`;
    },
    not() {
      const L = notas();
      return `<section class="hero next"><h1 class="big">Notas importantes</h1><p>${L.length ? `${L.length} nota${L.length > 1 ? 's' : ''} guardada${L.length > 1 ? 's' : ''}` : 'Aquí verás todo lo que anotes.'}</p></section><section class="body"><div class="muro"><button class="nt mas" data-nota="">${PLUS}<span>Nueva nota</span></button>${L.map(i => `<article class="pos" data-t="${tono(i)}">${notaBtn(i)}<footer><time>${i.date ? fecha(i.date) : ''}</time><button class="ic" data-quita="${esc(i.id)}" aria-label="Eliminar nota: ${esc(i.txt.slice(0, 40))}"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7M10.500 11v5M13.500 11v5"/></svg></button></footer></article>`).join('')}</div></section>`;
    },
    aju() {
      const S = Object.values(db.items).filter(i => !i.del && i.rep && (!i.until || i.until >= today())).sort((a, b) => (a.ord ?? 1e15) - (b.ord ?? 1e15));
      return `<section class="hero next"><h1 class="big">Ajustes</h1></section><section class="body masa"><section class="card"><h2>Mi agenda en todos mis dispositivos</h2>${token && !bad ? `<p>Este dispositivo está conectado. Los cambios se guardan en tu repositorio privado de GitHub.</p><button class="btn" data-act="sync">Sincronizar ahora</button><button class="btn alt" data-act="off">Desconectar este dispositivo</button>` :
        `<p>${bad ? 'La clave guardada venció o no tiene permiso. Pega una nueva; tu agenda sigue en este dispositivo. ' : ''}Conecta este dispositivo una sola vez para ver tus tareas y eventos desde cualquier lugar.</p><ol><li>Abre <a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens/new?name=Agenda+JGG&amp;description=Clave+de+AGENDA+JGG&amp;target_name=JGG-IA&amp;expires_in=365&amp;contents=write">crear mi clave en GitHub</a>. El nombre, la duración y el permiso ya vienen puestos.</li><li>En «Repository access» elige «Only select repositories» y marca <b>agenda-jgg-datos</b>.</li><li>Toca «Generate token», copia la clave y pégala aquí.</li></ol><form id="tk"><label>Clave de GitHub<input name="t" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="github_pat_…"></label><button class="btn">Conectar</button></form><p style="margin:12px 0 0">La clave queda solo en este dispositivo. No la uses en equipos compartidos.</p>`}</section>
      ${avisoCard()}<section class="card" style="--n:1"><h2>Lo que se repite</h2>${S.map(i => `<button class="rp" data-edit="${esc(i.id)}" data-d=""><b>${esc(i.title)}</b><small>${REP[i.rep]}${i.start ? ' · ' + h12(i.start) : ''}${i.until ? ' · hasta el ' + nice(i.until).replace(/^\S+ /, '') : ''}</small></button>`).join('') || '<p style="margin:0">Aún no hay tareas ni eventos repetidos.</p>'}</section>
      <section class="card" style="--n:1"><h2>Icono del título</h2><p>Elige el dibujo que acompaña a AGENDA JGG. También puedes cambiarlo tocando el título.</p><button class="btn alt" data-act="marca">Cambiar icono</button></section>
      <section class="card" style="--n:2"><h2>Copia de seguridad</h2><p>Guarda un archivo con toda tu agenda o recupera uno anterior.</p><button class="btn alt" data-act="exp">Descargar copia</button><button class="btn alt" data-act="imp">Recuperar copia</button><input id="fi" type="file" accept="application/json,.json" hidden></section>
      <section class="card" style="--n:3"><h2>Sobre los evangelios</h2><p>Citas de 2027 comparadas con el Ordo Colombiano de la Conferencia Episcopal hasta el 27 de noviembre. Desde el 28 de noviembre siguen el leccionario común. Cuando hay dos citas unidas por «o», ambas son válidas.</p><p>El texto es de la Sagrada Biblia traducida por Félix Torres Amat, edición católica de 1836 de uso libre, tomada de Wikisource y con la ortografía actualizada.</p><h2 style="margin-top:20px">Sobre la frase del día</h2><p>Son ${FRASES.length} frases del Tratado de la Verdadera Devoción a la Santísima Virgen, de san Luis María de Montfort, traducidas para esta app desde el original francés de uso libre. Pueden variar un poco frente a tu libro.</p><a href="Calendario-Evangelios-2027-Colombia.pdf" target="_blank">Calendario 2027 en PDF para imprimir</a></section></section>`;
    }
  };
  function meetList() {
    const box = $('#ml'); if (!box) return; const now = today(), s = q.trim().toLowerCase(); let o = '';
    for (let n = 0, c = 0, k = 0; n < 366 && c < 80; n++) { const d = add(now, n), M = of(d, 'meet').filter(i => (!n || startOf(i, d) === d) && (!s || [i.title, i.place, i.notes].join(' ').toLowerCase().includes(s))); if (M.length) { c += M.length; const x = parse(d); o += `<div class="dg" style="--n:${Math.min(k++, 10)}"><div aria-label="${nice(d)}">${n === 0 ? 'Hoy' : DS[x.getDay()].slice(0, 3)}<span class="big">${x.getDate()}</span>${MES[x.getMonth()].slice(0, 3)}</div><div class="list">${M.map(i => meetRow(i, d, 0, 1)).join('')}</div></div>`; } }
    box.innerHTML = o || (s ? '<p class="empty">Ningún evento coincide con la búsqueda.</p>' : '');
  }
  function render() {
    pintaMarca();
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
  const mark = (k, v) => { db.done[k] = { v, u: stamp(db.done[k]) }; };
  // Actualiza barra, ítems y círculo de una tarea que ya está en pantalla.
  function paint(it, d, r) {
    const a = avance(it, d); if (!r || !a.t) return; r.querySelector('.bar').style.setProperty('--p', a.p); r.querySelector('.avt').innerHTML = avTxt(a);
    it.sub.forEach((x, n) => r.querySelectorAll('.it')[n]?.setAttribute('aria-checked', subOn(it, x, d)));
    if (it.t === 'task') { const v = isDone(it, d); r.querySelector('.ck').setAttribute('aria-checked', v); r.querySelector('.row').classList.toggle('done', v); }
  }
  const dayNote = d => { const p = pct(d), r = $('.week .sel .rg'); $('#tn').textContent = taskNote(d); r.style.setProperty('--p', p); r.classList.toggle('sol', p === 100); return p; };
  const rise = d => { if (day !== d || view !== 'hoy') return; sun(d); $('.path')?.style.setProperty('--p', pct(d)); };
  // Marcar sin redibujar la pantalla, para que se vea el movimiento.
  function tick(id, d, btn) {
    const it = db.items[id], k = key(it, d), v = !db.done[k]?.v; mark(k, v);
    // Al desmarcar vuelve el avance parcial; si ya estaban todos los ítems, se empieza de cero.
    if (!v && it.sub?.every(x => subOn(it, x, d))) it.sub.forEach(x => mark(sk(it, x, d), false));
    try { persist(); } catch { toast('No hay espacio para guardar en este dispositivo'); } queue();
    btn.setAttribute('aria-checked', v); btn.closest('.row').classList.toggle('done', v); btn.classList.toggle('hit', v);
    if (v) { navigator.userActivation?.hasBeenActive && navigator.vibrate?.(14); burst(btn, 7, '#ffc65c'); }
    document.querySelectorAll(`[data-soon="${CSS.escape(id)}"][data-d="${d}"]`).forEach(e => e.textContent = soon(db.items[id], d));
    if (db.items[id].t !== 'task' || view !== 'hoy') return;
    paint(it, d, btn.closest('.pt')); const p = dayNote(d);
    if (!v || calm.matches) return rise(d);
    fly(btn, () => { rise(d); if (p === 100) { const s = $('.sun'); setTimeout(() => burst(visible(s) ? s : $('.path i'), 34), 500); toast('¡Día completo!'); } });
  }
  // Al realizar una pendiente, se va de la lista. Se puede deshacer.
  function item(id, sub, d, btn) {
    const it = db.items[id], x = it?.sub?.find(x => x.i === sub); if (!x || it.fin) return; const T = it.t === 'task', v = !subOn(it, x, d), k = sk(it, x, d);
    if (T && isDone(it, d)) { it.sub.forEach(y => mark(sk(it, y, d), true)); mark(key(it, d), false); }
    mark(k, v);
    try { persist(); } catch { toast('No hay espacio para guardar en este dispositivo'); } queue();
    const r = btn.closest('.pt'), a = avance(it, d);
    if (v) { navigator.userActivation?.hasBeenActive && navigator.vibrate?.(14); burst(btn.querySelector('i'), 7, '#ffc65c'); }
    if (T && a.n === a.t) return tick(id, d, r.querySelector('.ck'));
    paint(it, d, r); if (T) { dayNote(d); rise(d); }
    else if (a.n === a.t) setTimeout(() => { const n = db.items[id], b = app.querySelector(`[data-pk="${CSS.escape(id)}"]`); if (b && n && avance(n).n === avance(n).t) finish(id, b, k); }, calm.matches ? 0 : 500);
  }
  // `last`: ítem que completó la tarea; al deshacer se desmarca.
  function finish(id, btn, last) {
    const it = db.items[id]; if (!it || it.fin) return; db.items[id] = { ...it, fin: today(), u: stamp(it) };
    try { persist(); } catch { toast('No hay espacio para guardar en este dispositivo'); } queue();
    const r = btn.closest('.pt'), h = r.offsetHeight, end = () => { r.remove(); const p = $('.pend'); if (p && !pend().length) p.innerHTML = pendBox(); else if (p) $('#pn').textContent = pend().length; };
    btn.setAttribute('aria-checked', true); r.classList.add('done'); btn.classList.add('hit'); navigator.userActivation?.hasBeenActive && navigator.vibrate?.(14); burst(btn, 9, '#ffc65c');
    toast(last ? '¡100 %! Pendiente realizada' : 'Pendiente realizada', () => { if (last) db.done[last] = { v: false, u: stamp(db.done[last]) }; const { fin, ...o } = db.items[id]; put(o); });
    if (calm.matches) end(); else { r.style.overflow = 'hidden'; r.style.minHeight = 0; r.animate([{ height: h + 'px', opacity: 1, transform: 'none' }, { height: h + 'px', opacity: 0, transform: 'translateX(50px)', offset: .6 }, { height: 0, opacity: 0, transform: 'translateX(50px)' }], { duration: 520, delay: 380, easing: 'ease-in-out', fill: 'forwards' }); setTimeout(end, 900); }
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
    const old = id && db.items[id], i = old ? { ...old } : { t, date: day, title: '', rep: t === 'task' ? 'daily' : '', start: t === 'meet' ? '09:00' : '', end: t === 'meet' ? '10:00' : '' };
    i.to ||= i.date; let all = i.t === 'meet' && !!old && !i.start; if (all) { i.start = '09:00'; i.end = '10:00'; }
    const largo = () => all ? (diff(i.date, i.to) + 1) * 1440 : diff(i.date, i.to) * 1440 + mins(i.end) - mins(i.start);
    const CH = [['30 min', 30], ['1 hora', 60], ['2 horas', 120], ['1 día', 1440], ['3 días', 4320], ['1 semana', 10080]];
    const draw = () => {
      const M = i.t === 'meet', P = i.t === 'pend';
      dlg.innerHTML = `<form><div class="sh"><h2>${old ? 'Editar' : M ? 'Programar evento' : P ? 'Nueva tarea pendiente' : `Nueva tarea ${tareas(day)}`}</h2><button type="button" class="ic" data-x aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      ${old ? '' : `<div class="seg"><button type="button" data-t="task" aria-pressed="${!M && !P}">${day === today() ? 'De HOY' : 'Del día'}</button><button type="button" data-t="pend" aria-pressed="${P}">Pendiente</button><button type="button" data-t="meet" aria-pressed="${M}">Evento</button></div>`}
      <label>${M ? 'Nombre del evento' : 'Tarea'}<input name="title" required maxlength="140" autocomplete="off" value="${esc(i.title)}"></label>
      ${P ? '' : `${M ? `<label class="sw"><span>Todo el día</span><input name="all" type="checkbox" role="switch" ${all ? 'checked' : ''}></label><div class="pair"><label>Empieza<input name="date" type="date" required value="${i.date}"></label><label data-h>Hora de inicio<input name="start" type="time" required value="${i.start}"></label></div>` : `<label>${i.rep ? 'Empieza el' : 'Fecha'}<input name="date" type="date" required value="${i.date}"></label>`}<div class="chips">${[['Hoy', today()], ['Mañana', add(today(), 1)], ['Próximo lunes', add(today(), (8 - parse(today()).getDay()) % 7 || 7)]].map(c => `<button type="button" data-dt="${c[1]}" aria-pressed="${i.date === c[1]}">${c[0]}</button>`).join('')}</div>
      ${M ? `<div class="pair"><label>Termina<input name="to" type="date" required value="${i.to}"></label><label data-h>Hora de fin<input name="end" type="time" required value="${i.end}"></label></div><div class="chips" role="group" aria-label="Duración">${CH.map(c => `<button type="button" data-du="${c[1]}">${c[0]}</button>`).join('')}</div><label>Lugar o enlace<input name="place" maxlength="300" autocomplete="off" value="${esc(i.place)}"></label>` : `<label>Hora (opcional)<input name="start" type="time" value="${i.start || ''}"></label>`}
      <div class="pair"><label>Repetir<select name="rep">${Object.entries(REP).map(([k, v]) => `<option value="${k}" ${k === (i.rep || '') ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label ${i.rep ? '' : 'hidden'} id="ul">Hasta (opcional)<input name="until" type="date" value="${i.until || ''}"></label></div>`}
      ${!M ? `<div class="fi"><h3>Ítems</h3><p id="ih"></p><div id="il"></div><button type="button" class="add" data-ai>${PLUS}Agregar ítem</button></div>` : ''}
      <details class="sk"><summary><span>Sticker<b id="sn"></b></span><img id="si" alt="" hidden><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></summary><div class="sg" role="radiogroup" aria-label="Sticker">${[['', 'Automático'], ...Object.entries(STN)].map(([k, v]) => `<label><input type="radio" name="ic" value="${k}" ${k === elegido(i) ? 'checked' : ''}>${k === 'no' ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/></svg>' : k ? `<img src="yo/${k}.webp" alt="" loading="lazy">` : '<svg viewBox="0 0 24 24"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2Z"/></svg>'}<span>${v}</span></label>`).join('')}</div></details>
      <label>Notas<textarea name="notes" maxlength="2000">${esc(i.notes)}</textarea></label><p class="warn" id="w" role="alert"></p>
      <button class="btn">Guardar</button>${old && M ? '<button type="button" class="btn alt" data-ics>Añadir al calendario del celular</button>' : ''}
      ${old && old.rep && d ? `<button type="button" class="btn del" data-skip>${span(old) ? 'Quitar solo esta fecha' : 'Quitar solo este día'}</button>` : ''}${old ? `<button type="button" class="btn del" data-del>${old.rep ? 'Eliminar todas las repeticiones' : 'Eliminar'}</button>` : ''}</form>`;
      const f = dlg.querySelector('form'), read = () => { for (const [k, v] of new FormData(f)) if (k !== 'all') i[k] = v.trim(); if (M) all = f.all.checked; if (!i.rep) i.until = ''; if (!M) i.sub = [...f.querySelectorAll('.ir')].map(r => ({ i: r.dataset.i, n: r.firstChild.value.trim() })).filter(x => x.n); };
      const fin = n => { const e = mins(i.start) + n; i.to = add(i.date, Math.floor(e / 1440)); i.end = `${String(Math.floor(e % 1440 / 60)).padStart(2, '0')}:${String(e % 60).padStart(2, '0')}`; f.to.value = i.to; f.end.value = i.end; };
      const fila = (x = { i: 'i' + Math.random().toString(36).slice(2, 9), n: '' }) => { const r = document.createElement('div'); r.className = 'ir'; r.dataset.i = x.i; r.innerHTML = `<input maxlength="140" autocomplete="off" aria-label="Ítem" placeholder="Paso o parte de la tarea" enterkeyhint="next" value="${esc(x.n)}"><button type="button" class="ic" data-ri aria-label="Quitar ítem"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`; $('#il').append(r); return r.firstChild; };
      const pista = () => { const n = i.sub?.length || 0; $('#ih').textContent = n ? `Cada ítem suma ${n === 1 ? 'el 100' : (100 / n).toFixed(1).replace('.0', '').replace('.', ',')} % del avance.` : 'Divide la tarea en partes para ver su porcentaje de avance.'; };
      if (!M) { (i.sub || []).forEach(fila); f.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('.ir')) { e.preventDefault(); const n = e.target.closest('.ir').nextElementSibling; if (n) n.firstChild.focus(); else if (e.target.value.trim()) fila().focus(); } }); }
      const pinta = () => { const a = auto(i.title), n = i.ic || a, m = $('#si'); $('#sn').textContent = i.ic ? STN[i.ic] : a ? `Automático: ${STN[a]}` : 'Automático: sin sticker para este nombre'; m.hidden = !n || n === 'no'; if (!m.hidden) m.src = `yo/${n}.webp`; };
      const check = e => {
        // Al mover el inicio, el fin se mueve igual y conserva la duración.
        const p = M && i.date && i.to && i.start && i.end ? { d: diff(i.date, i.to), n: largo() } : null; read(); pinta(); const k = e?.target?.name;
        if (p && k === 'date' && i.date) { i.to = add(i.date, Math.max(0, p.d)); f.to.value = i.to; }
        if (p && k === 'start' && i.start && !all && p.n > 0) fin(p.n);
        f.querySelectorAll('[data-dt]').forEach(b => b.setAttribute('aria-pressed', b.dataset.dt === i.date)); if (!M) pista(); if (!P) $('#ul').hidden = !i.rep; const w = $('#w'); w.textContent = ''; if (!M) return;
        f.querySelectorAll('[data-h]').forEach(l => { l.hidden = all; l.querySelector('input').disabled = all; l.parentNode.classList.toggle('solo', all); }); f.to.min = i.date;
        if (!i.date || !i.to || (!all && !(i.start && i.end))) return;
        const L = largo(); f.querySelectorAll('[data-du]').forEach(b => b.setAttribute('aria-pressed', L === +b.dataset.du && all === +b.dataset.du >= 1440));
        const A = all ? 0 : mins(i.start), B = A + L; if (L <= 0 || (all && L <= 1440)) return;
        for (let n = 0; n <= Math.min(60, diff(i.date, i.to)); n++) { const d = add(i.date, n), c = of(d, 'meet').find(o => { if (o.id === id || (!o.start && !span(o))) return false; const s = diff(i.date, startOf(o, d)) * 1440, x = s + (o.start ? mins(o.start) : 0), y = s + span(o) * 1440 + (o.end ? mins(o.end) : o.start ? mins(o.start) : 1440); return x < B && A < y; }); if (c) { w.textContent = `Se cruza con «${c.title}» (${span(c) ? rango(startOf(c, d), add(startOf(c, d), span(c))) : `${h12(c.start)} a ${h12(c.end)}`}).`; break; } }
      };
      f.oninput = check;
      f.onsubmit = e => {
        e.preventDefault(); read(); const w = $('#w');
        if (!i.title) return w.textContent = 'Escribe un nombre.', f.title.focus();
        if (M && (i.to < i.date || largo() <= 0)) return w.textContent = 'El evento debe terminar después de empezar.';
        const N = M ? diff(i.date, i.to) + 1 : 1, tope = { daily: 1, weekdays: 1, weekly: 7, monthly: 28, yearly: 365 }[i.rep];
        if (N > tope) return w.textContent = tope === 1 ? 'Un evento de varios días no puede repetirse a diario. Elige otra repetición.' : 'El evento dura más que el tiempo entre repeticiones.';
        if (all && M) i.start = i.end = ''; if (N === 1) delete i.to;
        if (i.until && i.until < i.date) return w.textContent = 'La fecha final debe ser posterior al inicio.';
        for (const k of ['ic', 'until', 'place', 'notes', 'start', 'end', 'rep']) if (!i[k]) delete i[k];
        if (P) for (const k of ['date', 'rep', 'start', 'end', 'until', 'place']) delete i[k];
        if (M || !i.sub?.length) delete i.sub;
        if (!old) { i.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); i.ord = Date.now(); if (view !== 'reu' && !P) day = i.date; }
        dlg.close(); put(i); toast(old ? 'Cambios guardados' : M ? 'Evento programado' : P ? 'Pendiente agregada' : 'Tarea agregada');
      };
      f.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if ('x' in b.dataset) dlg.close();
        if ('ai' in b.dataset) { const v = [...f.querySelectorAll('.ir input')].find(x => !x.value.trim()); (v || fila()).focus(); }
        if ('ri' in b.dataset) { b.closest('.ir').remove(); check(); }
        if (b.dataset.dt) { f.date.value = b.dataset.dt; check({ target: f.date }); }
        if (b.dataset.du) { const n = +b.dataset.du; read(); i.date ||= day; f.date.value = i.date; i.start ||= '09:00'; f.start.value = i.start; f.all.checked = all = n >= 1440; if (all) { i.to = add(i.date, n / 1440 - 1); f.to.value = i.to; if (!i.end) f.end.value = i.end = '10:00'; } else fin(n); check(); }
        if (b.dataset.t && b.dataset.t !== i.t) { read(); i.t = b.dataset.t; if (i.t === 'meet') { i.start ||= '09:00'; i.end = ''; i.to = i.date; all = false; const e = Math.min(1439, mins(i.start) + 60); i.end = `${String(Math.floor(e / 60)).padStart(2, '0')}:${String(e % 60).padStart(2, '0')}`; } else { i.start = i.end = ''; i.to = i.date; all = false; delete i.place; } i.rep = i.t === 'task' ? 'daily' : ''; i.until = ''; draw(); }
        if ('ics' in b.dataset) file(ics(old), 'evento.ics', 'text/calendar');
        if ('skip' in b.dataset) { dlg.close(); put({ ...old, skip: { ...old.skip, [startOf(old, d) || d]: 1 } }); toast(old.t === 'meet' ? 'Evento quitado solo de esta fecha' : 'Quitada solo de este día'); }
        if ('del' in b.dataset) { if (b.dataset.sure) { dlg.close(); put({ id: old.id, t: old.t, title: old.title, date: old.date, del: true }); toast(old.t === 'meet' ? 'Evento eliminado' : 'Eliminada'); } else { b.dataset.sure = 1; b.textContent = 'Toca otra vez para eliminar'; } }
      };
      check();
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
        const before = JSON.stringify(db); db = prune(merge(db, remote), add(today(), -90)); persist();
        if (JSON.stringify(db) !== before && !dlg.open && document.activeElement?.tagName !== 'INPUT') render();
        if (j && same(db, remote)) break;
        const w = await gh({ method: 'PUT', body: JSON.stringify({ message: 'Actualizar agenda', content: b64(JSON.stringify(db)), ...(j && { sha: j.sha }) }) });
        if (w.ok) break; if (w.status === 401 || w.status === 403 || w.status === 404) throw Error('auth');
        if ((w.status !== 409 && w.status !== 422) || n > 3) throw Error(w.status);
      }
      bad = false; status('ok', 'Al día'); return true;
    } catch (e) { if (e.message === 'auth') bad = true; status('err', e.message === 'auth' ? 'Revisar clave' : navigator.onLine ? 'Sin guardar en la nube' : 'Sin internet'); return e.message === 'auth' ? 'auth' : false; }
    finally { busy = false; if (again) { again = false; queue(); } }
  }

  /* ---------- Notificaciones: cada dispositivo guarda su suscripción en la agenda ---------- */
  const puede = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const pid = () => localStorage.getItem('jgg.push'), activas = () => !!pid() && puede() && Notification.permission === 'granted';
  const llave = () => Uint8Array.from(atob(Core.VAPID.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function suscribir(id) {
    await navigator.serviceWorker.register('sw.js'); const r = await navigator.serviceWorker.ready;
    const s = await r.pushManager.getSubscription() || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: llave() }), { endpoint, keys } = s.toJSON(), o = db.items[id];
    localStorage.setItem('jgg.push', id);
    if (!o || o.del || o.sub?.endpoint !== endpoint || o.sub.keys.auth !== keys.auth) put({ id, t: 'push', sub: { endpoint, keys }, date: today() });
    return r;
  }
  async function activar(b) {
    b.disabled = true; b.textContent = 'Activando…';
    try {
      if (await Notification.requestPermission() !== 'granted') { toast('El permiso de notificaciones no se concedió'); return; }
      const r = await suscribir(pid() || 'push-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7));
      if (await sync() !== true) { toast('Activadas aquí. Falta guardar: revisa tu internet'); return; }
      toast('Notificaciones activadas');
      r.showNotification('Notificaciones activadas', { body: 'Te avisaré 2 días y 1 día antes de cada evento.', tag: 'activadas', icon: 'icon-192-r.png', lang: 'es' }).catch(() => {});
    } catch { toast('No se pudieron activar. Intenta de nuevo.'); } finally { render(); }
  }
  async function anular() { const id = pid(); localStorage.removeItem('jgg.push'); try { const r = await navigator.serviceWorker.getRegistration(), s = await r?.pushManager.getSubscription(); await s?.unsubscribe(); } catch {} return id; }
  const avisoCard = () => `<section class="card" style="--n:1"><h2>Notificaciones de eventos</h2>${!puede() ? '<p style="margin:0">En iPhone, abre la agenda desde su icono en la pantalla de inicio (iOS 16.4 o más reciente) y vuelve a Ajustes. Este navegador no permite activarlas.</p>' : Notification.permission === 'denied' ? '<p style="margin:0">Están bloqueadas en este dispositivo. Permite las notificaciones de AGENDA JGG en los ajustes del celular o del navegador y vuelve aquí.</p>' : !token || bad ? '<p style="margin:0">Primero conecta este dispositivo. Después podrás activarlas aquí.</p>' : activas() ? '<p>Activadas en este dispositivo. Cada mañana se revisan tus eventos y te llega un aviso 2 días y 1 día antes, aunque la app esté cerrada.</p><button class="btn alt" data-act="nopush">Desactivar en este dispositivo</button>' : '<p>Recibe un aviso 2 días y 1 día antes de cada evento, aunque la app esté cerrada.</p><button class="btn" data-act="push">Activar notificaciones</button>'}</section>`;

  async function compartir(text, ok) {
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast('No se pudo copiar en este navegador'); }
  }

  /* ---------- Eventos ---------- */
  app.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
    if (s.day) go(view === 'eva' && b.closest('.dn') ? 'eva' : 'hoy', s.day); else if (s.eva) go('eva', s.eva);
    else if (s.sel) { day = s.sel; render(); app.querySelector('.cell.sel')?.focus({ preventScroll: true }); }
    else if (s.ym) { const k = s.ym === today().slice(0, 7) ? today() : s.ym + '-01'; go('mes', k); }
    else if (s.fz) { fz = lim(fz + +s.fz, 4); if (fz < -1) fz = -1; localStorage.setItem('jgg.fz', fz); $('.hoja').style.setProperty('--fz', fz); app.querySelector('[data-fz="-1"]').disabled = fz <= -1; app.querySelector('[data-fz="1"]').disabled = fz >= 4; }
    else if ('share' in s) compartir(plano(day), 'Evangelio copiado'); else if ('frase' in s) compartir(`«${frase(day)}»\n\nTratado de la Verdadera Devoción a María\nSan Luis María de Montfort`, 'Frase copiada');
    else if ('nota' in s) editNota(s.nota); else if (s.quita) quitarNota(s.quita);
    else if (s.mon) { const f = parse(day.slice(0, 8) + '01'); f.setMonth(f.getMonth() + +s.mon); day = iso(f).slice(0, 7) === today().slice(0, 7) ? today() : iso(f); go('mes', day, +s.mon); }
    else if (s.pk) finish(s.pk, b); else if (s.sk) item(s.id, s.sk, s.d, b);
    else if (s.fold) { const c = !shut.delete(s.fold); if (c) shut.add(s.fold); localStorage.setItem('jgg.shut', JSON.stringify([...shut])); b.setAttribute('aria-expanded', !c); b.nextElementSibling.hidden = c; }
    else if (s.ck) tick(s.ck, s.d, b);
    else if (s.edit) edit(s.edit, null, s.d); else if (s.new) edit(null, s.new); else if (s.act === 'marca') elegirMarca(); else if (s.go) go(s.go);
    else if (s.act === 'sync') sync(); else if (s.act === 'exp') file(JSON.stringify(db, null, 1), `agenda-jgg-${today()}.json`, 'application/json');
    else if (s.act === 'push') activar(b); else if (s.act === 'nopush') anular().then(id => { put({ id, t: 'push', del: true }); toast('Notificaciones desactivadas'); });
    else if (s.act === 'imp') $('#fi').click();
    else if (s.act === 'off') { if (s.sure) { anular(); token = ''; localStorage.removeItem('jgg.token'); db = empty(); localStorage.removeItem('jgg.data'); status('', 'Conectar'); render(); toast('Dispositivo desconectado'); } else { s.sure = 1; b.textContent = 'Toca otra vez: se borra la agenda de este dispositivo'; } }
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
  document.querySelector('.tabs').onclick = e => { const b = e.target.closest('[data-v]'); if (b) go(b.dataset.v, b.dataset.v === 'hoy' || b.dataset.v === 'eva' && view === 'eva' ? today() : null); };
  $('#gear').onclick = () => go('aju'); $('#logo').onclick = elegirMarca;
  // Flechas del teclado en el computador
  addEventListener('keydown', e => { if (dlg.open || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input,select,textarea') || !/^Arrow(Left|Right)$/.test(e.key)) return; const n = e.key === 'ArrowLeft' ? -1 : 1; if (view === 'hoy' || view === 'eva') go(view, add(day, n)); else if (view === 'mes') app.querySelector(`[data-mon="${n}"]`).click(); });
  $('#fab').onclick = () => view === 'not' ? editNota('') : edit(null, view === 'reu' ? 'meet' : 'task');
  $('#sync').onclick = () => token && !bad ? sync() : go('aju');
  // Deslizar: la pantalla sigue el dedo y cambia de día o de mes.
  let x0, y0, drag = 0; app.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; drag = e.touches.length > 1 || e.target.matches('input') || !['hoy', 'mes', 'eva'].includes(view) || e.target.closest('.ms,.tira') ? -1 : 0; }, { passive: true });
  app.addEventListener('touchmove', e => { if (drag < 0) return; const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0; if (!drag) { if (Math.abs(dy) > 12) return drag = -1; if (Math.abs(dx) < 14) return; drag = 1; } if (!calm.matches) { app.style.transform = `translateX(${dx * .55}px)`; app.style.opacity = 1 - Math.min(.5, Math.abs(dx) / 500); T.x = Math.max(-150, Math.min(150, dx)); move(); } }, { passive: true });
  const drop = e => { const dx = (e.changedTouches[0]?.clientX ?? x0) - x0, tr = app.style.transform; app.style.transform = app.style.opacity = ''; T.x = 0; move(); if (drag !== 1) return; drag = 0;
    if (e.type === 'touchend' && Math.abs(dx) > 64) { const n = dx < 0 ? 1 : -1; if (view !== 'mes') go(view, add(day, n)); else app.querySelector(`[data-mon="${n}"]`).click(); } else if (tr) app.animate([{ transform: tr }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,1.5,.5,1)' }); };
  app.addEventListener('touchend', drop, { passive: true }); app.addEventListener('touchcancel', drop, { passive: true });
  addEventListener('resize', layout); document.fonts?.ready.then(layout);
  setInterval(() => document.querySelectorAll('[data-soon]').forEach(e => { const i = db.items[e.dataset.soon]; if (i) e.textContent = soon(i, e.dataset.d); }), 20000);
  let last = today(); document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (today() !== last) { if (day === last) day = today(); last = today(); if (!dlg.open) render(); } sync(); });
  addEventListener('online', sync); setInterval(() => { if (!document.hidden && token && !dlg.open) sync(); }, 90000);
  go('hoy'); sync().then(r => { if (r === true && activas()) suscribir(pid()).catch(() => {}); }); if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
