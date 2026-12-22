import * as fb from './fb.js';
import { firebaseConfig } from './config.js';

const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const fDay = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fHij = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
const fMon = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { month: 'short' });
const fWd = new Intl.DateTimeFormat('ar-SA-u-ca-gregory', { weekday: 'short' });
const fMY = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { month: 'long', year: 'numeric' });
const fTime = t => { if (!t) return ''; let [h, m] = t.split(':').map(Number); const p = h < 12 ? 'ص' : 'م'; h = h % 12 || 12; return h + ':' + pad(m) + ' ' + p; };
const money = n => n || n === 0 ? Number(n).toLocaleString('en-US') + ' ر.س' : '';
const SVC = {
  s: { t: 'تصوير فقط', d: 'استوديو كاف', ic: '<img src="mark-kaf-white.png" alt="" class="ik">' },
  h: { t: 'الخزامى فقط', d: 'ركن ضيافة الخزامى', ic: '<img src="mark-khuzama.png" alt="" class="iz">' },
  b: { t: 'تصوير + الخزامى', d: 'استوديو كاف وركن ضيافة الخزامى معاً', ic: '<span class="t1"><img src="mark-kaf-white.png" alt="" class="ik"></span><span class="t2"><img src="mark-khuzama.png" alt="" class="iz"></span>' }
};
const CAM = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const CUP = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 10h12v4a6 6 0 0 1-12 0z"/><path d="M17 11h2a2 2 0 0 1 0 4h-2"/></svg>';
const MK = '<img src="mark-kaf.png" alt="" class="mk">', MZ = '<img src="mark-khuzama.png" alt="" class="mz">';
const BADGE = { s: `<i class="c">${MK} تصوير</i>`, h: `<i class="k">${MZ} الخزامى</i>`, b: `<i class="c">${MK} تصوير</i><i class="k">${MZ} الخزامى</i>` };
const LEGEND = `<div class="legend"><span><i class="ld sv-s"></i>تصوير فقط</span><span><i class="ld sv-h"></i>الخزامى فقط</span><span><i class="ld sv-b"></i>تصوير + الخزامى</span></div>`;
const badge = (b, k) => { const c = n => n ? ` <small>· ${esc(n)}</small>` : '';
  const S = `<i class="c">${MK} تصوير${c(b.photographers && b.photographers + ' مصور')}</i>`, H = `<i class="k">${MZ} الخزامى${c(b.servers && b.servers + ' مقهوي')}</i>`;
  return k === 's' ? S : k === 'h' ? H : S + H; };
function waLink(b, isNew) {
  const d = parse(b.date), svc = { s: 'تصوير (استوديو كاف)', h: 'ضيافة (الخزامى)', b: 'تصوير + ضيافة الخزامى' }[svcOf(b)];
  const L = [isNew ? '📅 *حجز جديد*' : '✏️ *تحديث حجز*', '', '👤 العميل: ' + b.client, '🗓 التاريخ: ' + fDay.format(d) + ' (' + fHij.format(d) + ')'];
  if (b.time) L.push('⏰ الوقت: ' + fTime(b.time));
  L.push('🎉 المناسبة: ' + b.type); if (b.venue) L.push('📍 المكان: ' + b.venue);
  L.push('✨ الخدمة: ' + svc);
  if (b.studio && b.photographers) L.push('📷 عدد المصورين: ' + b.photographers);
  if (b.hosp && b.servers) L.push('☕ عدد المقهوين: ' + b.servers);
  L.push('📌 الحالة: ' + b.status); if (b.notes) L.push('📝 ملاحظات: ' + b.notes);
  L.push('', '🔗 ' + location.origin + location.pathname);
  return 'https://wa.me/?text=' + encodeURIComponent(L.join('\n'));
}
$('waGo').addEventListener('click', () => setTimeout(() => close($('dlgWa')), 300));

