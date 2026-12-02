'use strict';
/* Samudhram app: data, fee rules, messages, backup. No student data is stored in these files. */
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DOWFULL = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n) => String(n).padStart(2, '0');
const isoDate = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const todayISO = () => isoDate(new Date());
const wdOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return DOW[(new Date(y, m - 1, d).getDay() + 6) % 7]; };
const fmtD = (iso) => { const [y, m, d] = iso.split('-').map(Number); return wdOf(iso) + ' ' + d + ' ' + MONTHS[m - 1].slice(0, 3); };
const mkOf = (iso) => iso.slice(0, 7);
const mkLabel = (k) => { const [y, m] = k.split('-').map(Number); return MONTHS[m - 1] + ' ' + y; };
const mkAdd = (k, n) => { let [y, m] = k.split('-').map(Number); m += n; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return y + '-' + pad(m); };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const toN = (v) => parseInt(String(v == null ? '' : v).replace(/[^0-9]/g, ''), 10) || 0;
const uid = (p) => p + Math.random().toString(36).slice(2, 7) + Date.now().toString(36).slice(-3);
const normPhone = (p) => { let d = String(p || '').replace(/[^0-9]/g, ''); if (d.length === 11 && d[0] === '0') d = d.slice(1); if (d.length === 10) d = '91' + d; return d; };

/* ---------- storage ---------- */
const KEY = 'samudhram.data.v1';
const DEFAULT_TYPES = ['Beginner', 'Intermediate', 'Advanced', 'Online', 'Freelance'];
function blank() {
  return { v: 1, updated: '', settings: { school: 'Samudhram', upi: '', payee: '', driveOn: false, lastBackup: '', clientId: '' },
    batches: [], types: [...DEFAULT_TYPES], students: [], leaves: [], abs: [], pay: {}, sc: {}, events: [] };
}
function load() {
  try { const t = localStorage.getItem(KEY); if (t) { const o = JSON.parse(t); const b = blank(); return { ...b, ...o, settings: { ...b.settings, ...(o.settings || {}) } }; } } catch (e) { /* ignore */ }
  return blank();
}
let D = load();
function persist() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { toast('Could not save on this phone. Free some space and back up now.'); } }
function touch() { D.updated = new Date().toISOString(); }

/* ---------- people and batches ---------- */
const activeSt = () => D.students.filter((s) => s.active !== false);
const stById = (id) => D.students.find((s) => s.id === id);
const batchById = (id) => D.batches.find((b) => b.id === id);
const bname = (id) => (batchById(id) || { name: '(removed batch)' }).name;
const stBatches = (s) => (s.batchIds || []).filter((id) => batchById(id));
const batchStudents = (bid) => activeSt().filter((s) => (s.batchIds || []).indexOf(bid) >= 0);
const fmtDays = (d) => DOW.filter((x) => (d || []).indexOf(x) >= 0).join(', ');
const batchWhen = (b) => [fmtDays(b.days), b.time].filter(Boolean).join(' · ') || 'No fixed day';
const famOf = (s) => { const p = normPhone(s.phone); return p ? activeSt().filter((x) => normPhone(x.phone) === p) : [s]; };

