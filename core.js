// Lógica pura: fechas, repeticiones, fusión de datos y exportación.
(function (g) {
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const add = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const diff = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  // Un evento puede durar varios días: `to` es el último. startOf da el día en que empezó el que cubre `day`.
  const span = it => it.to && it.to > it.date ? diff(it.date, it.to) : 0;
  function startOf(it, day) {
    const n = span(it);
    if (n && !it.rep) return !it.del && day >= it.date && day <= it.to ? it.date : null;
    for (let k = 0; k <= n; k++) { const d = k ? add(day, -k) : day; if (starts(it, d)) return d; }
    return null;
  }
  const occurs = (it, day) => !!startOf(it, day);
  function starts(it, day) {
    if (it.del || day < it.date) return false;
    if (it.skip && it.skip[day]) return false;
    if (!it.rep) return day === it.date;
    if (it.until && day > it.until) return false;
    const d = parse(day), s = parse(it.date);
    if (it.rep === 'daily') return true;
    if (it.rep === 'weekdays') return d.getDay() > 0 && d.getDay() < 6;
    if (it.rep === 'weekly') return d.getDay() === s.getDay();
    if (it.rep === 'monthly') return d.getDate() === s.getDate();
    if (it.rep === 'yearly') return d.getDate() === s.getDate() && d.getMonth() === s.getMonth();
    return false;
  }
  // Eventos que empiezan dentro de 1 o 2 días. Los que se repiten a diario no avisan: avisarían siempre.
  function avisos(db, hoy) {
    const out = [];
    for (const n of [1, 2]) {
      const d = add(hoy, n);
      for (const it of Object.values(db.items)) if (it.t === 'meet' && it.rep !== 'daily' && it.rep !== 'weekdays' && starts(it, d) && !(db.done[it.id + '|' + d] || {}).v) out.push({ it, d, n });
    }
    return out.sort((a, b) => a.n - b.n || (a.it.start || '').localeCompare(b.it.start || '') || a.it.title.localeCompare(b.it.title));
  }
  const empty = () => ({ v: 1, items: {}, done: {} });
  // Gana el cambio más reciente de cada elemento, así dos dispositivos no se pisan.
  function merge(a, b) {
    const out = empty();
    for (const k of ['items', 'done']) {
      const A = (a && a[k]) || {}, B = (b && b[k]) || {};
      for (const id of [...new Set([...Object.keys(A), ...Object.keys(B)])].sort()) {
        const x = A[id], y = B[id];
        out[k][id] = !x ? y : !y ? x : (y.u || 0) > (x.u || 0) ? y : x;
      }
    }
    return out;
  }
  // Las marcas de ítems diarios (`tarea|día|ítem`) solo se guardan unos meses; la de la tarea completa se conserva siempre.
  const prune = (db, from) => { for (const k of Object.keys(db.done)) { const p = k.split('|'); if (p.length === 3 && p[1] < from) delete db.done[k]; } return db; };
  const same = (a, b) => JSON.stringify(merge(a, empty())) === JSON.stringify(merge(b, empty()));
  const BOOK = { Mt: 'Mateo', Mc: 'Marcos', Lc: 'Lucas', Jn: 'Juan' };
  const REF = /(Mt|Mc|Lc|Jn) (\d[\d,.\-–a-c]*)/;
  function refQuery(line) {
    const m = REF.exec(line); if (!m) return null;
    return BOOK[m[1]] + ' ' + m[2].replace(/[a-c]/g, '').replace(/(\d+),(\d)/g, '$1:$2').replace(/\./g, ',').replace(/–/g, '-');
  }
  const refLong = line => line.replace(/\b(Mt|Mc|Lc|Jn) (?=\d)/g, (_, b) => BOOK[b] + ' ');
  function ics(it) {
    const e = s => String(s || '').replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
    const dt = (d, t) => d.replace(/-/g, '') + 'T' + t.replace(':', '') + '00';
    const RR = { daily: 'DAILY', weekdays: 'WEEKLY;BYDAY=MO,TU,WE,TH,FR', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' };
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AGENDA JGG//ES', 'BEGIN:VEVENT', 'UID:' + it.id + '@agenda-jgg',
      'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'SUMMARY:' + e(it.title)];
    if (it.start) { L.push('DTSTART:' + dt(it.date, it.start)); if (it.end) L.push('DTEND:' + dt(it.to || it.date, it.end)); }
    else L.push('DTSTART;VALUE=DATE:' + it.date.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + add(it.to || it.date, 1).replace(/-/g, ''));
    if (it.rep) L.push('RRULE:FREQ=' + RR[it.rep] + (it.until ? ';UNTIL=' + it.until.replace(/-/g, '') + (it.start ? 'T235959' : '') : ''));
    for (const d of Object.keys(it.skip || {})) L.push(it.start ? 'EXDATE:' + dt(d, it.start) : 'EXDATE;VALUE=DATE:' + d.replace(/-/g, ''));
    if (it.place) L.push('LOCATION:' + e(it.place));
    if (it.notes) L.push('DESCRIPTION:' + e(it.notes));
    // Alarmas 2 días y 1 día antes; si el evento es de todo el día, suenan a las 8 a. m.
    for (const x of it.start ? ['-P2D', '-P1D', '-PT15M'] : ['-PT40H', '-PT16H']) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(it.title), 'TRIGGER:' + x, 'END:VALARM');
    L.push('END:VEVENT', 'END:VCALENDAR');
    return L.join('\r\n') + '\r\n';
  }
  // Llave pública de las notificaciones. La privada es un secreto del repositorio de datos.
  const VAPID = 'BK4-xMJ_KLo0CpcYSoJVFGbmME5mgr5LqfpNH3bp2EyVzoM5wsXEIPz7f29-aCQBXeOpH1UbTLETdNLtq2f8z0I';
  const api = { VAPID, iso, parse, add, diff, span, startOf, occurs, avisos, empty, merge, prune, same, refQuery, refLong, ics };
  if (typeof module !== 'undefined') module.exports = api; else g.Core = api;
})(typeof window !== 'undefined' ? window : globalThis);