// ---------- صورة الحجز (JPG) ----------
const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
function wrapText(x, t, w) { const out = []; for (const para of String(t).split('\n')) { let line = ''; for (const wd of para.split(/\s+/)) { const tr = line ? line + ' ' + wd : wd; if (x.measureText(tr).width > w && line) { out.push(line); line = wd; } else line = tr; } out.push(line); } return out.slice(0, 8); }
async function bookingImage(b, isNew) {
  const AR = '"IBM Plex Sans Arabic", system-ui, sans-serif';
  await Promise.all(['700 40px "IBM Plex Sans Arabic"', '500 40px "IBM Plex Sans Arabic"', '800 40px Tajawal'].map(f => document.fonts.load(f).catch(() => { })));
  const [lk, lz] = await Promise.all([loadImg('logo-kaf-white.png'), loadImg('logo-khuzama-white.png')]);
  const W = 1080, P = 70, d = parse(b.date), k = svcOf(b);
  const rows = [['التاريخ', fDay.format(d)], ['بالهجري', fHij.format(d)], ['الوقت', fTime(b.time)], ['المناسبة', b.type], ['المكان', b.venue], ['جوال العميل', b.phone ? '\u2066' + b.phone + '\u2069' : ''],
    ['الخدمة', { s: 'تصوير · استوديو كاف', h: 'ضيافة · الخزامى', b: 'تصوير + ضيافة الخزامى' }[k]],
    b.studio && ['عدد المصورين', b.photographers], b.hosp && ['عدد المقهوين', b.servers], ['الحالة', b.status]].filter(r => r && r[1]);
  const c = document.createElement('canvas'), x = c.getContext('2d');
  x.font = '500 32px ' + AR; const notes = b.notes ? wrapText(x, b.notes, W - 2 * P - 60) : [];
  const RH = 86, top = 520, nh = notes.length ? 80 + notes.length * 48 + 30 : 0;
  c.width = W; c.height = top + rows.length * RH + nh + 170;
  x.direction = 'rtl'; x.textBaseline = 'middle';
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, c.height);
  x.fillStyle = '#9e80a8'; x.fillRect(0, 0, W, 330);
  const kh = 120, kw = lk ? lk.width / lk.height * kh : 0, zh = 150, zw = lz ? lz.width / lz.height * zh : 0, gap = 70, tw = kw + zw + gap;
  let lx = (W + tw) / 2; if (lk) x.drawImage(lk, lx - kw, 40 + (zh - kh) / 2, kw, kh); lx -= kw + gap;
  x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(lx + gap / 2 - 1, 55, 2, 120); if (lz) x.drawImage(lz, lx - zw, 40, zw, zh);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '800 60px Tajawal, ' + AR; x.fillText(isNew ? 'حجز جديد' : 'تحديث حجز', W / 2, 262);
  x.fillStyle = '#4a3a52'; x.fillRect(0, 330, W, 150);
  x.fillStyle = '#fff'; x.font = '700 54px ' + AR; x.fillText(b.client, W / 2, 405, W - 2 * P);
  let y = top;
  rows.forEach(([l, v], i) => {
    if (i % 2 === 0) { x.fillStyle = '#f6f1f8'; x.beginPath(); x.roundRect(P - 20, y, W - 2 * P + 40, RH, 18); x.fill(); }
    x.textAlign = 'right'; x.fillStyle = '#7a6b80'; x.font = '500 32px ' + AR; x.fillText(l, W - P, y + RH / 2);
    x.fillStyle = l === 'الخدمة' ? (k === 'h' ? '#7b55c4' : '#4a3a52') : '#241c28'; x.font = '700 36px ' + AR; x.fillText(v, W - P - 270, y + RH / 2, W - 2 * P - 280);
    y += RH; });
  if (notes.length) { y += 30; x.textAlign = 'right'; x.fillStyle = '#7a6b80'; x.font = '500 32px ' + AR; x.fillText('ملاحظات', W - P, y + 20); y += 62;
    x.fillStyle = '#241c28'; x.font = '500 32px ' + AR; notes.forEach(t => { x.fillText(t, W - P, y); y += 48; }); }
  y = c.height - 110; x.fillStyle = '#e6dcea'; x.fillRect(P, y, W - 2 * P, 2);
  x.textAlign = 'center'; x.fillStyle = '#7a6b80'; x.font = '500 28px ' + AR;
  x.fillText('حجوزات كاف والخزامى  ·  رقم الحجز ' + String(b.id || '').slice(0, 6).toUpperCase(), W / 2, y + 55);
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
}
let waBlob = null, waB = null;
function openShare(b, isNew, title) {
  waB = b; waBlob = null; $('waTitle').textContent = title; $('waGo').href = waLink(b, isNew);
  $('waPrev').hidden = true; $('waWait').hidden = false; $('waImg').disabled = true;
  $('dlgWa').showModal();
  bookingImage(b, isNew).then(bl => { if (waB !== b) return; waBlob = bl; $('waPrev').src = URL.createObjectURL(bl); $('waPrev').hidden = false; $('waWait').hidden = true; $('waImg').disabled = false; })
    .catch(e => { console.error(e); $('waWait').textContent = 'تعذّر تجهيز الصورة، استخدم «نص فقط».'; });
}
$('waImg').addEventListener('click', async () => {
  if (!waBlob) return;
  const name = 'KAF-booking-' + waB.date + '.jpg', f = new File([waBlob], name, { type: 'image/jpeg' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f] }); close($('dlgWa')); } catch (e) { if (e.name !== 'AbortError') toast('تعذّرت المشاركة'); }
    return;
  }
  const l = document.createElement('a'); l.href = URL.createObjectURL(waBlob); l.download = name; document.body.append(l); l.click(); l.remove();
  toast('تم تحميل الصورة، أرسلها للقروب من واتساب');
});
const svcOf = b => b.studio && b.hosp ? 'b' : b.hosp ? 'h' : 's';

