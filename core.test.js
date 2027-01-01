const t = require('node:test'), a = require('node:assert'), C = require('./core.js');
global.window = {}; require('./evangelios-2027.js'); const E = window.EVANGELIOS_2027;
t('365 días, todos con cita', () => { let n = 0; for (let d = '2027-01-01'; d <= '2027-12-31'; d = C.add(d, 1)) { const g = E[d.slice(5).replace('-', '')]; a.ok(g && g.g.some(C.refQuery), d); n++; } a.equal(n, 365); a.equal(Object.keys(E).length, 365); });
t('19 festivos', () => a.equal(Object.values(E).filter(x => x.f).length, 19));
t('citas a consulta', () => { a.equal(C.refQuery('Mt 9,35–10,1.6-8'), 'Mateo 9:35-10:1,6-8'); a.equal(C.refQuery('Jn 20,1a.2-8'), 'Juan 20:1,2-8'); a.equal(C.refQuery('Pasión: Mc 14,1–15,47'), 'Marcos 14:1-15:47'); a.equal(C.refQuery('A elección,'), null); });
t('repeticiones', () => { const T = { date: '2027-01-01', rep: 'daily', until: '2027-01-30' }; let n = 0; for (let d = '2026-12-25'; d < '2027-03-01'; d = C.add(d, 1)) n += C.occurs(T, d); a.equal(n, 30);
  a.ok(!C.occurs({ ...T, skip: { '2027-01-05': 1 } }, '2027-01-05')); a.ok(C.occurs({ date: '2027-01-04', rep: 'weekly' }, '2027-01-11')); a.ok(!C.occurs({ date: '2027-01-04', rep: 'weekdays' }, '2027-01-09')); a.ok(!C.occurs({ date: '2027-01-04' }, '2027-01-05')); });
t('fusión: gana lo más reciente y no se pierde nada', () => { const A = { items: { x: { u: 1, n: 'a' }, y: { u: 5 } }, done: { k: { v: true, u: 9 } } }, B = { items: { x: { u: 2, n: 'b' }, z: { u: 1 } }, done: { k: { v: false, u: 3 } } }; const m = C.merge(A, B); a.equal(m.items.x.n, 'b'); a.ok(m.items.y && m.items.z); a.equal(m.done.k.v, true); a.ok(C.same(m, C.merge(B, A))); });
t('ics', () => { const s = C.ics({ id: '1', title: 'A, B', date: '2027-01-04', start: '09:00', end: '10:00', rep: 'weekly', until: '2027-02-01' }); a.match(s, /DTSTART:20270104T090000/); a.match(s, /SUMMARY:A\\, B/); a.match(s, /RRULE:FREQ=WEEKLY;UNTIL=20270201T235959/); });
t('eventos de varios días', () => { const V = { date: '2027-01-30', to: '2027-02-02' }; let n = 0; for (let d = '2027-01-01'; d < '2027-03-01'; d = C.add(d, 1)) n += C.occurs(V, d); a.equal(n, 4); a.equal(C.startOf(V, '2027-02-01'), '2027-01-30'); a.equal(C.startOf(V, '2027-02-03'), null); a.ok(!C.occurs({ ...V, del: true }, '2027-02-01'));
  const S = { date: '2027-01-08', to: '2027-01-10', rep: 'weekly', until: '2027-01-22', skip: { '2027-01-15': 1 } }, D = []; for (let d = '2027-01-01'; d < '2027-03-01'; d = C.add(d, 1)) if (C.occurs(S, d)) D.push(d.slice(5)); a.deepEqual(D, ['01-08', '01-09', '01-10', '01-22', '01-23', '01-24']); a.equal(C.startOf(S, '2027-01-24'), '2027-01-22'); });
t('ics de varios días', () => { a.match(C.ics({ id: '1', title: 'A', date: '2027-01-30', to: '2027-02-01' }), /DTSTART;VALUE=DATE:20270130\r\nDTEND;VALUE=DATE:20270202/); a.match(C.ics({ id: '1', title: 'A', date: '2027-01-30', to: '2027-02-01', start: '09:00', end: '08:00' }), /DTSTART:20270130T090000\r\nDTEND:20270201T080000/); });
t('limpieza: solo ítems diarios antiguos', () => { const d = { done: { 'a|2027-01-01|x': {}, 'a|2027-05-01|x': {}, 'a|2027-01-01': {}, 'p|x': {} } }; a.deepEqual(Object.keys(C.prune(d, '2027-04-01').done), ['a|2027-05-01|x', 'a|2027-01-01', 'p|x']); });

t('frases del día: sin repetir y de un tamaño que cabe en la tarjeta', () => {
  const F = require('./frases.js');
  a.ok(F.length > 80); a.equal(new Set(F).size, F.length);
  for (const f of F) { a.ok(f.length >= 20 && f.length <= 200, f); a.match(f, /[.?!]$/); a.doesNotMatch(f, /[«»<>]/); }
});
