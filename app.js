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
  const h12 = t => { if (!t) return ''; const [h, m] = t.split(':'); return `${h % 12 || 12}:${m} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
  const of = (d, t) => Object.values(db.items).filter(i => i.t === t && occurs(i, d)).sort((a, b) => t === 'meet' ? (a.start || '').localeCompare(b.start || '') : (a.start || '99').localeCompare(b.start || '99') || (a.ord ?? 1e15) - (b.ord ?? 1e15) || a.title.localeCompare(b.title));
  const isDone = (i, d) => !!db.done[i.id + '|' + d]?.v;
  const stamp = prev => Math.max(Date.now(), (prev?.u || 0) + 1);
  const persist = () => localStorage.setItem('jgg.data', JSON.stringify(db));
  const save = () => { try { persist(); } catch { toast('No hay espacio para guardar en este dispositivo'); } render(); queue(); };
  const put = it => { it.u = stamp(db.items[it.id]); db.items[it.id] = it; save(); };
  let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.className = 'on'; clearTimeout(tt); tt = setTimeout(() => t.className = '', 2600); };

  /* ---------- Vistas ---------- */
  const isHol = d => parse(d).getDay() === 0 || !!gospel(d)?.f;
  const dots = d => { const a = of(d, 'task'), m = of(d, 'meet'); return `<span class="dots">${a.some(i => !isDone(i, d)) ? '<i></i>' : ''}${m.length ? '<i class="m"></i>' : ''}</span>`; };
  function gosCard(d) {
    const g = gospel(d);
    if (!g) return `<section class="gos" data-c="W"><small>Evangelio del día</small><p class="cel">Los evangelios están cargados para todo el año 2027.</p><div class="acts"><a target="_blank" rel="noopener" href="https://www.cec.org.co/categorias-articulos/evangelio-diario">Ver en la Conferencia Episcopal</a></div></section>`;
    const first = g.g.find(refQuery), links = [];
    if (first) links.push([`https://www.biblegateway.com/passage/?version=BLPH&search=${encodeURIComponent(refQuery(first))}`, 'Leer el evangelio']);
    if (d <= today()) links.push([`https://www.vaticannews.va/es/evangelio-de-hoy/${d.replace(/-/g, '/')}.html`, 'Lecturas y reflexión']);
    return `<section class="gos" data-c="${g.c}"><small>Evangelio del día</small>${g.g.map(l => `<p class="ref ${g.g.length > 1 ? 'dbl' : ''}">${esc(refLong(l))}</p>`).join('')}
      <p class="cel">${esc(g.n)}${g.r ? ` · ${g.r}` : ''}</p>${g.o ? `<p class="opt">${esc(g.o.join(' · '))}</p>` : ''}${g.x ? `<p class="note">${esc(g.x)}</p>` : ''}
      <div class="acts">${links.map(l => `<a target="_blank" rel="noopener" href="${l[0]}">${l[1]}</a>`).join('')}</div></section>`;
  }
  const sub = (i, d) => [i.start && i.t === 'task' ? h12(i.start) : '', i.rep === 'daily' && i.until ? `Día ${diff(i.date, d) + 1} de ${diff(i.date, i.until) + 1}` : '', i.place, i.notes].filter(Boolean).join(' · ');
  const meetRow = (i, d) => `<div class="row meet ${isDone(i, d) ? 'done' : ''}"><div class="tm">${h12(i.start)}<small>${h12(i.end)}</small></div><button class="tx" data-edit="${esc(i.id)}" data-d="${d}"><b>${esc(i.title)}</b>${sub(i, d) ? `<small>${esc(sub(i, d))}</small>` : ''}</button>${ck(i, d)}</div>`;
  const ck = (i, d) => `<button class="ck" role="checkbox" aria-checked="${isDone(i, d)}" aria-label="${esc(i.title)}: realizada" data-ck="${esc(i.id)}" data-d="${d}"><i>${CHECK}</i></button>`;
  const taskRow = (i, d) => `<div class="row ${isDone(i, d) ? 'done' : ''}">${ck(i, d)}<button class="tx" data-edit="${esc(i.id)}" data-d="${d}"><b>${esc(i.title)}</b>${sub(i, d) ? `<small>${esc(sub(i, d))}</small>` : ''}</button></div>`;
  function dayBody(d) {
    const T = of(d, 'task'), M = of(d, 'meet'), n = T.filter(i => isDone(i, d)).length;
    return `${gosCard(d)}
      <div class="sec"><h2>Reuniones</h2><span>${M.length || ''}</span></div><div class="list">${M.map(i => meetRow(i, d)).join('') || '<div class="empty">Sin reuniones este día.<br><button data-new="meet">Programar reunión</button></div>'}</div>
      <div class="sec"><h2>Tareas</h2><span>${T.length ? `${n} de ${T.length} realizadas` : ''}</span></div>${T.length ? `<div class="bar"><i style="width:${n / T.length * 100}%"></i></div>` : ''}
      <div class="list">${T.map(i => taskRow(i, d)).join('') || `<div class="empty">No hay tareas para este día.<br>${token ? '<button data-new="task">Agregar tarea</button>' : '<button data-go="aju">Conectar mi agenda</button> <button data-new="task">Agregar tarea</button>'}</div>`}</div>`;
  }
  const V = {
    hoy() {
      const s = add(day, -parse(day).getDay());
      return `<div class="strip">${[0, 1, 2, 3, 4, 5, 6].map(n => { const d = add(s, n), g = gospel(d); return `<button data-day="${d}" data-c="${g?.c || 'G'}" aria-label="${nice(d)}" ${d === day ? 'aria-current="date"' : ''} class="${d === day ? 'sel ' : ''}${d === today() ? 'today ' : ''}${isHol(d) ? 'hol' : ''}">${DS[n].slice(0, 3)}<b>${parse(d).getDate()}</b>${dots(d)}</button>`; }).join('')}</div>
        <div class="dayhead"><button class="ic" data-day="${add(day, -1)}" aria-label="Día anterior">${ARR(0)}</button><h1>${nice(day)}${day.slice(0, 4) !== today().slice(0, 4) ? ' de ' + day.slice(0, 4) : ''}</h1><button class="ic" data-day="${add(day, 1)}" aria-label="Día siguiente">${ARR(1)}</button></div>
        ${day !== today() ? `<button class="hoy" data-day="${today()}">Ir a hoy</button>` : ''}${gospel(day)?.f ? `<p class="fest">Festivo: ${esc(gospel(day).f)}</p>` : ''}${dayBody(day)}`;
    },
    mes() {
      const f = parse(day.slice(0, 8) + '01'), y = f.getFullYear(), m = f.getMonth(), n = new Date(y, m + 1, 0).getDate();
      let c = DS.map(d => `<span>${d.slice(0, 3)}</span>`).join('') + '<span></span>'.repeat(f.getDay());
      for (let i = 1; i <= n; i++) { const d = iso(new Date(y, m, i, 12)), g = gospel(d); c += `<button data-sel="${d}" data-c="${g?.c || ''}" aria-label="${nice(d)}${g?.f ? ', festivo ' + esc(g.f) : ''}" class="cell ${d === day ? 'sel ' : ''}${d === today() ? 'today ' : ''}${isHol(d) ? 'hol' : ''}"><b>${i}</b>${g ? `<em>${esc((g.g.find(refQuery) || '').replace(/^[^:]*: |^o /, '').replace(/^(\w\w \d+,\d+).*/, '$1'))}</em>` : ''}${dots(d)}</button>`; }
      return `<div class="mhead"><button class="ic" data-mon="-1" aria-label="Mes anterior">${ARR(0)}</button><h1>${MES[m][0].toUpperCase() + MES[m].slice(1)} ${y}</h1><button class="ic" data-mon="1" aria-label="Mes siguiente">${ARR(1)}</button></div>
        <div class="grid">${c}</div><div class="legend">${Object.entries(COL).map(([k, v]) => `<span data-c="${k}"><i></i>${v}</span>`).join('')}<span><i style="background:#3f7fd0;border-radius:50%"></i>Reunión</span></div>
        <div class="sec"><h2>${nice(day)}</h2><button data-day="${day}" style="color:var(--acc);font-weight:650;min-height:44px">Abrir día</button></div>${gospel(day)?.f ? `<p class="fest">Festivo: ${esc(gospel(day).f)}</p>` : ''}${dayBody(day)}`;
    },
    reu() {
      return `<div class="sec" style="margin-top:6px"><h2>Próximas reuniones</h2></div><input id="q" type="search" placeholder="Buscar reunión, lugar o nota" aria-label="Buscar reuniones" value="${esc(q)}"><div id="ml"></div><button class="btn sec2" style="margin-top:16px" data-new="meet">Programar reunión</button>`;
    },
    aju() {
      const S = Object.values(db.items).filter(i => !i.del && i.rep && (!i.until || i.until >= today())).sort((a, b) => a.title.localeCompare(b.title));
      return `<section class="card"><h2>Mi agenda en todos mis dispositivos</h2>${token && !bad ? `<p>Este dispositivo está conectado. Los cambios se guardan en tu repositorio privado de GitHub.</p><button class="btn" data-act="sync">Sincronizar ahora</button><button class="btn sec2" data-act="off">Desconectar este dispositivo</button>` :
        `<p>${bad ? 'La clave guardada venció o no tiene permiso. Pega una nueva; tu agenda sigue en este dispositivo. ' : ''}Conecta este dispositivo una sola vez para ver tus tareas y reuniones desde cualquier lugar.</p><ol><li>Abre <a target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens/new?name=Agenda+JGG&amp;description=Clave+de+AGENDA+JGG&amp;target_name=JGG-IA&amp;expires_in=365&amp;contents=write">crear mi clave en GitHub</a>. El nombre, la duración y el permiso ya vienen puestos.</li><li>En «Repository access» elige «Only select repositories» y marca <b>agenda-jgg-datos</b>.</li><li>Toca «Generate token», copia la clave y pégala aquí.</li></ol><form id="tk"><label>Clave de GitHub<input name="t" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="github_pat_…"></label><button class="btn">Conectar</button></form><p style="margin:12px 0 0">La clave queda solo en este dispositivo. No la uses en equipos compartidos.</p>`}</section>
      <section class="card"><h2>Lo que se repite</h2>${S.length ? '' : '<p>Aún no hay tareas ni reuniones repetidas.</p>'}</section>${S.length ? `<div class="list" style="margin:-24px 0 14px">${S.map(i => `<div class="row"><button class="tx" style="padding-left:16px" data-edit="${esc(i.id)}" data-d=""><b>${esc(i.title)}</b><small>${REP[i.rep]}${i.start ? ' · ' + h12(i.start) : ''}${i.until ? ' · hasta el ' + nice(i.until).replace(/^\S+ /, '') : ''}</small></button></div>`).join('')}</div>` : ''}
      <section class="card"><h2>Copia de seguridad</h2><p>Guarda un archivo con toda tu agenda o recupera uno anterior.</p><button class="btn sec2" data-act="exp">Descargar copia</button><button class="btn sec2" data-act="imp">Recuperar copia</button><input id="fi" type="file" accept="application/json,.json" hidden></section>
      <section class="card"><h2>Sobre los evangelios</h2><p style="margin:0">Citas de 2027 comparadas con el <a target="_blank" rel="noopener" href="https://web-ordo-colombiano.cec.org.co">Ordo Colombiano</a> de la Conferencia Episcopal hasta el 27 de noviembre. Desde el 28 de noviembre siguen el leccionario común. Cuando hay dos citas unidas por «o», ambas son válidas.</p><p style="margin:12px 0 0"><a href="Calendario-Evangelios-2027-Colombia.pdf" target="_blank">Calendario 2027 en PDF para imprimir</a></p></section>`;
    }
  };
  function meetList() {
    const box = $('#ml'); if (!box) return; const now = today(), s = q.trim().toLowerCase(); let o = '';
    for (let n = 0, c = 0; n < 366 && c < 80; n++) { const d = add(now, n), M = of(d, 'meet').filter(i => !s || [i.title, i.place, i.notes].join(' ').toLowerCase().includes(s)); if (M.length) { c += M.length; o += `<p class="gd">${n === 0 ? 'Hoy, ' : n === 1 ? 'Mañana, ' : ''}${nice(d)}</p><div class="list">${M.map(i => meetRow(i, d)).join('')}</div>`; } }
    box.innerHTML = o || `<div class="empty">${s ? 'Ninguna reunión coincide con la búsqueda.' : 'No tienes reuniones programadas.'}</div>`;
  }
  function render() {
    app.innerHTML = V[view](); if (view === 'reu') meetList();
    document.querySelectorAll('.tabs button').forEach(b => b.dataset.v === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    $('#fab').hidden = view === 'aju';
  }
  const go = (v, d) => { view = v; if (d) day = d; render(); scrollTo(0, 0); };

  /* ---------- Formulario ---------- */
  function edit(id, t, d) {
    const old = id && db.items[id], i = old ? { ...old } : { t, date: day, title: '', rep: '', start: t === 'meet' ? '09:00' : '', end: t === 'meet' ? '10:00' : '' };
    const draw = () => {
      const M = i.t === 'meet';
      dlg.innerHTML = `<form><div class="sh"><h2>${old ? 'Editar' : M ? 'Programar reunión' : 'Nueva tarea'}</h2><button type="button" class="ic" data-x aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      ${old ? '' : `<div class="seg"><button type="button" data-t="task" aria-pressed="${!M}">Tarea</button><button type="button" data-t="meet" aria-pressed="${M}">Reunión</button></div>`}
      <label>${M ? 'Motivo de la reunión' : 'Tarea'}<input name="title" required maxlength="140" autocomplete="off" value="${esc(i.title)}"></label>
      <label>${i.rep ? 'Empieza el' : 'Fecha'}<input name="date" type="date" required value="${i.date}"></label>
      ${M ? `<div class="two"><label>Hora de inicio<input name="start" type="time" required value="${i.start}"></label><label>Hora de fin<input name="end" type="time" required value="${i.end}"></label></div><label>Lugar o enlace<input name="place" maxlength="300" autocomplete="off" value="${esc(i.place)}"></label>` : `<label>Hora (opcional)<input name="start" type="time" value="${i.start || ''}"></label>`}
      <div class="two"><label>Repetir<select name="rep">${Object.entries(REP).map(([k, v]) => `<option value="${k}" ${k === (i.rep || '') ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label ${i.rep ? '' : 'hidden'} id="ul">Hasta (opcional)<input name="until" type="date" value="${i.until || ''}"></label></div>
      <label>Notas<textarea name="notes" maxlength="2000">${esc(i.notes)}</textarea></label><p class="warn" id="w" role="alert"></p>
      <button class="btn">Guardar</button>${old && M ? '<button type="button" class="btn sec2" data-ics>Añadir al calendario del celular</button>' : ''}
      ${old && old.rep && d ? '<button type="button" class="btn del" data-skip>Quitar solo este día</button>' : ''}${old ? `<button type="button" class="btn del" data-del>${old.rep ? 'Eliminar todas las repeticiones' : 'Eliminar'}</button>` : ''}</form>`;
      const f = dlg.querySelector('form'), read = () => { for (const [k, v] of new FormData(f)) i[k] = v.trim(); if (!i.rep) i.until = ''; };
      const check = () => { read(); $('#ul').hidden = !i.rep; const w = $('#w'); w.textContent = ''; if (M && i.date && i.start && i.end) { const c = of(i.date, 'meet').find(o => o.id !== id && o.start < i.end && i.start < o.end); if (c) w.textContent = `Se cruza con «${c.title}» (${h12(c.start)} a ${h12(c.end)}).`; } };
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

  /* ---------- Eventos ---------- */
  app.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
    if (s.day) go('hoy', s.day); else if (s.sel) { day = s.sel; render(); }
    else if (s.mon) { const f = parse(day.slice(0, 8) + '01'); f.setMonth(f.getMonth() + +s.mon); day = iso(f).slice(0, 7) === today().slice(0, 7) ? today() : iso(f); render(); }
    else if (s.ck) { const k = s.ck + '|' + s.d, v = !db.done[k]?.v; db.done[k] = { v, u: stamp(db.done[k]) }; save(); app.querySelector(`[data-ck="${CSS.escape(s.ck)}"][data-d="${s.d}"]`)?.focus({ preventScroll: true }); if (v && navigator.vibrate) navigator.vibrate(12); }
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
  document.querySelector('.tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v, b.dataset.v === 'hoy' && view === 'hoy' ? today() : null); };
  $('#fab').onclick = () => edit(null, view === 'reu' ? 'meet' : 'task');
  $('#sync').onclick = () => token && !bad ? sync() : go('aju');
  let x0, y0; app.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  app.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if (view === 'hoy' && Math.abs(dx) > 70 && Math.abs(dy) < 45) go('hoy', add(day, dx < 0 ? 1 : -1)); }, { passive: true });
  let last = today(); document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (today() !== last) { if (day === last) day = today(); last = today(); if (!dlg.open) render(); } sync(); });
  addEventListener('online', sync); setInterval(() => { if (!document.hidden && token && !dlg.open) sync(); }, 90000);
  render(); sync(); if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