// ---------- Firebase ----------
const app = fb.initializeApp(firebaseConfig);
const auth = fb.getAuth(app);
const db = fb.getFirestore(app);
if (location.hostname === 'localhost' && new URLSearchParams(location.search).has('emu')) {
  fb.connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  fb.connectFirestoreEmulator(db, 'localhost', 8080);
}

// ---------- State ----------
let bookings = new Map(), priv = new Map(), members = new Map(), loaded = false;
let me = null; // {email, name, role:'admin'|'editor'} when an approved member
let unPriv = null, unMem = null, unMoney = null, money$ = new Map();
const canMoney = id => me && (me.role === 'admin' || !id || money$.get(id)?.by === me.email);
let view = 'list', q = '', calMonth = new Date(), selDay = today(), editing = null, viewing = null, askFn = null;
try { const v = localStorage.getItem('kv'); if (v && v !== 'team') view = v; } catch { }

const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2800); };
const close = d => { try { d.close(); } catch { } };
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => close(b.closest('dialog'))));
const ask = (txt, ok, fn) => { $('askTxt').textContent = txt; $('askOk').textContent = ok; askFn = fn; $('dlgAsk').showModal(); };
$('askOk').addEventListener('click', async () => { close($('dlgAsk')); if (askFn) await askFn(); });

// ---------- Render ----------
const pass = b => !q || [b.client, b.venue, b.type, b.notes, priv.get(b.id)?.phone].join(' ').toLowerCase().includes(q.toLowerCase());
const sorted = () => [...bookings.values()].filter(b => b.date).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));

