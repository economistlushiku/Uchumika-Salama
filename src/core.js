// Words, dates, permissions, and the one place that decides where a child is.
export const pref = { get(k, d) { try { return JSON.parse(localStorage.getItem('salama-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('salama-' + k, JSON.stringify(v)); } catch {} } };
// The right time, even when the phone's own clock is wrong (cloud.js measures the difference), and always East Africa Time,
// so that every phone agrees which day it is.
let skew = pref.get('skew', 0); const Z = 3 * 36e5, D1 = 864e5;
export const now = () => Date.now() + skew;
export const clockOff = () => skew;
export const setClock = v => { skew = v; pref.set('skew', v); };
export const lang = () => pref.get('lang', 'en');
export const L = (en, sw) => lang() === 'sw' ? sw : en;
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uniq = a => [...new Set(a.filter(Boolean))];
export const first = n => String(n || '').trim().split(/\s+/)[0];
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(15)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b & 31]).join('');
export const newCode = () => newId().slice(0, 8);
const p2 = n => String(n).padStart(2, '0');
const iso = t => new Date(+t + Z).toISOString();
export const hm = t => iso(t).slice(11, 16);
export const ymd = (t = now()) => iso(t).slice(0, 10);
export const parse = s => new Date(Date.parse(s + 'T00:00:00Z') - Z);
export const plus = (s, n) => ymd(parse(s).getTime() + n * D1);
export const months = n => { let [y, m] = ymd().split('-').map(Number); return Array.from({ length: n }, () => { const r = y + '-' + p2(m); if (!--m) { m = 12; y--; } return r; }); };
export const endOf = s => parse(plus(s, 1)).getTime();
const DN = ['Sun Jpl', 'Mon Jtt', 'Tue Jnn', 'Wed Jtn', 'Thu Alh', 'Fri Iju', 'Sat Jms'];
export const dayName = s => { const d = new Date(s + 'T00:00:00Z'), [e, w] = DN[d.getUTCDay()].split(' '); return L(e, w) + ' ' + d.getUTCDate() + '/' + (d.getUTCMonth() + 1); };
// "0712 345 678" and "+255 712 345 678" both give 255712345678. Other countries: type + and the full number.
export const tel = p => { const t = String(p || '').trim(); let d = t.replace(/\D/g, ''); if (t[0] === '+' || d.startsWith('00')) d = d.replace(/^00/, ''); else if (d[0] === '0') d = '255' + d.slice(1); else if (d.length === 9) d = '255' + d; return d.length >= 10 && d.length <= 15 && !(d.startsWith('255') && d.length !== 12) ? d : ''; };
export const showTel = d => d ? '+' + (d.startsWith('255') ? d.replace(/^(\d{3})(\d{3})(\d{3})(\d+)$/, '$1 $2 $3 $4') : d) : '';

export const PERMS = {
  manage: ['Add and change staff, classes, buses and students', 'Kuongeza na kubadili watumishi, madarasa, mabasi na wanafunzi'],
  register: ['See attendance for the whole school', 'Kuona mahudhurio ya shule nzima'],
  map: ['See every bus on one map', 'Kuona mabasi yote kwenye ramani moja'],
  trips: ['Get bus and class updates', 'Kupokea taarifa za mabasi na madarasa'],
  alerts: ['Get alerts and follow up missing children', 'Kupokea tahadhari na kufuatilia watoto wasioonekana'],
  notify: ['Send notifications to people and groups', 'Kutuma taarifa kwa mtu au kundi'],
};
export const ALL = Object.keys(PERMS);
export const TITLES = [
  ['Head teacher', 'Mwalimu mkuu', ALL], ['School owner', 'Mmiliki wa shule', ALL],
  ['Board member', 'Mjumbe wa bodi', ['register', 'map']], ['Academic teacher', 'Mwalimu wa taaluma', ['register', 'notify']],
  ['Discipline teacher', 'Mwalimu wa nidhamu', ['register', 'alerts', 'notify']], ['Counsellor', 'Mshauri wa wanafunzi', ['alerts', 'notify', 'register']],
];
const SW = { 'Class teacher': 'Mwalimu wa darasa', Matron: 'Matroni', Patron: 'Patroni', Driver: 'Dereva' }; TITLES.forEach(t => SW[t[0]] = t[1]);
export const title = t => L(t || '', SW[t] || t || '');
export const FT = {
  control: ['School leaders manage their own staff, buses, classes and students', 'Viongozi wa shule wanasimamia watumishi, mabasi, madarasa na wanafunzi wao'],
  parentStatus: ['Parents see where their child is', 'Wazazi wanaona mtoto alipo'],
  parentMap: ['Parents follow the bus on the map', 'Wazazi wanafuatilia basi kwenye ramani'],
  staffMap: ['Teachers and leaders see buses on the map', 'Walimu na viongozi wanaona mabasi kwenye ramani'],
  parentMsg: ['Parents can send messages', 'Wazazi wanaweza kutuma ujumbe'],
  staffMsg: ['School staff can send messages', 'Watumishi wa shule wanaweza kutuma ujumbe'],
};
export const KINDS = { head: ['School head', 'Mkuu wa shule'], class: ['Class teacher', 'Mwalimu wa darasa'], bus: ['Bus staff', 'Msimamizi wa basi'] };
export const REASONS = [['Sick', 'Anaumwa'], ['Family matter', 'Suala la kifamilia'], ['Travelling', 'Amesafiri'], ['Other', 'Nyingine']];

// Today's plate number, if the matron or driver has chosen it.
export const plate = (b, d = ymd()) => b?.day?.date === d ? b.day.plate : '';
export const bn = b => b ? plate(b) ? `${plate(b)} (${b.name})` : b.name : '';
export const running = (b, d = ymd()) => b?.trip?.date === d ? b.trip : null;
export const locked = s => s.gone || (s.stopAt && now() >= s.stopAt) || (s.untilAt && now() >= s.untilAt);

// Does the child use the school bus? Bus staff then choose which children are on their own route.
export const usesBus = s => s.ride ?? !!s.bus;
// What happened last counts. A "home" or pick-up recorded before the child boarded or came to class says nothing about now.
export function latest(r = {}) {
  const o = { ...r }, bus = Math.max(o.am || 0, o.arr || 0);
  if (o.in === 'out' && o.inAt && bus > o.inAt) delete o.in; if (o.in !== 'in') delete o.inAt;
  const t = Math.max(bus, o.inAt || 0); for (const k of ['left', 'pick', 'pm', 'drop', 'home']) if (o[k] && (o[k].at || o[k]) < t) delete o[k];
  return o;
}
// g: w not out yet, a on the bus, s at school, b going home, h home, n not coming, x needs follow-up
export function status(s, raw, b) {
  const r = latest(raw);
  const o = (k, step, g, en, sw, tone = '') => ({ k, step, g, text: L(en, sw), tone }), n = bn(b);
  if (r.lost) return o('lost', 3, 'x', 'Not accounted for. Follow up now', 'Hajulikani alipo. Fuatilia sasa', 'bad');
  if (r.home) return o('home', 5, 'h', `Home, confirmed ${hm(r.home)}`, `Yupo nyumbani, imethibitishwa ${hm(r.home)}`, 'ok');
  if (r.found) return o('found', 4, 'h', 'Accounted for: ' + r.found, 'Anajulikana alipo: ' + r.found, 'ok');
  if (r.pick) return o('picked', 4, r.pick.self ? 'h' : 'b', `Picked up by ${r.pick.who}, ${hm(r.pick.at)}`, `Amechukuliwa na ${r.pick.who}, ${hm(r.pick.at)}`, 'ok');
  if (r.drop) return o('drop', 4, 'b', `Dropped off ${hm(r.drop)}. Waiting for parent to confirm`, `Ameshushwa ${hm(r.drop)}. Tunasubiri mzazi athibitishe`);
  if (r.left) return o('left', 4, 'b', `Left school ${hm(r.left)}. Waiting for parent to confirm`, `Ameondoka shuleni ${hm(r.left)}. Tunasubiri mzazi athibitishe`);
  if (r.pm) return o('pm', 4, 'b', `On ${n} going home, since ${hm(r.pm)}`, `Yupo ${n}, anarudi nyumbani tangu ${hm(r.pm)}`, 'ok');
  if (r.in === 'in') return o('class', 3, 's', `In class since ${hm(r.inAt)}`, `Yupo darasani tangu ${hm(r.inAt)}`, 'ok');
  if (r.abs) return o('abs', 0, 'n', 'Not coming today', 'Haji leo');
  if (r.late) return o('late', 0, 'w', 'Coming late, says parent', 'Atachelewa, amesema mzazi');
  if (r.in === 'out') return o('out', 0, 'x', 'Not in class. Parent has been asked', 'Hayupo darasani. Mzazi ameulizwa', 'bad');
  if (r.arr) return o('gate', 2, 's', `Arrived at school ${hm(r.arr)}. Not yet in class`, `Amefika shuleni ${hm(r.arr)}. Bado hajaingia darasani`);
  if (r.am) return o('am', 1, 'a', `On ${n} to school, since ${hm(r.am)}`, `Yupo ${n} kwenda shule tangu ${hm(r.am)}`, 'ok');
  if (r.noam) return o('noam', 0, 'x', `Did not board ${n} this morning`, `Hakupanda ${n} asubuhi`, 'bad');
  return s.bus ? o('wait', 0, 'w', `Waiting for ${n || 'the bus'}`, `Anasubiri ${n || 'basi'}`) : o('wait', 0, 'w', 'Not yet at school', 'Bado hajafika shuleni');
}

// ---------- notifications: written on each phone from the day's records, in that person's language ----------
// who: p parents, t class teacher, b bus staff. act: needs an answer, so it always rings.
const EV = {
  am: ['p', (n, x) => [`${n} is on ${x} and on the way to school.`, `${n} amepanda ${x} na anaenda shuleni.`]],
  unam: ['p', n => [`Correction: ${n} is not on the bus.`, `Marekebisho: ${n} hayupo kwenye basi.`]],
  arr: ['p', n => [`${n} has arrived at school.`, `${n} amefika shuleni.`]],
  noam: ['pt', (n, x) => [`${n} did not board ${x} this morning.`, `${n} hakupanda ${x} asubuhi.`], 1],
  in: ['p', (n, x, w) => [`${n} is in class with ${w}.`, `${n} yupo darasani na ${w}.`]],
  unin: ['p', n => [`Correction: ${n} is not yet in class.`, `Marekebisho: ${n} bado hajaingia darasani.`]],
  out: ['p', n => [`${n} is not in class. Where is ${first(n)} today?`, `${n} hayupo darasani. Yuko wapi leo?`], 1],
  ask: ['p', n => [`Did you pick up ${n} from school? Please confirm so the bus knows.`, `Je, umemchukua ${n} shuleni? Tafadhali thibitisha ili basi lijue.`], 1],
  left: ['p', n => [`${n} has left school. Please confirm when ${first(n)} is home.`, `${n} ameondoka shuleni. Tafadhali thibitisha akifika nyumbani.`], 1],
  pm: ['p', (n, x) => [`${n} is on ${x} and coming home.`, `${n} amepanda ${x} na anarudi nyumbani.`]],
  unpm: ['p', n => [`Correction: ${n} is not on the bus home.`, `Marekebisho: ${n} hayupo kwenye basi la kurudi.`]],
  drop: ['p', (n, x) => [`${n} got off the bus at ${x}. Please confirm when ${first(n)} is home.`, `${n} ameshuka kituo cha ${x}. Tafadhali thibitisha akifika nyumbani.`], 1],
  home: ['t', n => [`${n} is home, the parent confirmed.`, `${n} yupo nyumbani, mzazi amethibitisha.`]],
  pick: ['tb', (n, x) => [`${n} was picked up by ${x}, confirmed by the parent.`, `${n} amechukuliwa na ${x}, mzazi amethibitisha.`]],
  late: ['t', n => [`${n} is coming late, says the parent.`, `${n} atachelewa, amesema mzazi.`]],
  abs: ['tb', n => [`${n} will not come today, says the parent.`, `${n} hatakuja leo, amesema mzazi.`]],
};
export const ALERT = {
  bus: (x) => [`was ticked onto ${x} this morning but is not in class.`, `aliwekwa alama kupanda ${x} asubuhi lakini hayupo darasani.`],
  pm: (x) => [`came to school but is not on ${x} going home.`, `alikuja shuleni lakini hayupo ${x} la kurudi nyumbani.`],
  pick: () => ['the parent has NOT picked up this child.', 'mzazi HAJAMCHUKUA mtoto huyu.'],
  home: () => ['has not reached home, says the parent.', 'hajafika nyumbani, amesema mzazi.'],
  where: () => ['should be at school, says the parent, but nobody has ticked the child in.', 'alitakiwa awe shuleni, amesema mzazi, lakini hakuna aliyemuona.'],
};
export const alertText = a => L(...(ALERT[a.k] || ALERT.where)(a.x || ''));
const BUS = {
  veh: (b, e) => [`Today’s bus for ${b.name} is ${e.x}, with ${e.n}.`, `Leo ${b.name} linatumia ${e.x}, akiwa na ${e.n}.`],
  chg: (b, e) => [`${b.name} has changed to ${e.x}, with ${e.n}.`, `${b.name} limebadilika kuwa ${e.x}, akiwa na ${e.n}.`],
  start: (b, e) => [`${b.name} has started the morning trip.`, `${b.name} limeanza safari ya asubuhi.`],
  arr: (b, e) => [`${b.name} arrived at school with ${e.x} children. The bus was checked and is empty.`, `${b.name} limefika shuleni na watoto ${e.x}. Limekaguliwa na halina mtoto.`],
  dep: (b, e) => [`${b.name} left school with ${e.x} children.`, `${b.name} limeondoka shuleni na watoto ${e.x}.`],
  fin: (b, e) => [`${b.name} finished the trip home. The bus was checked and is empty.`, `${b.name} limemaliza safari ya kurudi. Limekaguliwa na halina mtoto.`],
};
// Has the parent still to answer? Once answered, the question no longer rings or shows a button.
const waiting = (raw, k, d = latest(raw)) => k === 'ask' ? !!d.ask : k === 'drop' || k === 'left' ? !d.home : !(d.abs || d.late || d.in === 'in' || d.found || d.home);
// c: the role being used. D: what this phone has loaded for it. Newest first.
export function feed(c, D, pid) {
  const out = [], sid = c.sid, add = (id, at, en, sw, o = {}) => out.push({ id: sid + id, sid, at, text: L(en, sw), ...o });
  const who = c.k === 'par' ? 'p' : c.k === 'cls' ? 't' : c.k === 'bus' ? 'b' : '';
  if (who) for (const d of Object.values(D.days)) for (const e of d.ev || []) { const v = EV[e.k]; if (!v || !v[0].includes(who) || e.by === pid) continue; const [en, sw] = v[1](d.name, e.x || '', e.n || ''); add(d.id + e.k + e.at, e.at, en, sw, { act: !!v[2] && who === 'p' && waiting(d, e.k), stu: d.stu, type: 'routine' }); }
  const mine = b => c.k === 'par' ? c.live && Object.values(D.students).some(s => s.bus === b.id && !s.off) : c.k === 'lead' && c.a.perms.includes('trips');
  for (const b of Object.values(D.buses)) if (mine(b) && b.day?.date === ymd()) for (const e of b.ev || []) { if (e.by === pid || (c.k === 'par' && ['arr', 'fin', 'dep'].includes(e.k)) || !BUS[e.k] || ymd(e.at) !== ymd()) continue; const [en, sw] = BUS[e.k](b, e); add(b.id + e.k + e.at, e.at, en, sw, { type: 'routine' }); }
  if (c.k === 'lead' && c.a.perms.includes('trips')) for (const k of Object.values(D.classes)) if (k.reg?.date === ymd()) add(k.id + 'reg' + k.reg.at, k.reg.at, `${k.name}: ${k.reg.in} of ${k.reg.n} children are in class.`, `${k.name}: watoto ${k.reg.in} kati ya ${k.reg.n} wapo darasani.`, { type: 'routine' });
  for (const a of Object.values(D.alerts)) {
    const [en, sw] = (ALERT[a.k] || ALERT.where)(a.x || '');
    if (a.by !== pid) add(a.id + a.at, a.at, `${a.name}: ${en}`, `${a.name}: ${sw}`, { alert: a.open, stu: a.stu, type: 'alert' });
    if (!a.open && a.endBy !== pid) add(a.id + 'end' + a.end, a.end, `${a.name} is accounted for: ${a.note}`, `${a.name} amepatikana: ${a.note}`, { stu: a.stu, type: 'alert' });
  }
  for (const m of Object.values(D.msgs)) if (m.from !== pid) add(m.id, m.at, m.text, m.text, { from: m.fn, type: 'msg' });
  return out.sort((x, y) => y.at - x.at);
}
export const PUSH = { on: true, routine: true, msg: true, quiet: false };
export const rings = n => { const p = { ...PUSH, ...pref.get('push', {}) }; if (n.alert || n.act || n.type === 'alert') return 'loud'; if (!p[n.type]) return ''; const h = +hm(now()).slice(0, 2); return p.quiet && (h >= 21 || h < 5) ? 'quiet' : 'loud'; };
