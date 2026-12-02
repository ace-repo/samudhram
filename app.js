'use strict';
const $ = (s, e) => (e || document).querySelector(s);
let toastTimer = null;
function toast(msg) { const t = $('#toast'); if (!t) return; t.textContent = msg; t.className = 'show'; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, 3500); }
function commit(msg) { touch(); persist(); Drive.schedule(); if (msg) U.msg = msg; render(); }
function quiet() { touch(); persist(); Drive.schedule(); }
const val = (id) => { const e = document.getElementById(id); return e ? e.value : (U.f[id] || ''); };
const selectedIds = () => Object.keys(U.sel).filter((id) => U.sel[id] && stById(id));

const TITLES = { today: 'Today', students: 'Students and batches', fees: 'Fees', events: 'Events', month: 'This month', settings: 'Settings' };
function subtitle() {
  const m = U.month, act = activeSt();
  if (U.tab === 'today') return D.students.length ? act.length + ' students · ' + D.batches.length + ' batches' : 'Let us set up your school';
  if (U.tab === 'students') return act.length + ' students · ' + D.batches.length + ' batches';
  if (U.tab === 'fees') { const un = act.filter((s) => !isPaid(s.id, m) && calc(s, m).pay > 0).length; return un + ' of ' + act.length + ' not paid for ' + mkLabel(m); }
  if (U.tab === 'events') return D.events.length + ' events';
  if (U.tab === 'month') return 'Money expected in ' + mkLabel(m);
  return 'Backup, payments and import';
}
function vHeader() {
  const needs = D.settings.driveOn && (!D.settings.lastBackup || D.updated > D.settings.lastBackup);
  const pill = D.settings.driveOn ? (needs ? btn('Back up', 'driveSync', {}, 'pillbtn warn') : '<span class="pillbtn ok">Saved</span>') : (D.students.length ? btn('No backup yet', 'goSettings', {}, 'pillbtn warn') : '');
  return '<div class="hrow"><img src="logo.png" alt="Samudhram, ocean of arts" class="logo"><div class="grow"></div>' + pill + btn('Settings', 'goSettings', {}, 'gear') + '</div>' +
    '<div class="htitle">' + TITLES[U.tab] + '</div><div class="hsub">' + esc(subtitle()) + '</div><div class="hline"></div>';
}
function vNav() { return [['today', 'Today'], ['students', 'Students'], ['fees', 'Fees'], ['events', 'Events'], ['month', 'Month']].map(([k, l]) => '<button class="navb' + (U.tab === k ? ' on' : '') + '" data-a="tab" data-t="' + k + '">' + l + '</button>').join(''); }
function view() {
  switch (U.tab) { case 'students': return vStudents(); case 'fees': return vFees(); case 'events': return vEvents(); case 'month': return vMonth(); case 'settings': return vSettings(); default: return vToday(); }
}
function render(top) {
  const body = $('#body'); if (!body) return;
  const st = body.scrollTop, ae = document.activeElement, aid = ae && ae.id && (ae.tagName === 'INPUT') ? ae.id : null, pos = aid && ae.selectionStart != null ? ae.selectionStart : null;
  $('#hdr').innerHTML = vHeader(); body.innerHTML = view(); $('#nav').innerHTML = vNav();
  const mo = $('#modal'); if (U.modal && U.modal.type === 'msg') { mo.innerHTML = '<div class="scrim" data-a="closeModal"></div>' + vMsgModal(); mo.className = 'open'; } else { mo.innerHTML = ''; mo.className = ''; }
  body.scrollTop = top ? 0 : st;
  if (aid) { const n = document.getElementById(aid); if (n) { n.focus(); try { if (pos != null) n.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } }
}
function renderSoft(reload) { if (reload) { U.profile = null; U.event = null; U.sel = {}; U.fsel = {}; } render(); }

/* ---------- actions ---------- */
const A = {
  tab: (d) => { U.tab = d.t; U.profile = null; U.adding = false; U.event = null; U.picker = null; U.msg = ''; U.modal = null; render(true); },
  goSettings: () => { U.tab = 'settings'; render(true); },
  startAdd: () => { U.adding = true; U.addPick = []; U.addType = ''; U.f.aName = ''; U.f.aPhone = ''; U.f.aFee = ''; render(true); },
  cancelAdd: () => { U.adding = false; render(true); },
  addBatchPick: (d) => { const i = U.addPick.indexOf(d.id); if (i >= 0) U.addPick.splice(i, 1); else U.addPick.push(d.id); readForm(['aName', 'aPhone', 'aFee']); render(); },
  addTypePick: (d) => { U.addType = U.addType === d.t ? '' : d.t; readForm(['aName', 'aPhone', 'aFee']); render(); },
  saveAdd: () => {
    readForm(['aName', 'aPhone', 'aFee']);
    const names = (U.f.aName || '').split(',').map((x) => x.trim()).filter(Boolean);
    if (!names.length) return toast('Type the student name first.');
    names.forEach((n) => D.students.push({ id: uid('s'), name: n, phone: (U.f.aPhone || '').trim(), batchIds: [...U.addPick], type: U.addType, fee: toN(U.f.aFee), active: true }));
    U.adding = false; commit(names.length + ' student' + (names.length > 1 ? 's' : '') + ' added.'); render(true);
  },
  openB: (d) => { U.openB = U.openB === d.id ? null : d.id; render(); },
  toggleAbs: (d) => { const t = todayISO(), i = D.abs.findIndex((a) => a.date === t && a.id === d.id); if (i >= 0) D.abs.splice(i, 1); else D.abs.push({ date: t, id: d.id }); commit(); },
  toggleLeaveToday: (d) => { const t = todayISO(), i = D.leaves.findIndex((l) => l.date === t && l.batchId === d.id); if (i >= 0) D.leaves.splice(i, 1); else D.leaves.push({ date: t, batchId: d.id }); commit(); },
  leaveSel: (d) => { const cur = U.leaveSel[d.k] === undefined ? d.def === '1' : U.leaveSel[d.k]; U.leaveSel[d.k] = !cur; render(); },
  leaveOther: () => { U.leaveOther = !U.leaveOther; render(); },
  markLeave: () => {
    const ld = val('leaveDate') || todayISO(); U.f.leaveDate = ld; const wd = wdOf(ld); let n = 0;
    D.batches.forEach((b) => { const def = (b.days || []).indexOf(wd) >= 0, k = ld + '|' + b.id, on = U.leaveSel[k] === undefined ? def : U.leaveSel[k]; if (on && !D.leaves.some((l) => l.date === ld && l.batchId === b.id)) { D.leaves.push({ date: ld, batchId: b.id }); n++; } });
    if (!n) return toast('Nothing new to mark.'); U.leaveSel = {}; commit(); toast('Leave marked for ' + n + ' class' + (n > 1 ? 'es' : '') + '. Fees are updated.');
  },
  undoLeave: (d) => { const i = D.leaves.findIndex((l) => l.date === d.d && l.batchId === d.b); if (i >= 0) D.leaves.splice(i, 1); commit(); },
  toggleTask: (d) => { const e = D.events.find((x) => x.id === d.e), t = e && e.tasks.find((x) => x.id === d.id); if (t) { t.done = !t.done; commit(); } },
  /* batches */
  addBatch: () => { U.editB = 'new'; U.f.bfName = ''; U.f.bfTime = ''; U.bfDays = []; render(); },
  editBatch: (d) => { const b = batchById(d.id); U.editB = d.id; U.f.bfName = b.name; U.f.bfTime = b.time || ''; U.bfDays = [...(b.days || [])]; render(); },
  bfDay: (d) => { readForm(['bfName', 'bfTime']); const i = U.bfDays.indexOf(d.d); if (i >= 0) U.bfDays.splice(i, 1); else U.bfDays.push(d.d); render(); },
  cancelBatch: () => { U.editB = null; render(); },
  saveBatch: () => {
    readForm(['bfName', 'bfTime']); const name = (U.f.bfName || '').trim(); if (!name) return toast('Type the batch name first.');
    if (U.editB === 'new') D.batches.push({ id: uid('b'), name, days: [...U.bfDays], time: (U.f.bfTime || '').trim() });
    else { const b = batchById(U.editB); b.name = name; b.days = [...U.bfDays]; b.time = (U.f.bfTime || '').trim(); }
    U.editB = null; commit('Batch saved.');
  },
  delBatch: () => { const id = U.editB; if (!confirm('Delete this empty batch?')) return; D.batches = D.batches.filter((b) => b.id !== id); D.leaves = D.leaves.filter((l) => l.batchId !== id); U.editB = null; commit('Batch deleted.'); },
  /* students list and bulk */
  groupBy: (d) => { U.groupBy = d.k; render(); },
  typeFilter: (d) => { U.typeFilter = d.t; render(); },
  selToggle: (d) => { U.sel[d.id] = !U.sel[d.id]; U.msg = ''; render(); },
  selAll: () => { filteredStudents().forEach((s) => { U.sel[s.id] = true; }); render(); },
  selNone: () => { U.sel = {}; render(); },
  qsToggle: () => { U.qs = !U.qs; render(); },
  selBatch: (d) => { batchStudents(d.id).forEach((s) => { U.sel[s.id] = true; }); render(); },
  selType: (d) => { activeSt().filter((s) => (d.t === '' ? !s.type : s.type === d.t)).forEach((s) => { U.sel[s.id] = true; }); render(); },
  selGroup: (d) => { const gm = filteredStudents().filter((s) => groupKey(s) === d.k); const all = gm.every((s) => U.sel[s.id]); gm.forEach((s) => { if (all) delete U.sel[s.id]; else U.sel[s.id] = true; }); render(); },
  jumpBulk: () => { const e = document.getElementById('bulkpanel'); if (e && e.scrollIntoView) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  bulkMode: (d) => { U.bulk = d.k; render(); },
  setF: (d) => { readAllF(); U.f[d.k] = d.v; render(); },
  applyFee: () => { const v = toN(val('bulkFee')); const ids = selectedIds(); if (!v || !ids.length) return; ids.forEach((id) => { stById(id).fee = v; }); U.sel = {}; U.f.bulkFee = ''; commit('Monthly fee ' + inr(v) + ' set for ' + ids.length + ' student' + (ids.length > 1 ? 's' : '') + '.'); },
  applyAdjust: () => {
    readAllF(); const v = parseFloat(U.f.adjVal) || 0, step = toN(U.f.adjStep) || 1, up = U.f.adjDir === 'up', pc = U.f.adjKind === 'pct'; const ids = selectedIds(); if (!v || !ids.length) return; let n = 0, skip = 0;
    ids.forEach((id) => { const s = stById(id); if (s.hy) { skip++; return; } let x = pc ? (s.fee || 0) * (1 + (up ? 1 : -1) * v / 100) : (s.fee || 0) + (up ? v : -v); s.fee = Math.max(0, Math.round(x / step) * step); n++; });
    U.sel = {}; U.f.adjVal = ''; commit(n + ' fee' + (n === 1 ? '' : 's') + ' ' + (up ? 'raised' : 'lowered') + ' and rounded to the nearest ₹' + step + '.' + (skip ? ' ' + skip + ' solo + group student' + (skip > 1 ? 's were' : ' was') + ' left alone.' : ''));
  },
  bEv: (d) => { readAllF(); U.bEv = d.id; render(); },
  applyEv: () => {
    readAllF(); const ids = selectedIds(); if (!U.bEv || !ids.length) return; let e;
    if (U.bEv === 'new') { const nm = (U.f.bEvName || '').trim(); if (!nm) return toast('Type the event name first.'); e = { id: uid('e'), name: nm, date: U.f.bEvDate || '', people: [], tasks: [], fees: [] }; D.events.push(e); } else e = D.events.find((x) => x.id === U.bEv);
    const n = addEventTag(e.id, ids); const t = (U.f.bFeeTitle || '').trim(), am = toN(U.f.bFeeAmt);
    if (t && am) e.fees.push({ id: uid('f'), title: t, amount: am, inst: Math.max(1, toN(U.f.bFeeInst) || 1), who: [...ids], paid: {} });
    U.sel = {}; U.f.bFeeTitle = ''; U.f.bFeeAmt = ''; U.bEv = ''; commit(ids.length + ' student' + (ids.length > 1 ? 's' : '') + ' added to ' + e.name + (t && am ? ', fee ' + t + ' ' + inr(am) + ' each' : '') + '.');
  },
  applyType: () => {
    readAllF(); const ids = selectedIds(); const nt = (U.f.bNewType || '').trim(); const t = nt || (U.f.bType === '__none' ? '' : U.f.bType);
    if (!ids.length || (t === undefined)) return toast('Pick a type first.'); if (nt && D.types.indexOf(nt) < 0) D.types.push(nt);
    ids.forEach((id) => { stById(id).type = t || ''; }); U.sel = {}; U.f.bNewType = ''; commit(ids.length + ' student' + (ids.length > 1 ? 's' : '') + (t ? ' set to ' + t + '.' : ' no longer have a type.'));
  },
  bBatch: (d) => { U.bBatches[d.id] = !U.bBatches[d.id]; render(); },
  applyBatchAdd: () => { const ids = selectedIds(), bs = Object.keys(U.bBatches).filter((k) => U.bBatches[k]); if (!ids.length || !bs.length) return toast('Pick the batches first.'); ids.forEach((id) => { const s = stById(id); s.batchIds = Array.from(new Set([...(s.batchIds || []), ...bs])); }); U.sel = {}; commit(ids.length + ' student' + (ids.length > 1 ? 's' : '') + ' added to ' + bs.map(bname).join(' + ') + '.'); },
  applyBatchSet: () => { const ids = selectedIds(), bs = Object.keys(U.bBatches).filter((k) => U.bBatches[k]); if (!ids.length || !bs.length) return toast('Pick the batches first.'); ids.forEach((id) => { stById(id).batchIds = [...bs]; }); U.sel = {}; commit(ids.length + ' student' + (ids.length > 1 ? 's' : '') + ' now attend ' + bs.map(bname).join(' + ') + '.'); },
  /* profile */
  openProfile: (d) => { U.profile = d.id; U.f.pNewType = ''; render(true); },
  closeProfile: () => { U.profile = null; render(true); },
  profBatch: (d) => { const s = stById(U.profile), i = (s.batchIds || []).indexOf(d.id); s.batchIds = s.batchIds || []; if (i >= 0) s.batchIds.splice(i, 1); else s.batchIds.push(d.id); commit(); },
  profType: (d) => { stById(U.profile).type = d.t; commit(); },
  profNewType: () => { const t = val('pNewType').trim(); if (!t) return toast('Type the new type first.'); if (D.types.indexOf(t) < 0) D.types.push(t); stById(U.profile).type = t; U.f.pNewType = ''; commit(); },
  profKind: (d) => { const s = stById(U.profile); if (d.k === 'hy' && !s.hy) s.hy = mkHy(); if (d.k === 'reg') delete s.hy; commit(); },
  removeStudent: (d) => { const s = stById(d.id); if (!confirm('Remove ' + s.name + ' from the app? Their payment history for past months goes too.')) return; D.students = D.students.filter((x) => x.id !== d.id); D.events.forEach((e) => { e.people = e.people.filter((x) => x !== d.id); }); U.profile = null; commit(s.name + ' removed.'); render(true); },
  hyStep: (d) => { const h = stById(d.id).hy; h[d.k] = Math.max(+d.min, Math.min(+d.max, h[d.k] + (+d.d))); commit(); },
  scStep: (d) => { const m = U.month; D.sc[m] = D.sc[m] || {}; const h = stById(d.id).hy; D.sc[m][d.id] = Math.max(0, Math.min(h.sN, scOf(d.id, m) + (+d.d))); commit(); },
  /* fees */
  monthStep: (d) => { U.month = mkAdd(U.month, +d.d); U.fsel = {}; render(); },
  grpCard: () => { U.grpCard = !(U.grpCard || U.grpFor); U.grpFor = null; render(); },
  grpAmts: () => { U.grpAmts = !U.grpAmts; render(); },
  grpFor: (d) => { U.grpFor = d.k === '' || U.grpFor === d.k ? null : d.k; render(); },
  shareGroup: () => { const v = U.grpFor.slice(2), txt = groupMessage(U.grpFor[0], v, U.month, U.grpAmts); shareText(txt); },
  fgroup: (d) => { U.fgroup = d.k; render(); },
  ffilter: (d) => { U.ffilter = d.k; render(); },
  fTick: (d) => { U.fsel[d.id] = !U.fsel[d.id]; U.msg = ''; render(); },
  fSelUnpaid: () => { U.fsel = {}; activeSt().forEach((s) => { if (!isPaid(s.id, U.month)) U.fsel[s.id] = true; }); render(); },
  fSelBatch: (d) => { batchStudents(d.id).forEach((s) => { U.fsel[s.id] = true; }); render(); },
  fSelType: (d) => { activeSt().filter((s) => s.type === d.t).forEach((s) => { U.fsel[s.id] = true; }); render(); },
  fSelGroup: (d) => { const gm = activeSt().filter((s) => (U.fgroup === 'batch' ? (stBatches(s)[0] || '') : (s.type || '')) === d.k); const all = gm.every((s) => U.fsel[s.id]); gm.forEach((s) => { if (all) delete U.fsel[s.id]; else U.fsel[s.id] = true; }); render(); },
  fClear: () => { U.fsel = {}; render(); },
  fMarkPaid: () => { const ids = Object.keys(U.fsel).filter((k) => U.fsel[k] && stById(k)); if (!ids.length) return; const sum = ids.reduce((a, id) => a + calc(stById(id), U.month).pay, 0); setPaid(ids, U.month, true); U.fsel = {}; commit(ids.length + ' student' + (ids.length > 1 ? 's' : '') + ' marked paid, ' + inr(sum) + ' received.'); },
  fMarkUnpaid: () => { const ids = Object.keys(U.fsel).filter((k) => U.fsel[k] && stById(k)); if (!ids.length) return; setPaid(ids, U.month, false); U.fsel = {}; commit(ids.length + ' student' + (ids.length > 1 ? 's' : '') + ' marked unpaid.'); },
  fPaid: (d) => { setPaid([d.id], U.month, !isPaid(d.id, U.month)); commit(); },
  openMsg: (d) => { U.modal = { type: 'msg', id: d.id }; render(); },
  closeModal: () => { U.modal = null; render(); },
  copyMsg: () => { const t = famMessage(stById(U.modal.id), U.month); if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast('Message copied.'), () => toast('Could not copy.')); },
  /* events */
  createEvent: () => { const n = val('evName').trim(); if (!n) return toast('Type the event name first.'); const e = { id: uid('e'), name: n, date: val('evDate'), people: [], tasks: [], fees: [] }; D.events.push(e); U.f.evName = ''; U.f.evDate = ''; U.event = e.id; commit(); render(true); },
  openEvent: (d) => { U.event = d.id; U.picker = null; render(true); },
  closeEvent: () => { U.event = null; U.picker = null; render(true); },
  evRemove: (d) => { const e = D.events.find((x) => x.id === U.event); e.people = e.people.filter((x) => x !== d.id); commit(); },
  openPicker: () => { U.picker = { ev: U.event, sel: {}, q: '' }; render(); },
  closePicker: () => { U.picker = null; render(); },
  pickToggle: (d) => { U.picker.sel[d.id] = !U.picker.sel[d.id]; render(); },
  pickBatch: (d) => { const e = D.events.find((x) => x.id === U.event); batchStudents(d.id).forEach((s) => { if (e.people.indexOf(s.id) < 0) U.picker.sel[s.id] = true; }); render(); },
  pickApply: () => { const ids = Object.keys(U.picker.sel).filter((k) => U.picker.sel[k]); addEventTag(U.event, ids); U.picker = null; commit(); },
  addTask: () => { const e = D.events.find((x) => x.id === U.event), t = val('tkText').trim(); if (!t) return toast('Type the task first.'); e.tasks.push({ id: uid('t'), text: t, due: val('tkDue'), done: false }); U.f.tkText = ''; U.f.tkDue = ''; commit(); },
  delTask: (d) => { const e = D.events.find((x) => x.id === d.e); e.tasks = e.tasks.filter((t) => t.id !== d.id); commit(); },
  addEvFee: () => { const e = D.events.find((x) => x.id === U.event), t = val('fTitle').trim(), am = toN(val('fAmt')); if (!t || !am) return toast('Type what it is for and the amount.'); e.fees.push({ id: uid('f'), title: t, amount: am, inst: Math.max(1, toN(val('fInst')) || 1), who: null, paid: {} }); U.f.fTitle = ''; U.f.fAmt = ''; U.f.fInst = '1'; commit(); },
  delEvFee: (d) => { if (!confirm('Delete this fee and the payments recorded for it?')) return; const e = D.events.find((x) => x.id === d.e); e.fees = e.fees.filter((f) => f.id !== d.id); commit(); },
  planToggle: (d) => { U.planFor = U.planFor === d.id ? null : d.id; render(); },
  evPay: (d) => { const e = D.events.find((x) => x.id === d.e), f = e.fees.find((x) => x.id === d.f); f.paid = f.paid || {}; const per = Math.ceil(f.amount / Math.max(1, f.inst)), cur = evPaidOf(f, d.id); f.paid[d.id] = d.k === 'undo' ? Math.max(0, f.amount - per) : Math.min(f.amount, cur + per); commit(); },
  evOther: (d) => { U.evRow = U.evRow === d.k ? null : d.k; U.f.evAmt = ''; render(); },
  evAddOther: (d) => { const am = toN(val('evAmt')); if (!am) return; const e = D.events.find((x) => x.id === d.e), f = e.fees.find((x) => x.id === d.f); f.paid = f.paid || {}; f.paid[d.id] = Math.min(f.amount, evPaidOf(f, d.id) + am); U.evRow = null; commit(); },
  delEvent: (d) => { const e = D.events.find((x) => x.id === d.id); if (!confirm('Delete ' + e.name + ' with its tasks and fee records?')) return; D.events = D.events.filter((x) => x.id !== d.id); U.event = null; commit(); render(true); },
  /* settings and backup */
  saveSettings: () => { D.settings.school = val('sSchool').trim() || 'Samudhram'; D.settings.upi = val('sUpi').trim(); D.settings.payee = val('sPayee').trim(); commit(); toast('Saved.'); },
  saveClient: () => { D.settings.clientId = val('sClient').trim(); commit(); Drive.loadGIS().catch(() => {}); toast('Saved. Now tap Connect Google Drive.'); },
  driveSync: () => { Drive.sync(true); },
  exportFile: async () => {
    const name = 'samudhram-backup-' + todayISO() + '.json', file = new File([backupJSON()], name, { type: 'application/json' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Samudhram backup' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast('Backup file saved to downloads.');
  },
  wipe: () => { if (!confirm('Delete ALL students, fees and events on this phone? A Google Drive copy is not deleted.')) return; if (!confirm('Really delete everything on this phone?')) return; D = blank(); persist(); U.profile = null; U.event = null; U.sel = {}; U.tab = 'today'; render(true); toast('Everything on this phone was deleted.'); }
};
function readForm(ids) { ids.forEach((id) => { const e = document.getElementById(id); if (e) U.f[id] = e.value; }); }
function readAllF() { document.querySelectorAll('[data-f]').forEach((e) => { U.f[e.dataset.f] = e.value; }); }
function shareText(t) { if (navigator.share) navigator.share({ text: t }).catch(() => {}); else window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank'); }

/* ---------- events from the page ---------- */
document.addEventListener('click', (e) => { const el = e.target.closest('[data-a]'); if (!el) return; const f = A[el.dataset.a]; if (f) { e.preventDefault(); f(el.dataset, el); } });
document.addEventListener('input', (e) => {
  const el = e.target, d = el.dataset;
  if (d.q) { U.q = el.value; const l = document.getElementById('slist'); if (l) l.innerHTML = vStudentList(); return; }
  if (d.pq) { U.picker.q = el.value; const l = document.getElementById('plist'); if (l) l.innerHTML = vPickList(); return; }
  if (d.f) U.f[d.f] = el.value;
  if (d.st) { const s = stById(d.id); s[d.st] = d.st === 'fee' ? toN(el.value) : el.value; quiet(); }
  if (d.hy) { const s = stById(d.id); s.hy[d.hy] = toN(el.value); if (d.hy === 'gPkg' || d.hy === 'sPkg') s.hy[d.hy] = Math.max(1, s.hy[d.hy]); quiet(); }
  if (d.fe) { const ev = D.events.find((x) => x.id === d.e), f = ev.fees.find((x) => x.id === d.id); f[d.fe] = d.fe === 'inst' ? Math.max(1, toN(el.value)) : toN(el.value); quiet(); }
});
document.addEventListener('change', (e) => {
  const el = e.target, d = el.dataset;
  if (d.r) { if (d.f) U.f[d.f] = el.value; render(); return; }
  if (d.st || d.hy || d.fe) { setTimeout(render, 0); return; }
  if (d.file) {
    const f = el.files && el.files[0]; if (!f) return; const rd = new FileReader();
    rd.onload = () => {
      if (d.file === 'csv') { const r = importStudentsCSV(String(rd.result)); if (r.err) U.f.importMsg = r.err; else { U.f.importMsg = r.added + ' students added, ' + r.updated + ' updated, ' + r.newB + ' batches and ' + r.newE + ' events created, ' + r.tags + ' event tags added.'; touch(); persist(); Drive.schedule(); } render(); }
      if (d.file === 'restore') { try { const o = JSON.parse(String(rd.result)); if (!validBackup(o)) throw new Error('bad'); if (confirm('Replace everything on this phone with this backup (' + (o.students || []).length + ' students)?')) { applyBackup(o); U.profile = null; U.event = null; render(true); toast('Backup restored.'); } } catch (err) { toast('That file is not a Samudhram backup.'); } }
    };
    rd.readAsText(f);
  }
});

/* ---------- start ---------- */
function init() {
  Drive.restoreToken(); if (Drive.clientId()) Drive.loadGIS().catch(() => {});
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  render(true);
}
document.addEventListener('DOMContentLoaded', init);