function card(b) {
  const d = parse(b.date);
  const k = svcOf(b);
  return `<button type="button" class="bk sv-${k}${b.status === 'ملغي' ? ' cancel' : ''}" data-id="${esc(b.id)}">
  <div class="dt"><b>${d.getDate()}</b><span>${esc(fMon.format(d))}</span></div>
  <div><h3>${esc(b.client)}</h3>
  <div class="meta">${esc([b.type, fTime(b.time), b.venue].filter(Boolean).join(' · '))}</div>
  <span class="sv">${badge(b, k)}</span> <span class="tag st-${esc(b.status)}">${esc(b.status)}</span></div>
  <span class="arr" aria-hidden="true">‹</span></button>`;
}
function grouped(arr, emptyTxt) {
  if (!arr.length) return `<p class="empty">${emptyTxt}</p>`;
  let out = '', cur = ''; const t = today();
  for (const b of arr) {
    if (b.date !== cur) { if (cur) out += '</div>'; cur = b.date; const d = parse(b.date); out += `<div class="day${b.date === t ? ' today' : ''}">${b.date === t ? 'اليوم · ' : ''}${esc(fDay.format(d))}<small>${esc(fHij.format(d))}</small></div><div class="list">`; }
    out += card(b);
  }
  return out + '</div>';
}
function renderCal() {
  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  const first = new Date(y, m, 1), start = new Date(y, m, 1 - ((first.getDay() + 1) % 7));
  const by = {}; for (const b of sorted()) if (pass(b) && b.status !== 'ملغي') (by[b.date] = by[b.date] || []).push(svcOf(b));
  let h = `<div class="calhead"><button class="nb" type="button" id="cPrev" aria-label="الشهر السابق">›</button><h2>${esc(fMY.format(first))}</h2><button class="nb" type="button" id="cToday">اليوم</button><button class="nb" type="button" id="cNext" aria-label="الشهر التالي">‹</button></div><div class="cal">`;
  for (let i = 0; i < 7; i++) { const d = new Date(start); d.setDate(start.getDate() + i); h += `<div class="wd">${esc(fWd.format(d))}</div>`; }
  const t = today();
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const k = ymd(d), l = by[k] || [], n = l.length;
    h += `<button type="button" class="cell${d.getMonth() !== m ? ' out' : ''}${k === t ? ' now' : ''}${k === selDay ? ' sel' : ''}" data-day="${k}" aria-label="${esc(fDay.format(d))}، ${n} حجز"><b>${d.getDate()}</b><span class="dots">${l.map(x => `<i class="ld sv-${x}"></i>`).join('')}</span></button>`;
  }
  h += '</div>' + LEGEND;
  return h + grouped(sorted().filter(b => b.date === selDay && pass(b)), 'لا توجد حجوزات في ' + esc(fDay.format(parse(selDay))));
}
function renderTeam() {
  if (!me || me.role !== 'admin') return '<p class="empty">هذه الصفحة للمدير فقط</p>';
  const arr = [...members.entries()].sort((a, b) => (a[1].name || a[0]).localeCompare(b[1].name || b[0]));
  let h = `<div class="info">أضف إيميل العضو هنا، ثم أرسل له رابط الموقع. يدخل بزر «دخول الأعضاء» بحساب Google إذا كان إيميله Gmail، أو ينشئ كلمة مرور لإيميله.</div>
  <form class="addm" id="mForm">
   <label>إيميل العضو<input id="mEmail" type="email" dir="ltr" required></label>
   <label>الاسم<input id="mName"></label>
   <label>الصلاحية<select id="mRole"><option value="editor">عضو (يضيف ويعدّل)</option><option value="admin">مدير (يدير الأعضاء)</option></select></label>
   <button class="btn p" type="submit">إضافة</button>
  </form>`;
  h += `<p class="note" style="margin-bottom:10px">نصيحة: أضف إيميلك أنت كذلك مع اسمك، عشان يظهر اسمك في «آخر تعديل».</p><div class="list">`;
  h += arr.map(([e, m]) => `<div class="mem"><div><b>${esc(m.name || e)}</b><small>${esc(e)}</small></div><span class="tag">${m.role === 'admin' ? 'مدير' : 'عضو'}</span><button class="btn d" type="button" data-rm="${esc(e)}" style="margin:0">إزالة</button></div>`).join('');
  return h + '</div>';
}
let authReady = false, unBk = null;
const LOCK = `<div class="lock"><div class="dlogos"><img src="mark-kaf.png" alt="كاف"><img src="mark-khuzama.png" alt="الخزامى"></div><b>الحجوزات للأعضاء فقط</b><p>سجّل دخولك بالحساب المضاف من الإدارة لعرض الحجوزات.</p><button class="btn p" type="button" id="lockGo">دخول الأعضاء</button></div>`;
function render() {
  document.body.classList.toggle('locked', !me);
  if (!me) { $('stW').textContent = $('stU').textContent = '–'; $('view').innerHTML = authReady ? LOCK : '<p class="empty">جارٍ التحميل…</p>'; const g = $('lockGo'); if (g) g.onclick = openLogin; return; }
  document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-selected', t.dataset.v === view));
  $('q').hidden = view === 'team';
  const t = today(), all = sorted();
  const wk = new Date(); wk.setDate(wk.getDate() + 7); const wkS = ymd(wk);
  const live = all.filter(b => b.status !== 'ملغي' && b.date >= t);
  $('stW').textContent = loaded ? live.filter(b => b.date < wkS).length : '–';
  $('stU').textContent = loaded ? live.length : '–';
  if (view === 'team') { $('view').innerHTML = renderTeam(); return; }
  if (!loaded) return;
  let h;
  if (view === 'list') h = (bookings.size ? LEGEND : '') + grouped(all.filter(b => b.date >= t && pass(b)), bookings.size ? 'لا توجد حجوزات قادمة' : 'لا توجد حجوزات بعد.');
  else if (view === 'past') h = grouped(all.filter(b => b.date < t && pass(b)).reverse(), 'لا توجد حجوزات سابقة');
  else h = renderCal();
  $('view').innerHTML = h;
}

