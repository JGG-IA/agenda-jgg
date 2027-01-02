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

t('avisos: 2 días y 1 día antes del comienzo', () => {
  const H = '2027-01-30', I = L => ({ items: Object.fromEntries(L.map((x, n) => [n, { id: '' + n, t: 'meet', title: 'E' + n, ...x }])), done: {} }), ids = (x, h = H) => C.avisos(x, h).map(r => r.it.id + ':' + r.n);
  const X = I([{ date: '2027-02-01' }, { date: '2027-01-31' }, { date: H }, { date: '2027-02-02' }, { date: '2027-01-29', to: '2027-02-05' }, { date: '2027-01-01', rep: 'daily' }, { date: '2027-01-24', rep: 'weekly' }, { date: '2027-01-31', del: true }, { date: '2027-01-31', t: 'task' }, { date: '2027-01-24', rep: 'weekly', skip: { '2027-01-31': 1 } }]);
  a.deepEqual(ids(X), ['1:1', '6:1', '0:2']); a.deepEqual(ids(X, '2027-01-31'), ['0:1', '3:2']);
  X.done['1|2027-01-31'] = { v: true }; a.deepEqual(ids(X), ['6:1', '0:2']);
  a.deepEqual(C.ics({ id: '1', title: 'A', date: H, start: '09:00', end: '10:00' }).match(/TRIGGER:.*/g).map(s => s.trim()), ['TRIGGER:-P2D', 'TRIGGER:-P1D', 'TRIGGER:-PT15M']);
  a.deepEqual(C.ics({ id: '1', title: 'A', date: H }).match(/TRIGGER:.*/g).map(s => s.trim()), ['TRIGGER:-PT40H', 'TRIGGER:-PT16H']);
});

const P = require('./enviar.js'), K = require('node:crypto');
t('notificaciones: cifrado igual al ejemplo oficial del RFC 8291', () => {
  const r = P.cifrar('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, Buffer.from('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', 'base64url'), Buffer.from('DGv6ra1nlYgDCS1FRnbzlw', 'base64url'));
  a.equal(r.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
t('notificaciones: mensajes y envío', async () => {
  const e = K.createECDH('prime256v1'), pub = e.generateKeys('base64url'), d = e.getPrivateKey('base64url'), q = K.createECDH('prime256v1'), keys = { p256dh: q.generateKeys('base64url'), auth: K.randomBytes(16).toString('base64url') };
  const s = (id, h, x) => ({ id, t: 'push', sub: { endpoint: `https://${h}/x`, keys }, ...x });
  const db = { items: { m: { id: 'm', t: 'meet', title: 'Misa', date: '2027-01-04', start: '15:05', place: 'Parroquia' }, a: s('a', 'ok'), b: s('b', 'viejo'), c: s('c', 'mal'), z: s('z', 'ok', { del: true }) }, done: {} };
  const M = P.mensajes(db, '2027-01-02'); a.equal(M.length, 1); a.equal(M[0].t, 'En 2 días: Misa'); a.match(M[0].b, /lunes.*4 de enero · 3:05 p\. m\. · Parroquia/); a.match(P.mensajes(db, '2027-01-03')[0].t, /^Mañana: /);
  const V = [], R = await P.enviar(db, M, d, pub, async (x, o) => { V.push(o); const h = new URL(x).host; return { ok: h === 'ok', status: h === 'ok' ? 201 : h === 'viejo' ? 410 : 403 }; });
  a.deepEqual(R, { equipos: 3, avisos: 1, ok: 1, vencidos: 1, fallos: 1 }); a.match(V[0].headers.Authorization, /^vapid t=[\w-]+\.[\w-]+\.[\w-]{86}, k=/);
  const o = K.createECDH('prime256v1').generateKeys('base64url'); a.throws(() => P.firma('https://ok/x', d, o));
  a.equal(P.hoyCol(new Date('2027-01-03T04:30:00Z')), '2027-01-02');
});