/* ---------- fee rules ---------- */
const cut = (fee, n) => Math.min(fee, Math.ceil(fee / 8) * n);
const rate = (f, k) => Math.ceil(f / Math.max(1, k));
const gross = (f, k, n) => (n === k ? f : rate(f, k) * n);
const hyFull = (h) => gross(h.gFee, h.gPkg, h.gN) + gross(h.sFee, h.sPkg, h.sN);
const mkHy = (fee) => ({ gFee: fee || 600, gPkg: 8, gN: 8, sFee: 2000, sPkg: 4, sN: 4, custom: 0 });
function hyParts(h, nb, sCancel) {
  const gc = Math.min(nb, h.gN), sc = Math.min(sCancel || 0, h.sN), gr = rate(h.gFee, h.gPkg), sr = rate(h.sFee, h.sPkg);
  return { gc, sc, gr, sr, g: gross(h.gFee, h.gPkg, h.gN) - gr * gc, so: gross(h.sFee, h.sPkg, h.sN) - sr * sc };
}
function cancelsFor(s, m) {
  const ids = s.batchIds || [];
  return D.leaves.filter((l) => mkOf(l.date) === m && ids.indexOf(l.batchId) >= 0).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
const absCount = (id, m) => D.abs.filter((a) => a.id === id && mkOf(a.date) === m).length;
const scOf = (id, m) => ((D.sc[m] || {})[id]) || 0;
function calc(s, m) {
  const c = cancelsFor(s, m), nb = c.length, h = s.hy;
  if (h && h.custom > 0) return { pay: h.custom, c, nb, custom: true, h };
  if (h) { const sCancel = scOf(s.id, m); const q = hyParts(h, nb, sCancel); return { pay: q.g + q.so, c, nb, h, q, sCancel }; }
  const fee = s.fee || 0;
  return { pay: fee - cut(fee, nb), c, nb, fee, cutAmt: cut(fee, nb) };
}
const feeFull = (s) => (s.hy ? (s.hy.custom > 0 ? s.hy.custom : hyFull(s.hy)) : (s.fee || 0));
const isPaid = (id, m) => !!(D.pay[m] && D.pay[m][id]);
function setPaid(ids, m, v) {
  D.pay[m] = D.pay[m] || {};
  ids.forEach((id) => { if (v) D.pay[m][id] = todayISO(); else delete D.pay[m][id]; });
}

/* ---------- messages ---------- */
const datesStr = (c) => (c.length ? ' on ' + c.map((x) => fmtD(x.date)).join(', ') : '');
function lineOf(s, m) {
  const r = calc(s, m), ab = absCount(s.id, m), nc = r.nb, held = Math.max(0, 8 - nc), d = datesStr(r.c);
  if (r.custom) return '• ' + s.name + (s.hy ? ' (solo + group)' : '') + '\n   Agreed total for this month: ' + inr(r.pay) + (ab ? '\n   Absent ' + ab + ' (fee unchanged)' : '');
  if (r.h) {
    const q = r.q;
    return '• ' + s.name + ' (solo + group)\n   Group: ' + (r.h.gN - q.gc) + ' of ' + r.h.gN + ' classes = ' + inr(q.g) + (q.gc ? ' (' + q.gc + ' cancelled by the school' + d + ', ' + inr(q.gr) + ' each)' : '') +
      '\n   Solo: ' + (r.h.sN - q.sc) + ' of ' + r.h.sN + ' classes = ' + inr(q.so) + (q.sc ? ' (' + q.sc + ' cancelled by the school, ' + inr(q.sr) + ' each)' : '') + '\n   Subtotal ' + inr(r.pay) + (ab ? '\n   Absent ' + ab + ' (fee unchanged)' : '');
  }
  return '• ' + s.name + ': ' + (nc ? inr(r.fee) + ' less ' + nc + ' cancelled class' + (nc > 1 ? 'es' : '') + d + ' (' + inr(r.cutAmt) + ') = ' + inr(r.pay) : inr(r.pay)) +
    '\n   Attended ' + Math.max(0, held - ab) + ' of ' + held + ' classes' + (ab ? ' (absent ' + ab + ', fee unchanged)' : '');
}
function payLink(total, who, m) {
  const st = D.settings;
  if (!st.upi) return '';
  const base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
  const q = 'pa=' + encodeURIComponent(st.upi) + '&pn=' + encodeURIComponent(st.payee || st.school) + '&am=' + total + '&tn=' + encodeURIComponent(mkLabel(m) + ' fee ' + who) + '&s=' + encodeURIComponent(st.school);
  return base + 'pay.html?' + q;
}
function famMessage(s, m) {
  const fam = famOf(s), total = fam.reduce((a, x) => a + calc(x, m).pay, 0);
  const link = payLink(total, fam.map((x) => x.name.split(' ')[0]).join(' & '), m);
  return 'Namaste! ' + mkLabel(m) + ' dance class fee.\n' + fam.map((x) => lineOf(x, m)).join('\n') + (fam.length > 1 ? '\nTotal to pay: ' + inr(total) : '\nAmount to pay: ' + inr(total)) +
    (link ? '\nPay by UPI: ' + link : (D.settings.upi ? '' : '')) + '\nThank you!';
}
function waLink(phone, text) { const p = normPhone(phone); return 'https://wa.me/' + (p ? p : '') + '?text=' + encodeURIComponent(text); }
function groupMessage(kind, val, m, withAmts) {
  const list = activeSt().filter((s) => (kind === 'b' ? (s.batchIds || []).indexOf(val) >= 0 : (val === '' ? !s.type : s.type === val)));
  const title = kind === 'b' ? bname(val) + ' batch' : (val || 'No type') + ' students';
  const anyC = list.some((s) => calc(s, m).nb > 0);
  const lines = list.map((s) => { const r = calc(s, m); return '• ' + s.name + (withAmts ? ': ' + inr(r.pay) + (r.nb ? ' (' + r.nb + ' cancelled' + datesStr(r.c) + ')' : '') : ''); }).join('\n');
  const note = anyC ? 'Each class cancelled by the teacher is taken off the fee (fee ÷ 8).' : 'No classes were cancelled this month.';
  const link = D.settings.upi ? '\nPay by UPI ID: ' + D.settings.upi : '';
  return 'Namaste! ' + mkLabel(m) + ' fees, ' + title + '.\n' + (withAmts ? lines + '\n' + note + link : note + '\nEach family will get their amount and pay link separately.') + '\nThank you!';
}

/* ---------- events ---------- */
const evFeeWho = (ev, f) => (f.who && f.who.length ? f.who : ev.people).filter((id) => stById(id));
const evPaidOf = (f, id) => Math.min(f.paid && f.paid[id] || 0, f.amount);
function evTotals() {
  let exp = 0, got = 0;
  D.events.forEach((ev) => (ev.fees || []).forEach((f) => evFeeWho(ev, f).forEach((id) => { exp += f.amount; got += evPaidOf(f, id); })));
  return { exp, got, pending: exp - got };
}
function addEventTag(evId, ids) {
  const ev = D.events.find((e) => e.id === evId); if (!ev) return 0;
  let n = 0; ids.forEach((id) => { if (ev.people.indexOf(id) < 0) { ev.people.push(id); n++; } }); return n;
}

/* ---------- csv ---------- */
function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
    else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
function batchFromSlot(name) {
  const m = name.match(/^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day\s*(.*)$/i);
  if (!m) return { name, days: [], time: '' };
  const day = DOWFULL[m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() + 'day'];
  let t = (m[2] || '').trim();
  if (t) t = t.replace(/\./g, ':') + ' pm';
  return { name, days: [day], time: t };
}
function importStudentsCSV(text) {
  const rows = parseCSV(text); if (rows.length < 2) return { err: 'That file has no students in it.' };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (pred) => head.findIndex(pred);
  const iName = col((h) => h === 'student' || h === 'name' || h === 'student name');
  const iPhone = col((h) => h.indexOf('whatsapp') >= 0 || h.indexOf('phone') >= 0 || h.indexOf('number') >= 0);
  const iClass = col((h) => h.indexOf('classes (') === 0 || h === 'batches' || h === 'batch');
  const iEv = col((h) => h.indexOf('event') >= 0);
  const iFee = col((h) => h.indexOf('fee') >= 0);
  const iType = col((h) => h === 'type' || h === 'student type');
  if (iName < 0) return { err: 'I could not find a Student (or Name) column.' };
  let added = 0, updated = 0, newB = 0, newE = 0, tags = 0;
  const ensureBatch = (nm) => {
    let b = D.batches.find((x) => x.name.toLowerCase() === nm.toLowerCase());
    if (!b) { b = { id: uid('b'), ...batchFromSlot(nm) }; D.batches.push(b); newB++; }
    return b.id;
  };
  const ensureEvent = (nm) => {
    let e = D.events.find((x) => x.name.toLowerCase() === nm.toLowerCase());
    if (!e) { e = { id: uid('e'), name: nm, date: '', people: [], tasks: [], fees: [] }; D.events.push(e); newE++; }
    return e;
  };
  rows.slice(1).forEach((r) => {
    const name = (r[iName] || '').trim(); if (!name) return;
    const phone = iPhone >= 0 ? (r[iPhone] || '').trim() : '';
    const batchIds = iClass >= 0 ? (r[iClass] || '').split(/\s\+\s|;|\|/).map((x) => x.trim()).filter(Boolean).map(ensureBatch) : [];
    const fee = iFee >= 0 ? toN(r[iFee]) : 0;
    const type = iType >= 0 ? (r[iType] || '').trim() : '';
    if (type && D.types.indexOf(type) < 0) D.types.push(type);
    let s = D.students.find((x) => x.name.toLowerCase() === name.toLowerCase() && normPhone(x.phone) === normPhone(phone));
    if (s) { updated++; if (batchIds.length) s.batchIds = Array.from(new Set([...(s.batchIds || []), ...batchIds])); if (fee) s.fee = fee; if (type) s.type = type; }
    else { s = { id: uid('s'), name, phone, batchIds, type, fee, active: true }; D.students.push(s); added++; }
    if (iEv >= 0) (r[iEv] || '').split(/\s;\s|;/).map((x) => x.trim()).filter(Boolean).forEach((en) => { const e = ensureEvent(en); if (e.people.indexOf(s.id) < 0) { e.people.push(s.id); tags++; } });
  });
  const di = (b) => (b.days && b.days.length ? DOW.indexOf(b.days[0]) : 99);
  D.batches.sort((x, y) => di(x) - di(y) || x.name.localeCompare(y.name));
  return { added, updated, newB, newE, tags };
}

/* ---------- backup file ---------- */
function backupJSON() { return JSON.stringify(D); }
function validBackup(o) { return o && typeof o === 'object' && Array.isArray(o.students) && Array.isArray(o.batches); }
function applyBackup(o) { const b = blank(); D = { ...b, ...o, settings: { ...b.settings, ...(o.settings || {}), clientId: (o.settings && o.settings.clientId) || D.settings.clientId } }; persist(); }

/* ---------- Google Drive backup (folder and file have fixed names so any device finds them) ---------- */
const DRIVE_FOLDER = 'Samudhram App Data', DRIVE_FILE = 'samudhram-data.json';
const Drive = {
  token: null, exp: 0, status: '', busy: false, timer: null, synced: false,
  clientId() { return (window.SAMUDHRAM_CONFIG && window.SAMUDHRAM_CONFIG.googleClientId) || D.settings.clientId || ''; },
  hasToken() { return this.token && Date.now() < this.exp - 60000; },
  loadGIS() {
    return new Promise((res, rej) => {
      if (window.google && google.accounts && google.accounts.oauth2) return res();
      const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.onload = () => res(); sc.onerror = () => rej(new Error('Could not reach Google. Check the internet.'));
      document.head.appendChild(sc);
    });
  },
  async auth(interactive) {
    if (this.hasToken()) return this.token;
    const cid = this.clientId(); if (!cid) throw new Error('Google is not set up yet. Add the Google client ID in Settings.');
    await this.loadGIS();
    return new Promise((res, rej) => {
      const tc = google.accounts.oauth2.initTokenClient({ client_id: cid, scope: 'https://www.googleapis.com/auth/drive.file',
        callback: (r) => { if (r.error) return rej(new Error(r.error === 'access_denied' ? 'Google access was not allowed.' : 'Google sign-in did not finish (' + r.error + ').')); this.token = r.access_token; this.exp = Date.now() + (r.expires_in || 3600) * 1000; try { sessionStorage.setItem('gtok', JSON.stringify({ t: this.token, e: this.exp })); } catch (e) { /* ignore */ } res(this.token); },
        error_callback: (e) => rej(new Error('Google sign-in was closed.')) });
      tc.requestAccessToken({ prompt: interactive ? '' : 'none' });
    });
  },
  restoreToken() { try { const o = JSON.parse(sessionStorage.getItem('gtok') || 'null'); if (o && o.e > Date.now() + 60000) { this.token = o.t; this.exp = o.e; } } catch (e) { /* ignore */ } },
  async api(path, opt) {
    const r = await fetch(path, { ...opt, headers: { Authorization: 'Bearer ' + this.token, ...((opt && opt.headers) || {}) } });
    if (r.status === 401) { this.token = null; throw new Error('Google sign-in expired. Tap Back up to sign in again.'); }
    if (!r.ok) throw new Error('Google Drive said: ' + r.status);
    return r;
  },
  async folderId(create) {
    const q = encodeURIComponent("name='" + DRIVE_FOLDER + "' and mimeType='application/vnd.google-apps.folder' and trashed=false");
    const j = await (await this.api('https://www.googleapis.com/drive/v3/files?q=' + q + '&fields=files(id,name)')).json();
    if (j.files && j.files.length) return j.files[0].id;
    if (!create) return null;
    const c = await (await this.api('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: DRIVE_FOLDER, mimeType: 'application/vnd.google-apps.folder' }) })).json();
    return c.id;
  },
  async findFile(folder) {
    const q = encodeURIComponent("name='" + DRIVE_FILE + "' and '" + folder + "' in parents and trashed=false");
    const j = await (await this.api('https://www.googleapis.com/drive/v3/files?q=' + q + '&orderBy=modifiedTime desc&fields=files(id,modifiedTime)')).json();
    return j.files && j.files[0] ? j.files[0] : null;
  },
  async upload(folder, file) {
    const body = backupJSON();
    if (file) await this.api('https://www.googleapis.com/upload/drive/v3/files/' + file.id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
    else {
      const bnd = 'sdm' + Date.now(), meta = JSON.stringify({ name: DRIVE_FILE, parents: [folder], mimeType: 'application/json' });
      await this.api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + bnd }, body: '--' + bnd + '\r\nContent-Type: application/json\r\n\r\n' + meta + '\r\n--' + bnd + '\r\nContent-Type: application/json\r\n\r\n' + body + '\r\n--' + bnd + '--' });
    }
    D.settings.lastBackup = new Date().toISOString(); persist();
  },
  /* Run from a button tap. Restores when this phone has no data, asks when the Drive copy is newer, otherwise uploads. */
  async sync(interactive) {
    if (this.busy) return; this.busy = true; this.status = 'Connecting to Google Drive...'; renderSoft();
    try {
      await this.auth(interactive);
      const folder = await this.folderId(true); const file = await this.findFile(folder);
      let remote = null; if (file) remote = await (await this.api('https://www.googleapis.com/drive/v3/files/' + file.id + '?alt=media')).json();
      const localEmpty = !D.students.length && !D.batches.length;
      if (remote && validBackup(remote)) {
        const rNewer = (remote.updated || '') > (D.updated || '');
        if (localEmpty || (rNewer && confirm('A newer copy from ' + new Date(remote.updated).toLocaleString() + ' is saved in Google Drive. Use it on this phone?\n\nOK = use the Drive copy\nCancel = keep this phone\'s data and back it up instead'))) { applyBackup(remote); this.status = 'Loaded your saved data from Google Drive.'; this.synced = true; D.settings.driveOn = true; persist(); this.busy = false; renderSoft(true); return; }
      }
      D.settings.driveOn = true; await this.upload(folder, file); this.synced = true; this.status = 'Backed up to Google Drive, folder "' + DRIVE_FOLDER + '".';
    } catch (e) { this.status = e.message || 'Backup did not work.'; }
    this.busy = false; renderSoft();
  },
  schedule() {
    if (!D.settings.driveOn) return; clearTimeout(this.timer);
    this.timer = setTimeout(async () => {
      if (!this.hasToken() || this.busy) { this.dirty = true; renderSoft(); return; }
      try { const folder = await this.folderId(true); const file = await this.findFile(folder); await this.upload(folder, file); this.dirty = false; this.status = 'Backed up to Google Drive.'; } catch (e) { this.dirty = true; this.status = e.message; }
      renderSoft();
    }, 4000);
  }
};