$('view').addEventListener('click', e => {
  const c = e.target.closest('[data-id]'); if (c) return openView(c.dataset.id);
  const d = e.target.closest('[data-day]');
  if (d) { selDay = d.dataset.day; const p = parse(selDay); if (p.getMonth() !== calMonth.getMonth() || p.getFullYear() !== calMonth.getFullYear()) calMonth = new Date(p.getFullYear(), p.getMonth(), 1); return render(); }
  const rm = e.target.closest('[data-rm]');
  if (rm) { const em = rm.dataset.rm; return ask('إزالة ' + em + ' من الأعضاء؟ لن يستطيع إضافة أو تعديل الحجوزات.', 'نعم، أزل', async () => { try { await fb.deleteDoc(fb.doc(db, 'members', em)); toast('تمت الإزالة'); } catch { toast('تعذّرت الإزالة'); } }); }
  const id = e.target.closest('button')?.id;
  if (id === 'cPrev') { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1); render(); }
  if (id === 'cNext') { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1); render(); }
  if (id === 'cToday') { calMonth = new Date(); selDay = today(); render(); }
});
$('view').addEventListener('submit', async e => {
  if (e.target.id !== 'mForm') return;
  e.preventDefault();
  const em = $('mEmail').value.trim().toLowerCase(); if (!em) return;
  try { await fb.setDoc(fb.doc(db, 'members', em), { name: $('mName').value.trim(), role: $('mRole').value, addedAt: Date.now() }); toast('تمت إضافة ' + em); e.target.reset(); }
  catch { toast('تعذّرت الإضافة'); }
});
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => { view = t.dataset.v; try { localStorage.setItem('kv', view); } catch { } render(); }));
$('q').addEventListener('input', e => { q = e.target.value.trim(); render(); });

// ---------- Booking details ----------
function openView(id) {
  const b = bookings.get(id); if (!b) return; viewing = id;
  const d = parse(b.date), s = SVC[svcOf(b)], p = priv.get(id) || {};
  $('vTitle').textContent = b.client;
  const kv = (k, v) => v || v === 0 ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : '';
  let h = `<div class="svcbig sv-${svcOf(b)}"><span class="ic">${s.ic}</span><div><b>${s.t}</b><span>${s.d}</span></div></div>`;
  h += `<dl class="kv">${kv('التاريخ', fDay.format(d))}${kv('بالهجري', fHij.format(d))}${kv('الوقت', fTime(b.time))}${kv('المناسبة', b.type)}${kv('المكان', b.venue)}${kv('الحالة', b.status)}${b.studio ? kv('عدد المصورين', b.photographers) : ''}${b.hosp ? kv('عدد المقهوين', b.servers) : ''}${me ? kv('جوال العميل', p.phone) : ''}${kv('ملاحظات', b.notes)}</dl>`;
  const m = money$.get(id) || {};
  if (me && (m.total || m.deposit)) { const p = m; const t = num(p.total), dp = num(p.deposit) || 0, r = t === null ? null : Math.max(t - dp, 0);
    h += `<div class="pay"><div><span>الإجمالي</span><b>${esc(money(p.total) || '—')}</b></div><div><span>العربون</span><b>${esc(money(p.deposit) || '—')}</b></div><div class="${r ? 'due' : 'ok'}"><span>المتبقي</span><b>${r === null ? '—' : esc(r ? money(r) : 'مدفوع بالكامل ✓')}</b></div></div>`; }
  if (b.updatedBy) h += `<p class="note">آخر تعديل: <bdi>${esc(b.updatedBy)}</bdi>${b.updatedAt ? ' · <bdi>' + esc(new Date(b.updatedAt).toLocaleString('ar-SA-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' })) + '</bdi>' : ''}</p>`;
  $('vBody').innerHTML = h;
  $('vActs').hidden = !me;
  if (!$('dlgView').open) $('dlgView').showModal();
}
$('vWa').addEventListener('click', () => { const b = bookings.get(viewing); if (b) { close($('dlgView')); openShare({ ...b, phone: priv.get(viewing)?.phone || '' }, false, 'إرسال الحجز للقروب'); } });
$('vEdit').addEventListener('click', () => { close($('dlgView')); openForm(viewing); });
$('vDel').addEventListener('click', () => {
  const b = bookings.get(viewing), id = viewing;
  ask('حذف حجز ' + b.client + ' بتاريخ ' + fDay.format(parse(b.date)) + '؟ لا يمكن التراجع.', 'نعم، احذف', async () => {
    try { const w = fb.writeBatch(db); w.delete(fb.doc(db, 'bookings', id)); w.delete(fb.doc(db, 'private', id)); w.delete(fb.doc(db, 'money', id)); await w.commit(); close($('dlgView')); toast('تم حذف الحجز'); }
    catch { toast('تعذّر الحذف'); }
  });
});

// ---------- Booking form ----------
const F = { Client: 'client', Date: 'date', Time: 'time', Type: 'type', Status: 'status', Venue: 'venue', Photog: 'photographers', Servers: 'servers', Notes: 'notes' };
const curSvc = () => document.querySelector('input[name=svc]:checked')?.value;
const syncSvc = () => { const v = curSvc(); $('sWrap').hidden = !v || v === 'h'; $('hWrap').hidden = !v || v === 's'; };
const num = v => { const n = parseFloat(v); return isNaN(n) ? null : n; };
function syncRest() { const t = num($('fTotal').value), d = num($('fDeposit').value); $('fRest').textContent = t === null ? '—' : money(Math.max(t - (d || 0), 0)); }
$('fTotal').addEventListener('input', syncRest); $('fDeposit').addEventListener('input', syncRest);
document.querySelectorAll('input[name=svc]').forEach(r => r.addEventListener('change', syncSvc));
$('fDate').addEventListener('change', clash);
function clash() {
  const d = $('fDate').value; const o = [...bookings.values()].filter(b => b.date === d && b.id !== editing && b.status !== 'ملغي');
  $('fClash').textContent = o.length ? 'تنبيه: يوجد في هذا اليوم ' + o.length + ' حجز آخر (' + o.map(b => b.client).join('، ') + ')' : '';
}
function openForm(id) {
  if (!me) return openLogin();
  editing = id || null;
  const b = id ? bookings.get(id) : { date: selDay >= today() ? selDay : today(), type: 'زواج', status: 'مبدئي' };
  const p = (id && priv.get(id)) || {};
  $('fTitle').textContent = id ? 'تعديل الحجز' : 'حجز جديد';
  for (const f in F) $('f' + f).value = b[F[f]] ?? '';
  $('fPhone').value = p.phone ?? ''; const m = (id && money$.get(id)) || {}; $('fTotal').value = m.total ?? ''; $('fDeposit').value = m.deposit ?? ''; syncRest(); $('mWrap').hidden = !canMoney(id);
  document.querySelectorAll('input[name=svc]').forEach(r => r.checked = false);
  if (id) $('svc' + svcOf(b).toUpperCase()).checked = true;
  syncSvc(); clash();
  $('dlgForm').showModal();
}
$('addBtn').addEventListener('click', () => openForm());
$('bkForm').addEventListener('submit', async e => {
  e.preventDefault();
  const sv = curSvc(); if (!sv) return toast('اختر الخدمة: تصوير أو الخزامى أو كلاهما');
  const id = editing || (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const b = {}; for (const f in F) b[F[f]] = $('f' + f).value.trim();
  b.studio = sv !== 'h'; b.hosp = sv !== 's'; if (!b.hosp) b.servers = ''; if (!b.studio) b.photographers = '';
  b.updatedBy = me.name; b.updatedAt = Date.now();
  $('fSave').disabled = true;
  try {
    const w = fb.writeBatch(db);
    w.set(fb.doc(db, 'bookings', id), b);
    w.set(fb.doc(db, 'private', id), { phone: $('fPhone').value.trim() });
    if (canMoney(editing)) w.set(fb.doc(db, 'money', id), { total: $('fTotal').value.trim(), deposit: $('fDeposit').value.trim(), by: (editing && money$.get(editing)?.by) || me.email });
    await w.commit();
    const isNew = !editing, phone = $('fPhone').value.trim(); close($('dlgForm')); $('bkForm').reset(); editing = null; selDay = b.date; openShare({ ...b, id, phone }, isNew, isNew ? 'تم حفظ الحجز الجديد ✓' : 'تم حفظ التعديل ✓');
  } catch (err) { console.error(err); toast('تعذّر الحفظ. تأكد من الإنترنت ومن صلاحيتك.'); }
  $('fSave').disabled = false;
});

// ---------- Login ----------
let signup = false;
const AERR = {
  'auth/invalid-credential': 'الإيميل أو كلمة المرور غير صحيحة', 'auth/wrong-password': 'كلمة المرور غير صحيحة', 'auth/user-not-found': 'لا يوجد حساب بهذا الإيميل. اضغط «أول مرة؟»',
  'auth/email-already-in-use': 'هذا الإيميل له كلمة مرور من قبل. ادخل بها أو اضغط «نسيت كلمة المرور»', 'auth/weak-password': 'كلمة المرور قصيرة (6 أحرف على الأقل)',
  'auth/invalid-email': 'الإيميل غير صحيح', 'auth/too-many-requests': 'محاولات كثيرة، حاول بعد قليل', 'auth/popup-closed-by-user': 'تم إغلاق نافذة Google', 'auth/network-request-failed': 'لا يوجد اتصال بالإنترنت'
};
const aerr = e => AERR[e?.code] || 'حدث خطأ، حاول مرة ثانية';
function setMode(s) {
  signup = s; $('lTitle').textContent = s ? 'إنشاء كلمة مرور' : 'دخول الأعضاء'; $('lGo').textContent = s ? 'إنشاء' : 'دخول';
  $('lMode').textContent = s ? 'عندي كلمة مرور، أريد الدخول' : 'أول مرة؟ أنشئ كلمة مرور لإيميلك';
  $('lPass').autocomplete = s ? 'new-password' : 'current-password'; $('lErr').textContent = '';
}
function openLogin() { setMode(false); $('dlgLogin').showModal(); }
$('lMode').addEventListener('click', () => setMode(!signup));
$('lReset').addEventListener('click', async () => {
  const em = $('lEmail').value.trim(); if (!em) { $('lErr').textContent = 'اكتب إيميلك أولاً'; return; }
  try { await fb.sendPasswordResetEmail(auth, em); $('lErr').textContent = ''; toast('أرسلنا رابط تغيير كلمة المرور إلى إيميلك'); } catch (e) { $('lErr').textContent = aerr(e); }
});
$('gBtn').addEventListener('click', async () => {
  const p = new fb.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  try { await fb.signInWithPopup(auth, p); close($('dlgLogin')); }
  catch (e) { if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/operation-not-supported-in-this-environment') { try { await fb.signInWithRedirect(auth, p); } catch (e2) { $('lErr').textContent = aerr(e2); } } else $('lErr').textContent = aerr(e); }
});
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault(); $('lErr').textContent = ''; $('lGo').disabled = true;
  const em = $('lEmail').value.trim(), pw = $('lPass').value;
  try {
    if (signup) { const c = await fb.createUserWithEmailAndPassword(auth, em, pw); await fb.sendEmailVerification(c.user); }
    else await fb.signInWithEmailAndPassword(auth, em, pw);
    close($('dlgLogin')); $('loginForm').reset();
  } catch (err) { $('lErr').textContent = aerr(err); }
  $('lGo').disabled = false;
});
$('meBtn').addEventListener('click', () => {
  if (!auth.currentUser) return openLogin();
  ask('تسجيل الخروج من ' + auth.currentUser.email + '؟', 'خروج', async () => { await fb.signOut(auth); toast('تم تسجيل الخروج'); });
});

// ---------- Auth state ----------
// نقل المبالغ القديمة من «private» إلى «money» (مرة واحدة، يقوم بها المدير)
async function migrateMoney(email) {
  try {
    const s = await fb.getDocs(fb.collection(db, 'private')); const w = fb.writeBatch(db); let n = 0;
    for (const d of s.docs) { const v = d.data(); if (!('total' in v) && !('deposit' in v)) continue;
      w.set(fb.doc(db, 'money', d.id), { total: v.total ?? '', deposit: v.deposit ?? '', by: email }); w.set(fb.doc(db, 'private', d.id), { phone: v.phone ?? '' }); n++; }
    if (n) await w.commit();
  } catch (e) { console.error(e); }
}
function setWarn(html) { $('warn').innerHTML = html; }
function stopMember() { unBk?.(); unBk = null; bookings = new Map(); loaded = false; if ($('dlgView').open) close($('dlgView')); unPriv?.(); unMem?.(); unMoney?.(); unPriv = unMem = unMoney = null; priv = new Map(); members = new Map(); money$ = new Map(); }
function applyMe() {
  $('addBtn').hidden = !me; $('teamTab').hidden = !(me && me.role === 'admin');
  if (!me && view === 'team') view = 'list';
  render();
}
fb.onAuthStateChanged(auth, async u => {
  stopMember(); me = null; setWarn(''); authReady = true;
  if (!u) { $('meBtn').textContent = 'دخول الأعضاء'; applyMe(); return; }
  const email = (u.email || '').toLowerCase();
  $('meBtn').textContent = (u.displayName || email.split('@')[0]) + ' · خروج';
  if (!u.emailVerified) {
    setWarn(`<div class="warn">أرسلنا رابط تفعيل إلى <b dir="ltr">${esc(email)}</b>. افتح إيميلك واضغط الرابط (تفقّد مجلد الرسائل غير المرغوبة)، ثم اضغط «فعّلت».<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn p" type="button" id="wDone">فعّلت</button><button class="btn" type="button" id="wResend">أرسل الرابط مرة ثانية</button></div></div>`);
    $('wDone').onclick = async () => { await u.reload(); if (auth.currentUser.emailVerified) { await u.getIdToken(true); location.reload(); } else toast('لم يتم التفعيل بعد'); };
    $('wResend').onclick = async () => { try { await fb.sendEmailVerification(u); toast('تم الإرسال'); } catch (e) { toast(aerr(e)); } };
    applyMe(); return;
  }
  let role = null, name = '';
  try { const s = await fb.getDoc(fb.doc(db, 'members', email)); if (s.exists()) { const d = s.data(); role = d.role || 'editor'; name = d.name || ''; } } catch { }
  try { await fb.getDocs(fb.collection(db, 'members')); role = 'admin'; name = name || 'المدير'; } catch { }
  if (!role) {
    setWarn(`<div class="warn">إيميلك <b dir="ltr">${esc(email)}</b> غير مضاف كعضو. تقدر تشوف الحجوزات، ولإضافة الحجوزات اطلب من المدير إضافة إيميلك.</div>`);
    applyMe(); return;
  }
  me = { email, role, name: name || email.split('@')[0] };
  $('meBtn').textContent = me.name + ' · خروج';
  subBookings();
  unPriv = fb.onSnapshot(fb.collection(db, 'private'), s => { priv = new Map(s.docs.map(d => [d.id, d.data()])); if (viewing && $('dlgView').open) openView(viewing); }, () => { });
  const mq = role === 'admin' ? fb.collection(db, 'money') : fb.query(fb.collection(db, 'money'), fb.where('by', '==', email));
  unMoney = fb.onSnapshot(mq, s => { money$ = new Map(s.docs.map(d => [d.id, d.data()])); if (viewing && $('dlgView').open) openView(viewing); }, () => { });
  if (role === 'admin') migrateMoney(email);
  if (role === 'admin') unMem = fb.onSnapshot(fb.collection(db, 'members'), s => { members = new Map(s.docs.map(d => [d.id, d.data()])); if (view === 'team') render(); }, () => { });
  applyMe();
});

// ---------- Public bookings ----------
function subBookings() {
const tm = setTimeout(() => { if (!loaded) $('view').innerHTML = '<p class="empty">تأخر الاتصال… تأكد من الإنترنت ثم حدّث الصفحة.</p>'; }, 12000);
unBk = fb.onSnapshot(fb.collection(db, 'bookings'), s => {
  clearTimeout(tm); bookings = new Map(s.docs.map(d => [d.id, { ...d.data(), id: d.id }])); loaded = true; render();
  if (viewing && $('dlgView').open && bookings.has(viewing)) openView(viewing);
}, err => { clearTimeout(tm); console.error(err); $('view').innerHTML = '<p class="empty">تعذّر تحميل الحجوزات. تأكد من إعداد الموقع.</p>'; });
}
render();
