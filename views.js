'use strict';
/* Screens. Each v* function returns HTML. Handlers live in app.js. */
const U = { tab: 'today', month: mkOf(todayISO()), q: '', groupBy: 'none', typeFilter: 'All', sel: {}, qs: false, bulk: 'fee', f: { adjDir: 'up', adjKind: 'pct', adjStep: '10', leaveDate: todayISO() },
  profile: null, adding: false, addPick: [], addType: '', editB: null, bfDays: [], event: null, openB: null, leaveSel: {}, leaveOther: false, fgroup: 'batch', ffilter: 'All', fsel: {},
  grpCard: false, grpAmts: true, grpFor: null, modal: null, picker: null, evRow: null, planFor: null, msg: '', bBatches: {}, bEv: '', evFeeOpen: false, evTaskOpen: false, memRow: null };

const attrs = (o) => Object.entries(o || {}).map(([k, v]) => ' data-' + k + '="' + esc(v) + '"').join('');
const btn = (label, a, data, cls) => '<button class="' + (cls || '') + '" data-a="' + a + '"' + attrs(data) + '>' + label + '</button>';
const chip = (label, on, a, data) => btn(label, a, data, 'chip' + (on ? ' on' : ''));
const field = (id, label, val, extra) => '<label class="lab" for="' + id + '">' + label + '</label><input id="' + id + '" data-f="' + id + '" value="' + esc(val == null ? '' : val) + '" ' + (extra || '') + '>';
const sect = (t) => '<div class="label">' + t + '</div>';
const card = (inner, cls) => '<div class="card ' + (cls || '') + '">' + inner + '</div>';
const empty = (t) => '<div class="card muted">' + t + '</div>';
const pct = (a, b) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);

/* ---------- Today ---------- */
function vToday() {
  const t = todayISO(), wd = wdOf(t), m = mkOf(t);
  let h = '';
  if (!D.students.length) h += card('<div class="h2">Welcome to Samudhram</div><div class="muted">Start by bringing in the students. Import the student list file, or add them one by one.</div><div class="row gap wrap mt">' + btn('Import student list', 'goSettings', {}, 'primary') + btn('Add a student', 'startAdd', {}, 'ghost') + (Drive.clientId() ? btn('Load saved data from Google Drive', 'driveSync', {}, 'ghost') : '') + '</div>');
  h += sect('Classes today · ' + fmtD(t));
  const cls = D.batches.filter((b) => (b.days || []).indexOf(wd) >= 0);
  if (!cls.length) h += empty(D.batches.length ? 'No classes today.' : 'No batches yet. Add them in the Students tab.');
  cls.forEach((b) => {
    const list = batchStudents(b.id), off = D.leaves.some((l) => l.date === t && l.batchId === b.id), open = U.openB === b.id;
    const absent = list.filter((s) => D.abs.some((a) => a.date === t && a.id === s.id)).length;
    h += '<div class="card nopad"><button class="rowbtn" data-a="openB" data-id="' + b.id + '"><div class="time">' + esc(b.time || '') + '</div><div class="grow"><b>' + esc(b.name) + '</b><div class="small muted">' +
      (off ? 'Class cancelled today (your leave)' : (list.length - absent) + ' of ' + list.length + ' present') + '</div></div><span class="link">' + (open ? 'Close' : 'Attendance') + '</span></button>';
    if (open) {
      h += '<div class="pad bt"><div class="small muted">Everyone starts as present. Tap a name to mark absent. A student missing a class never changes the fee.</div>';
      list.forEach((s) => { const a = D.abs.some((x) => x.date === t && x.id === s.id); h += '<button class="rowbtn" data-a="toggleAbs" data-id="' + s.id + '"><div class="grow">' + esc(s.name) + '</div><span class="pill ' + (a ? 'warn' : 'ok') + '">' + (a ? 'Absent' : 'Present') + '</span></button>'; });
      h += btn(off ? 'Undo: class is happening' : 'I am on leave for this class today', 'toggleLeaveToday', { id: b.id }, off ? 'danger solid wide mt' : 'danger wide mt') + '</div>';
    }
    h += '</div>';
  });
  /* leave form */
  const ld = U.f.leaveDate || t, lwd = wdOf(ld);
  const same = D.batches.filter((b) => (b.days || []).indexOf(lwd) >= 0), other = D.batches.filter((b) => (b.days || []).indexOf(lwd) < 0);
  const isSel = (b, def) => { const k = ld + '|' + b.id; return U.leaveSel[k] === undefined ? def : U.leaveSel[k]; };
  const chosen = D.batches.filter((b) => isSel(b, same.indexOf(b) >= 0));
  const newLeaves = chosen.filter((b) => !D.leaves.some((l) => l.date === ld && l.batchId === b.id));
  h += sect('I am taking leave');
  h += card('<div class="muted small">Pick the day, then the batches you will miss. Each class you miss comes off every student\'s fee in that batch (fee ÷ 8, rounded up).</div>' +
    '<label class="lab" for="leaveDate">Day</label><input type="date" id="leaveDate" data-f="leaveDate" data-r="1" value="' + esc(ld) + '">' +
    '<div class="small muted mt">' + (same.length ? 'Batches meeting on ' + fmtD(ld) + ' (tap to include or skip)' : 'No batch meets on a ' + lwd + '. You can still pick a batch below.') + '</div>' +
    '<div class="row wrap gap">' + same.map((b) => chip((isSel(b, true) ? '✓ ' : '') + esc(b.name) + (D.leaves.some((l) => l.date === ld && l.batchId === b.id) ? ' (already marked)' : ''), isSel(b, true), 'leaveSel', { k: ld + '|' + b.id, def: 1 })).join('') + '</div>' +
    (other.length ? btn(U.leaveOther ? 'Hide other batches' : 'Show other batches', 'leaveOther', {}, 'linkbtn') : '') +
    (U.leaveOther ? '<div class="row wrap gap">' + other.map((b) => chip((isSel(b, false) ? '✓ ' : '') + esc(b.name), isSel(b, false), 'leaveSel', { k: ld + '|' + b.id, def: 0 })).join('') + '</div>' : '') +
    (newLeaves.length ? '<div class="small mt">' + newLeaves.map((b) => esc(b.name) + ': ' + batchStudents(b.id).length + ' students, each loses one class (fee ÷ 8)').join('<br>') + '</div>' : '') +
    btn(newLeaves.length ? 'Mark leave: ' + newLeaves.length + ' class' + (newLeaves.length > 1 ? 'es' : '') + ' on ' + fmtD(ld) : 'Nothing new to mark', 'markLeave', {}, newLeaves.length ? 'danger solid wide mt' : 'disabled wide mt'));
  const mine = D.leaves.filter((l) => mkOf(l.date) === m).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (mine.length) h += card('<div class="b">Your leaves in ' + mkLabel(m) + '</div>' + mine.map((l) => '<div class="row between pv"><span>' + fmtD(l.date) + ' · ' + esc(bname(l.batchId)) + '</span>' + btn('Undo', 'undoLeave', { d: l.date, b: l.batchId }, 'linkbtn') + '</div>').join(''));
  /* tasks */
  const soon = []; const lim = isoDate(new Date(Date.now() + 7 * 864e5));
  D.events.forEach((ev) => (ev.tasks || []).forEach((tk) => { if (!tk.done && tk.due && tk.due <= lim) soon.push({ ev, tk }); }));
  if (soon.length) { h += sect('Tasks due this week'); h += '<div class="card nopad">' + soon.sort((a, b) => (a.tk.due < b.tk.due ? -1 : 1)).map((x) => '<button class="rowbtn" data-a="toggleTask" data-e="' + x.ev.id + '" data-id="' + x.tk.id + '"><span class="box"></span><div class="grow">' + esc(x.tk.text) + '<div class="small muted">' + esc(x.ev.name) + ' · due ' + fmtD(x.tk.due) + (x.tk.due < t ? ' · overdue' : '') + '</div></div></button>').join('') + '</div>'; }
  /* unpaid */
  const act = activeSt(); const unpaid = act.filter((s) => !isPaid(s.id, m) && calc(s, m).pay > 0).length;
  if (act.length) h += btn('<b>' + unpaid + ' of ' + act.length + '</b> fees not paid for ' + mkLabel(m) + '. Open Fees.', 'tab', { t: 'fees' }, 'banner');
  return h;
}

/* ---------- Students ---------- */
function studentSub(s) {
  const bs = stBatches(s).map(bname); const fam = famOf(s).filter((x) => x.id !== s.id).map((x) => x.name);
  return [bs.join(' + ') || 'No batch', s.type, s.hy ? 'solo + group' : '', fam.length ? 'same number as ' + fam.join(', ') : ''].filter(Boolean).join(' · ');
}
function filteredStudents() {
  const q = U.q.trim().toLowerCase();
  return D.students.filter((s) => s.active !== false && (U.typeFilter === 'All' || (U.typeFilter === 'None' ? !s.type : s.type === U.typeFilter)) && (!q || s.name.toLowerCase().indexOf(q) >= 0 || (s.phone || '').replace(/\D/g, '').indexOf(q.replace(/\D/g, '') || '@@') >= 0))
    .sort((a, b) => a.name.localeCompare(b.name));
}
function groupKey(s) {
  if (U.groupBy === 'batch') return stBatches(s)[0] || '';
  if (U.groupBy === 'type') return s.type || '';
  return '';
}
function groupName(k) { return U.groupBy === 'batch' ? (k ? bname(k) : 'No batch') : (k || 'No type'); }
function groupOrder(k) { return U.groupBy === 'batch' ? (k ? D.batches.findIndex((b) => b.id === k) : 999) : (k ? D.types.indexOf(k) : 999); }
function vBatchForm() {
  const f = U.f; const isNew = U.editB === 'new', b = isNew ? null : batchById(U.editB);
  const del = b && batchStudents(b.id).length === 0;
  return '<div class="card focus"><div class="b blue">' + (isNew ? 'New batch' : 'Edit batch') + '</div>' + field('bfName', 'Batch name', f.bfName) +
    '<div class="lab">Days it meets (leave empty for a batch with no fixed day)</div><div class="row wrap gap">' + DOW.map((d) => chip(d, U.bfDays.indexOf(d) >= 0, 'bfDay', { d })).join('') + '</div>' +
    field('bfTime', 'Class time, for example 6-7 pm', f.bfTime) + btn(isNew ? 'Add batch' : 'Save changes', 'saveBatch', {}, 'primary wide mt') + btn('Cancel', 'cancelBatch', {}, 'ghost wide') +
    (del ? btn('Delete this empty batch', 'delBatch', {}, 'danger wide') : (b ? '<div class="small muted">This batch has ' + batchStudents(b.id).length + ' students, so it can\'t be deleted. Move them first.</div>' : '')) + '</div>';
}
function vBulk(selIds) {
  const n = selIds.length, f = U.f; let h = '<div id="bulkpanel" class="card"><div class="row between"><div class="b">' + n + ' selected</div><div class="row gap">' + btn('Select all shown', 'selAll', {}, 'ghost sm') + btn('Clear', 'selNone', {}, 'ghost sm') + '</div></div>';
  h += btn(U.qs ? 'Hide quick select' : 'Quick select by batch or type', 'qsToggle', {}, 'ghost wide');
  if (U.qs) h += '<div class="small muted">Batch</div><div class="row wrap gap">' + D.batches.map((b) => chip(esc(b.name), false, 'selBatch', { id: b.id })).join('') + '</div><div class="small muted">Type</div><div class="row wrap gap">' + [...D.types, ''].map((t) => chip(t || 'No type', false, 'selType', { t })).join('') + '</div>';
  if (!n) return h + '<div class="small muted">Tick students below to set fees, add them to an event, set a type or move them to a batch.</div></div>';
  h += '<div class="label">What do you want to do with them?</div><div class="row wrap gap">' + [['fee', 'Set monthly fee'], ['adjust', 'Raise or lower'], ['event', 'Add to event'], ['type', 'Set student type'], ['batch', 'Set batches']].map(([k, l]) => chip(l, U.bulk === k, 'bulkMode', { k })).join('') + '</div>';
  if (U.bulk === 'fee') h += field('bulkFee', 'New monthly fee for 8 classes (₹). Good for first-time setup.', f.bulkFee, 'inputmode="numeric"') + btn('Set this fee for ' + n + ' student' + (n > 1 ? 's' : ''), 'applyFee', {}, 'primary wide');
  if (U.bulk === 'adjust') {
    const v = parseFloat(f.adjVal) || 0, step = toN(f.adjStep) || 1, up = f.adjDir === 'up', pc = f.adjKind === 'pct';
    const newFee = (old) => { let x = pc ? old * (1 + (up ? 1 : -1) * v / 100) : old + (up ? v : -v); x = Math.round(x / step) * step; return Math.max(0, x); };
    const ex = D.students.find((s) => s.id === selIds[0]);
    h += '<div class="row wrap gap">' + chip('Increase', up, 'setF', { k: 'adjDir', v: 'up' }) + chip('Decrease', !up, 'setF', { k: 'adjDir', v: 'down' }) + '</div><div class="row wrap gap">' + chip('By percent', pc, 'setF', { k: 'adjKind', v: 'pct' }) + chip('By amount (₹)', !pc, 'setF', { k: 'adjKind', v: 'amt' }) + '</div>' +
      field('adjVal', pc ? 'Percent' : 'Rupees', f.adjVal, 'inputmode="decimal"') + '<div class="small muted">Round to the nearest</div><div class="row wrap gap">' + [1, 10, 50, 100].map((x) => chip('₹' + x, step === x, 'setF', { k: 'adjStep', v: String(x) })).join('') + '</div>' +
      (v > 0 && ex ? '<div class="small">Example: ' + esc(ex.name) + ' ' + inr(ex.fee || 0) + ' becomes ' + inr(newFee(ex.fee || 0)) + '</div>' : '') + btn('Apply to ' + n + ' student' + (n > 1 ? 's' : ''), 'applyAdjust', {}, 'primary wide');
  }
  if (U.bulk === 'event') {
    h += '<div class="small muted">Which event?</div><div class="row wrap gap">' + D.events.map((e) => chip(esc(e.name), U.bEv === e.id, 'bEv', { id: e.id })).join('') + chip('+ New event', U.bEv === 'new', 'bEv', { id: 'new' }) + '</div>';
    if (U.bEv === 'new') h += field('bEvName', 'Event name', f.bEvName) + field('bEvDate', 'Date (optional)', f.bEvDate, 'type="date"');
    h += field('bFeeTitle', 'Fee for these students (costume, practice hall). Leave empty for none.', f.bFeeTitle) + field('bFeeAmt', 'Amount per student (₹)', f.bFeeAmt, 'inputmode="numeric"') + field('bFeeInst', 'Number of instalments (1 for a single payment)', f.bFeeInst || '1', 'inputmode="numeric"') +
      btn('Add ' + n + ' to the event', 'applyEv', {}, 'primary wide');
  }
  if (U.bulk === 'type') h += '<div class="row wrap gap">' + [...D.types, '__none'].map((t) => chip(t === '__none' ? 'None' : t, f.bType === t && !f.bNewType, 'setF', { k: 'bType', v: t })).join('') + '</div>' + field('bNewType', 'Or a new type, for example Workshop', f.bNewType) + btn('Set type for ' + n, 'applyType', {}, 'primary wide');
  if (U.bulk === 'batch') h += '<div class="small muted">Pick the batches these students attend</div><div class="row wrap gap">' + D.batches.map((b) => chip(esc(b.name), !!U.bBatches[b.id], 'bBatch', { id: b.id })).join('') + '</div>' + btn('Add to these batches', 'applyBatchAdd', {}, 'primary wide') + btn('Replace their batches with these', 'applyBatchSet', {}, 'ghost wide');
  return h + '</div>';
}
function vStudents() {
  if (U.profile) return vProfile();
  if (U.adding) return vAdd();
  const list = filteredStudents(); const selIds = Object.keys(U.sel).filter((id) => U.sel[id] && stById(id));
  let h = btn('Add a student', 'startAdd', {}, 'primary wide');
  if (U.msg) h += '<div class="notice">' + esc(U.msg) + '</div>';
  h += '<label class="lab" for="q">Search students</label><input id="q" data-q="1" value="' + esc(U.q) + '" placeholder="Type a student name or phone" autocomplete="off">';
  h += sect('Batches');
  if (U.editB) h += vBatchForm();
  h += '<div class="card nopad">' + D.batches.map((b) => '<div class="row pv2 bb"><div class="grow"><b>' + esc(b.name) + '</b><div class="small muted">' + esc(batchWhen(b)) + '</div></div><span class="pill blue">' + batchStudents(b.id).length + ' students</span>' + btn('Edit', 'editBatch', { id: b.id }, 'linkbtn') + '</div>').join('') +
    (U.editB ? '' : '<div class="pad">' + btn('Add a batch', 'addBatch', {}, 'dashed') + '</div>') + (D.batches.length || U.editB ? '' : '<div class="pad muted small">No batches yet.</div>') + '</div>';
  h += sect('Students · tick to change many at once') + vBulk(selIds);
  h += '<div class="small muted">Group the list by</div><div class="row wrap gap">' + [['none', 'No grouping'], ['batch', 'By batch'], ['type', 'By type']].map(([k, l]) => chip(l, U.groupBy === k, 'groupBy', { k })).join('') + '</div>';
  h += '<div class="small muted">Show students of type</div><div class="row wrap gap">' + ['All', ...D.types, 'None'].map((t) => chip(t === 'None' ? 'No type' : t, U.typeFilter === t, 'typeFilter', { t })).join('') + '</div>';
  h += '<div id="slist">' + vStudentList() + '</div>';
  if (selIds.length) h += '<div class="selbar"><div class="grow b">' + selIds.length + ' selected</div>' + btn('Clear', 'selNone', {}, 'ghostw') + btn('Choose action', 'jumpBulk', {}, 'white') + '</div>';
  return h;
}
function vStudentList() {
  const list = filteredStudents(); let h = '';
  const sorted = U.groupBy === 'none' ? list : list.map((s, i) => [s, i]).sort((a, b) => groupOrder(groupKey(a[0])) - groupOrder(groupKey(b[0])) || a[1] - b[1]).map((x) => x[0]);
  h += '<div class="card nopad">';
  sorted.forEach((s, i) => {
    if (U.groupBy !== 'none' && (i === 0 || groupKey(sorted[i - 1]) !== groupKey(s))) {
      const gm = sorted.filter((x) => groupKey(x) === groupKey(s)); const all = gm.every((x) => U.sel[x.id]);
      h += '<div class="ghead"><div class="grow">' + esc(groupName(groupKey(s))) + ' · ' + gm.length + '</div>' + btn(all ? 'Unselect group' : 'Select group', 'selGroup', { k: groupKey(s) }, 'linkbtn') + '</div>';
    }
    h += '<div class="row bb"><button class="tick" data-a="selToggle" data-id="' + s.id + '" aria-label="Select ' + esc(s.name) + '"><span class="box' + (U.sel[s.id] ? ' on' : '') + '">' + (U.sel[s.id] ? '✓' : '') + '</span></button>' +
      '<button class="rowbtn grow" data-a="openProfile" data-id="' + s.id + '"><div class="grow"><b>' + esc(s.name) + '</b><div class="small muted">' + esc(studentSub(s)) + '</div></div><b class="num">' + (feeFull(s) ? inr(feeFull(s)) : '<span class="warnt">No fee</span>') + '</b></button></div>';
  });
  h += '<div class="pad small muted">' + (sorted.length ? sorted.length + ' of ' + activeSt().length + ' students shown. Tap a name to open the profile.' : (D.students.length ? 'No student matches. Clear the search or the type filter.' : 'No students yet. Add one, or import the student list in Settings.')) + '</div></div>';
  return h;
}
function vAdd() {
  const f = U.f; let h = btn('← Back to students', 'cancelAdd', {}, 'linkbtn');
  h += card('<div class="b">New student</div>' + field('aName', 'Student name. For siblings on one number, separate names with a comma, like Tanvi, Tara.', f.aName) + field('aPhone', 'Parent WhatsApp number (the one used for fee messages)', f.aPhone, 'inputmode="tel"') + field('aFee', 'Monthly fee for 8 classes (₹)', f.aFee, 'inputmode="numeric"') +
    '<div class="lab">Batches (pick every one she attends)</div><div class="row wrap gap">' + D.batches.map((b) => chip(esc(b.name), U.addPick.indexOf(b.id) >= 0, 'addBatchPick', { id: b.id })).join('') + '</div>' +
    '<div class="lab">Student type</div><div class="row wrap gap">' + D.types.map((t) => chip(t, U.addType === t, 'addTypePick', { t })).join('') + '</div>' + btn('Add student', 'saveAdd', {}, 'primary wide mt'));
  return h;
}
function vProfile() {
  const s = stById(U.profile); if (!s) { U.profile = null; return vStudents(); }
  const m = U.month; const hy = s.hy; let h = btn('← Back to students', 'closeProfile', {}, 'linkbtn');
  h += card('<div class="h2">' + esc(s.name) + '</div>' +
    '<label class="lab" for="pName">Name</label><input id="pName" data-st="name" data-id="' + s.id + '" value="' + esc(s.name) + '">' +
    '<label class="lab" for="pPhone">Parent WhatsApp number</label><input id="pPhone" data-st="phone" data-id="' + s.id + '" inputmode="tel" value="' + esc(s.phone || '') + '">' +
    (famOf(s).length > 1 ? '<div class="small teal">Same number as ' + famOf(s).filter((x) => x.id !== s.id).map((x) => esc(x.name)).join(', ') + '. One WhatsApp message covers all.</div>' : ''));
  h += sect('Batches') + card('<div class="row wrap gap">' + D.batches.map((b) => chip(esc(b.name), (s.batchIds || []).indexOf(b.id) >= 0, 'profBatch', { id: b.id })).join('') + '</div><div class="small muted">Pick every batch she attends. One monthly fee covers all of them.</div>');
  h += sect('Student type') + card('<div class="row wrap gap">' + [...D.types, ''].map((t) => chip(t || 'None', (s.type || '') === t, 'profType', { t })).join('') + '</div>' + field('pNewType', 'New type, for example Workshop', U.f.pNewType) + btn('Add this type', 'profNewType', {}, 'ghost wide'));
  h += sect('How does she pay?') + card('<div class="row wrap gap">' + chip('One monthly fee', !hy, 'profKind', { k: 'reg' }) + chip('Solo + group', !!hy, 'profKind', { k: 'hy' }) + '</div>' +
    (!hy ? '<label class="lab" for="pFee">Monthly fee for 8 classes (₹)</label><input id="pFee" data-st="fee" data-id="' + s.id + '" inputmode="numeric" value="' + esc(s.fee || '') + '"><div class="small muted">Each class she misses never changes this. Only your leave does: fee ÷ 8 (rounded up) comes off for each cancelled class' + (s.fee ? ', now ' + inr(Math.ceil(s.fee / 8)) + ' each.' : '.') + '</div>' : vHy(s)));
  const r = calc(s, m);
  h += sect(mkLabel(m) + ' fee') + card('<div class="row between"><span>' + (r.nb ? inr(feeFull(s)) + ' less ' + r.nb + ' cancelled class' + (r.nb > 1 ? 'es' : '') : 'Full fee') + '</span><b class="num">' + inr(r.pay) + '</b></div>' + (r.nb ? '<div class="small muted">Cancelled' + datesStr(r.c) + '</div>' : ''));
  h += btn('Remove this student', 'removeStudent', { id: s.id }, 'danger wide');
  return h;
}
function vHy(s) {
  const h = s.hy, m = U.month, nb = cancelsFor(s, m).length, q = hyParts(h, nb, scOf(s.id, m));
  const step = (label, k, min, max) => '<div class="row between pv"><span>' + label + '</span><div class="row gap">' + btn('−', 'hyStep', { id: s.id, k, d: -1, min, max }, 'sq') + '<b class="num w2">' + h[k] + '</b>' + btn('+', 'hyStep', { id: s.id, k, d: 1, min, max }, 'sq') + '</div></div>';
  const num = (label, k) => '<label class="lab" for="hy' + k + '">' + label + '</label><input id="hy' + k + '" data-hy="' + k + '" data-id="' + s.id + '" inputmode="numeric" value="' + esc(h[k] || '') + '">';
  return '<div class="b">Group classes</div>' + num('Group package fee (₹)', 'gFee') + num('Group package classes', 'gPkg') + step('Group classes this month', 'gN', 0, 12) +
    '<div class="b">Solo classes</div>' + num('Solo package fee (₹)', 'sFee') + num('Solo package classes', 'sPkg') + step('Solo classes this month', 'sN', 0, 12) +
    '<div class="small muted">A cancelled group class takes off ' + inr(rate(h.gFee, h.gPkg)) + ' and a cancelled solo class takes off ' + inr(rate(h.sFee, h.sPkg)) + ' (package fee ÷ classes, rounded up).</div>' +
    '<div class="row between pv"><span>Solo classes you cancelled in ' + mkLabel(m) + '</span><div class="row gap">' + btn('−', 'scStep', { id: s.id, d: -1 }, 'sq') + '<b class="num w2">' + scOf(s.id, m) + '</b>' + btn('+', 'scStep', { id: s.id, d: 1 }, 'sq') + '</div></div>' +
    num('Agreed total for the month (₹). Leave empty to calculate.', 'custom') + '<div class="row between pv"><span>Fee ' + (h.custom > 0 ? 'agreed' : 'calculated') + ' for ' + mkLabel(m) + '</span><b class="num">' + inr(h.custom > 0 ? h.custom : q.g + q.so) + '</b></div>';
}

/* ---------- Fees ---------- */
function feeRows() {
  const m = U.month;
  return activeSt().map((s) => ({ s, r: calc(s, m), paid: isPaid(s.id, m) })).filter((x) => U.ffilter === 'All' || (U.ffilter === 'Paid' ? x.paid : !x.paid)).sort((a, b) => a.s.name.localeCompare(b.s.name));
}
function monthBar() { return '<div class="row between mnav">' + btn('‹', 'monthStep', { d: -1 }, 'sq') + '<b>' + mkLabel(U.month) + '</b>' + btn('›', 'monthStep', { d: 1 }, 'sq') + '</div>'; }
function vFees() {
  const m = U.month, all = activeSt().map((s) => ({ s, r: calc(s, m), paid: isPaid(s.id, m) })); const total = all.reduce((a, x) => a + x.r.pay, 0), got = all.filter((x) => x.paid).reduce((a, x) => a + x.r.pay, 0);
  const selIds = Object.keys(U.fsel).filter((id) => U.fsel[id] && stById(id)); const selSum = selIds.reduce((a, id) => a + calc(stById(id), m).pay, 0);
  let h = monthBar();
  h += card('<div class="big">' + inr(got) + ' <span class="muted mid">collected of ' + inr(total) + '</span></div><div class="bar"><i style="width:' + pct(got, total) + '%"></i></div><div class="small muted">Fee = monthly fee less ₹ per cancelled class (fee ÷ 8, rounded up). Solo + group students pay classes × rate. A student missing a class never reduces the fee.</div>' +
    '<div class="small box2">' + D.leaves.filter((l) => mkOf(l.date) === m).length + ' class' + (D.leaves.filter((l) => mkOf(l.date) === m).length === 1 ? '' : 'es') + ' cancelled by you in ' + mkLabel(m) + '.</div>');
  const ev = evTotals(); if (ev.exp) h += btn('<b>' + inr(ev.pending) + ' pending</b> in event fees (costumes, transport, arangetram). Open Events.', 'tab', { t: 'events' }, 'banner');
  if (U.msg) h += '<div class="notice">' + esc(U.msg) + '</div>';
  /* group send */
  h += '<div class="card"><button class="rowbtn" data-a="grpCard"><div class="grow b">Send to batch or type groups</div><span class="link">' + (U.grpCard || U.grpFor ? 'Hide' : 'Open') + '</span></button>';
  if (U.grpCard || U.grpFor) {
    h += '<div class="small muted">Share one message to a WhatsApp group. You pick the group in WhatsApp.</div>' + btn(U.grpAmts ? 'Amounts shown to the whole group (tap to hide)' : 'Amounts hidden (tap to show)', 'grpAmts', {}, 'ghost wide left');
    const rows = [...D.batches.map((b) => ['b:' + b.id, b.name]), ...[...D.types].map((t) => ['t:' + t, t + ' (student type)'])];
    rows.forEach(([k, l]) => { h += chip('Preview ' + esc(l), U.grpFor === k, 'grpFor', { k }); });
  }
  h += '</div>';
  if (U.grpFor) { const [kd, v] = [U.grpFor[0], U.grpFor.slice(2)]; const txt = groupMessage(kd, v, m, U.grpAmts); h += '<div class="card focus teal"><div class="label">Message for ' + esc(kd === 'b' ? bname(v) : v) + '</div><div class="wa">' + esc(txt) + '</div><div class="row gap">' + btn('Share to WhatsApp group', 'shareGroup', {}, 'primary grow') + btn('Close', 'grpFor', { k: '' }, 'ghost') + '</div></div>'; }
  /* bulk */
  h += card('<div class="b">' + selIds.length + ' selected · ' + inr(selSum) + '</div><div class="small muted">Tick students below, or quick select</div><div class="row wrap gap">' + chip('Select all unpaid', false, 'fSelUnpaid') + D.batches.map((b) => chip(esc(b.name), false, 'fSelBatch', { id: b.id })).join('') + D.types.map((t) => chip(esc(t), false, 'fSelType', { t })).join('') + chip('Clear', false, 'fClear') + '</div>' +
    btn(selIds.length ? 'Mark ' + selIds.length + ' as paid (' + inr(selSum) + ')' : 'Tick students to mark paid', 'fMarkPaid', {}, selIds.length ? 'primary wide' : 'disabled wide') + btn('Mark selected as unpaid', 'fMarkUnpaid', {}, 'ghost wide'));
  h += '<div class="small muted">Group fees by</div><div class="row wrap gap">' + [['batch', 'By batch'], ['type', 'By type'], ['none', 'No grouping']].map(([k, l]) => chip(l, U.fgroup === k, 'fgroup', { k })).join('') + '</div>';
  h += '<div class="small muted">Show</div><div class="row wrap gap">' + ['All', 'Unpaid', 'Paid'].map((k) => chip(k, U.ffilter === k, 'ffilter', { k })).join('') + '</div>';
  h += '<div class="small muted">Tap a name to see the WhatsApp message. Use Mark paid on a row for one student.</div>';
  const rows = feeRows();
  const gk = (x) => (U.fgroup === 'batch' ? stBatches(x.s)[0] || '' : U.fgroup === 'type' ? x.s.type || '' : '');
  const go = (k) => (U.fgroup === 'batch' ? (k ? D.batches.findIndex((b) => b.id === k) : 999) : (k ? D.types.indexOf(k) : 999));
  const sorted = U.fgroup === 'none' ? rows : rows.map((x, i) => [x, i]).sort((a, b) => go(gk(a[0])) - go(gk(b[0])) || a[1] - b[1]).map((x) => x[0]);
  h += '<div class="card nopad">';
  sorted.forEach((x, i) => {
    if (U.fgroup !== 'none' && (i === 0 || gk(sorted[i - 1]) !== gk(x))) {
      const gm = all.filter((y) => gk(y) === gk(x)); const exp = gm.reduce((a, y) => a + y.r.pay, 0), col = gm.filter((y) => y.paid).reduce((a, y) => a + y.r.pay, 0); const allOn = gm.every((y) => U.fsel[y.s.id]);
      const nm = U.fgroup === 'batch' ? (gk(x) ? bname(gk(x)) : 'No batch') : (gk(x) || 'No type');
      h += '<div class="ghead"><div class="grow"><b>' + esc(nm) + ' · ' + gm.length + ' student' + (gm.length === 1 ? '' : 's') + '</b><div class="small muted num">' + inr(col) + ' collected of ' + inr(exp) + ' · ' + inr(exp - col) + ' to collect</div></div>' + btn(allOn ? 'Unselect group' : 'Select group', 'fSelGroup', { k: gk(x) }, 'linkbtn') + '</div>';
    }
    const s = x.s, r = x.r;
    const brk = (r.custom ? 'Agreed total for this month' : r.h ? 'Group ' + (r.h.gN - r.q.gc) + ' + Solo ' + (r.h.sN - r.q.sc) + ' classes' : r.nb ? inr(r.fee) + ' less ' + r.nb + ' cancelled' + datesStr(r.c) + ' (' + inr(r.cutAmt) + ')' : inr(r.fee) + ' for 8 classes');
    h += '<div class="row bb"><button class="tick" data-a="fTick" data-id="' + s.id + '" aria-label="Select ' + esc(s.name) + '"><span class="box' + (U.fsel[s.id] ? ' on' : '') + '">' + (U.fsel[s.id] ? '✓' : '') + '</span></button>' +
      '<button class="rowbtn grow" data-a="openMsg" data-id="' + s.id + '"><div class="grow"><b>' + esc(s.name) + ' · ' + inr(r.pay) + '</b><div class="small muted">' + esc(brk) + (absCount(s.id, m) ? ' · absent ' + absCount(s.id, m) : '') + '</div></div></button>' +
      btn(x.paid ? 'Paid' : 'Mark paid', 'fPaid', { id: s.id }, 'status ' + (x.paid ? 'okb' : 'warnb')) + '</div>';
  });
  if (!sorted.length) h += '<div class="pad muted small">' + (D.students.length ? 'Nothing to show for this filter.' : 'No students yet.') + '</div>';
  h += '</div>';
  return h;
}
function vMsgModal() {
  const s = stById(U.modal.id); if (!s) return '';
  const txt = famMessage(s, U.month), fam = famOf(s);
  return '<div class="sheet"><div class="label">WhatsApp message for ' + esc(fam.map((x) => x.name).join(' & ')) + '</div><div class="wa">' + esc(txt) + '</div>' +
    (D.settings.upi ? '' : '<div class="small warnt">No UPI ID saved yet, so the message has no pay link. Add it in Settings.</div>') +
    (s.phone ? '' : '<div class="small warnt">No WhatsApp number saved for this student. WhatsApp will ask you to pick a chat.</div>') +
    '<div class="row gap mt"><a class="btn primary grow" target="_blank" rel="noopener" href="' + esc(waLink(s.phone, txt)) + '">Open in WhatsApp</a>' + btn('Copy', 'copyMsg', {}, 'ghost') + btn('Close', 'closeModal', {}, 'ghost') + '</div></div>';
}

/* ---------- Events ---------- */
function vEvents() {
  if (U.event) return vEventDetail();
  let h = '';
  h += card('<div class="b">New event</div>' + field('evName', 'Event name (arangetram, salangai pooja, production)', U.f.evName) + field('evDate', 'Date (optional)', U.f.evDate, 'type="date"') + btn('Create event', 'createEvent', {}, 'primary wide mt'));
  if (!D.events.length) return h + empty('No events yet.');
  h += sect('Events');
  D.events.slice().sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1).forEach((e) => {
    const done = (e.tasks || []).filter((t) => t.done).length; const tot = (e.fees || []).reduce((a, f) => a + f.amount * evFeeWho(e, f).length, 0), got = (e.fees || []).reduce((a, f) => a + evFeeWho(e, f).reduce((x, id) => x + evPaidOf(f, id), 0), 0);
    h += '<button class="card rowbtn" data-a="openEvent" data-id="' + e.id + '"><div class="grow"><b>' + esc(e.name) + '</b><div class="small muted">' + (e.date ? fmtD(e.date) + ' · ' : '') + e.people.filter(stById).length + ' students · ' + done + ' of ' + (e.tasks || []).length + ' tasks done' + (tot ? ' · ' + inr(got) + ' of ' + inr(tot) + ' collected' : '') + '</div></div><span class="link">Open</span></button>';
  });
  return h;
}
function vPickList() {
  const e = D.events.find((x) => x.id === U.picker.ev), q = (U.picker.q || '').toLowerCase();
  return activeSt().filter((s) => e.people.indexOf(s.id) < 0 && (!q || s.name.toLowerCase().indexOf(q) >= 0)).sort((a, b) => a.name.localeCompare(b.name)).map((s) => '<button class="rowbtn" data-a="pickToggle" data-id="' + s.id + '"><span class="box' + (U.picker.sel[s.id] ? ' on' : '') + '">' + (U.picker.sel[s.id] ? '✓' : '') + '</span><div class="grow">' + esc(s.name) + '<div class="small muted">' + esc(stBatches(s).map(bname).join(' + ')) + '</div></div></button>').join('') || '<div class="pad muted small">No students to add.</div>';
}
function vEventDetail() {
  const e = D.events.find((x) => x.id === U.event); if (!e) { U.event = null; return vEvents(); }
  const f = U.f; let h = btn('← All events', 'closeEvent', {}, 'linkbtn') + '<div class="h2">' + esc(e.name) + (e.date ? ' · ' + fmtD(e.date) : '') + '</div>';
  /* people */
  const ppl = e.people.map(stById).filter(Boolean);
  h += sect('Students in this event (' + ppl.length + ')') + '<div class="card">' + (ppl.length ? '<div class="row wrap gap">' + ppl.map((s) => '<span class="tag">' + esc(s.name) + btn('×', 'evRemove', { id: s.id }, 'x') + '</span>').join('') + '</div>' : '<div class="muted small">No students yet.</div>') + btn('Add students', 'openPicker', {}, 'ghost wide mt') + '</div>';
  if (U.picker && U.picker.ev === e.id) {
    const q = (U.picker.q || '').toLowerCase(); const list = activeSt().filter((s) => e.people.indexOf(s.id) < 0 && (!q || s.name.toLowerCase().indexOf(q) >= 0)).sort((a, b) => a.name.localeCompare(b.name)); const n = Object.keys(U.picker.sel).filter((k) => U.picker.sel[k]).length;
    h += '<div class="card focus"><div class="b blue">Add students to ' + esc(e.name) + '</div><input id="pq" data-pq="1" value="' + esc(U.picker.q || '') + '" placeholder="Search by name"><div class="row wrap gap">' + D.batches.map((b) => chip(esc(b.name), false, 'pickBatch', { id: b.id })).join('') + '</div>' +
      '<div class="list" id="plist">' + vPickList() + '</div>' +
      btn(n ? 'Add ' + n + ' to the event' : 'Tick students to add', 'pickApply', {}, n ? 'primary wide' : 'disabled wide') + btn('Cancel', 'closePicker', {}, 'ghost wide') + '</div>';
  }
  /* tasks */
  h += sect('Tasks') + '<div class="card nopad">' + ((e.tasks || []).length ? e.tasks.map((t) => '<div class="row bb"><button class="rowbtn grow" data-a="toggleTask" data-e="' + e.id + '" data-id="' + t.id + '"><span class="box' + (t.done ? ' on' : '') + '">' + (t.done ? '✓' : '') + '</span><div class="grow"><span class="' + (t.done ? 'strike' : '') + '">' + esc(t.text) + '</span>' + (t.due ? '<div class="small muted">due ' + fmtD(t.due) + '</div>' : '') + '</div></button>' + btn('×', 'delTask', { e: e.id, id: t.id }, 'x') + '</div>').join('') : '<div class="pad muted small">No tasks yet.</div>') +
    '<div class="pad">' + field('tkText', 'New task', f.tkText) + field('tkDue', 'Due date (optional)', f.tkDue, 'type="date"') + btn('Add task', 'addTask', {}, 'ghost wide mt') + '</div></div>';
  /* fees */
  h += sect('Fees for this event');
  (e.fees || []).forEach((fe) => {
    const who = evFeeWho(e, fe), per = Math.ceil(fe.amount / Math.max(1, fe.inst)); const got = who.reduce((a, id) => a + evPaidOf(fe, id), 0), tot = fe.amount * who.length; const planOpen = U.planFor === fe.id;
    h += '<div class="card nopad"><div class="pad bb"><div class="b">' + esc(fe.title) + '</div><div class="small muted">' + inr(fe.amount) + (fe.inst > 1 ? ' in ' + fe.inst + ' instalments of about ' + inr(per) : ' as one payment') + ' per student</div><div class="small teal"><b>' + inr(got) + ' collected of ' + inr(tot) + '</b></div>' +
      btn(planOpen ? 'Close' : 'Change plan', 'planToggle', { id: fe.id }, 'ghost sm') + btn('Delete fee', 'delEvFee', { e: e.id, id: fe.id }, 'linkbtn danger-t') +
      (planOpen ? '<label class="lab">Amount per student (₹)</label><input data-fe="amount" data-e="' + e.id + '" data-id="' + fe.id + '" inputmode="numeric" value="' + fe.amount + '"><label class="lab">Number of instalments</label><input data-fe="inst" data-e="' + e.id + '" data-id="' + fe.id + '" inputmode="numeric" value="' + fe.inst + '"><div class="small muted">Payments already recorded stay as they are.</div>' : '') + '</div>';
    who.forEach((id) => {
      const s = stById(id), paid = evPaidOf(fe, id), full = paid >= fe.amount, left = fe.amount - paid, next = Math.min(per, left), key = fe.id + '|' + id;
      h += '<div class="pad bb"><div class="row gap"><div class="grow"><b>' + esc(s.name) + '</b><div class="small muted">' + (full ? 'Paid in full' : inr(paid) + ' of ' + inr(fe.amount) + ' paid · ' + inr(left) + ' left') + '</div></div>' +
        btn(full ? 'Paid ✓ (undo)' : 'Record ' + inr(next), 'evPay', { e: e.id, f: fe.id, id, k: full ? 'undo' : 'next' }, 'status ' + (full ? 'okb' : 'warnb')) + '</div>' +
        (!full ? btn(U.evRow === key ? 'Cancel' : 'Other amount', 'evOther', { k: key }, 'linkbtn') : '') +
        (U.evRow === key ? '<div class="row gap"><input id="evAmt" data-f="evAmt" inputmode="numeric" placeholder="Amount paid (₹)" value="' + esc(f.evAmt || '') + '">' + btn('Add', 'evAddOther', { e: e.id, f: fe.id, id }, 'primary') + '</div>' : '') + '</div>';
    });
    h += '</div>';
  });
  h += card('<div class="b">Add a fee for this event</div>' + field('fTitle', 'What is it for? (costume, practice hall, transport)', f.fTitle) + field('fAmt', 'Amount per student (₹)', f.fAmt, 'inputmode="numeric"') + field('fInst', 'Number of instalments (1 for a single payment). Students can still pay any amount.', f.fInst || '1', 'inputmode="numeric"') + btn('Add fee to all ' + ppl.length + ' students', 'addEvFee', {}, 'primary wide mt'));
  h += btn('Delete this event', 'delEvent', { id: e.id }, 'danger wide');
  return h;
}

/* ---------- Month ---------- */
function vMonth() {
  const m = U.month, all = activeSt().map((s) => ({ s, r: calc(s, m), paid: isPaid(s.id, m) }));
  const exp = all.reduce((a, x) => a + x.r.pay, 0), col = all.filter((x) => x.paid).reduce((a, x) => a + x.r.pay, 0), gross0 = all.reduce((a, x) => a + feeFull(x.s), 0), ded = gross0 - exp;
  const ev = evTotals(); const nL = D.leaves.filter((l) => mkOf(l.date) === m).length;
  let h = monthBar() + card('<div class="label">Expected from classes</div><div class="big">' + inr(exp) + '</div><div class="bar"><i style="width:' + pct(col, exp) + '%"></i></div><div class="row between small"><span>Received <b class="num">' + inr(col) + '</b></span><span>To come <b class="num">' + inr(exp - col) + '</b></span></div>' +
    '<div class="small muted">Full monthly fees ' + inr(gross0) + ' less ' + inr(ded) + ' for ' + nL + ' class' + (nL === 1 ? '' : 'es') + ' you cancelled.</div>');
  h += card('<div class="row between"><b>Event fees, whole plans</b><span class="num small">' + inr(ev.got) + ' of ' + inr(ev.exp) + '</span></div><div class="small muted">Kept apart from the class total, because instalments are paid over several months.</div>');
  const grp = (title, keys, nameOf, pick) => {
    const rows = keys.map((k) => { const g = all.filter((x) => pick(x.s) === k); const e = g.reduce((a, x) => a + x.r.pay, 0), c = g.filter((x) => x.paid).reduce((a, x) => a + x.r.pay, 0); return { name: nameOf(k), n: g.length, e, c }; }).filter((x) => x.n);
    return sect(title) + '<div class="card nopad">' + (rows.map((x) => '<div class="row pv2 bb"><div class="grow"><b>' + esc(x.name) + '</b><div class="small muted">' + x.n + ' students · ' + inr(x.c) + ' received</div></div><div class="right"><b class="num">' + inr(x.e) + '</b><div class="small warnt num">' + inr(x.e - x.c) + ' to come</div></div></div>').join('') || '<div class="pad muted small">Nothing yet.</div>') + '</div>';
  };
  h += grp('By batch (a student in two batches counts under the first)', [...D.batches.map((b) => b.id), ''], (k) => (k ? bname(k) : 'No batch'), (s) => stBatches(s)[0] || '');
  h += grp('By student type', [...D.types, ''], (k) => k || 'No type', (s) => s.type || '');
  const np = all.filter((x) => !x.paid && x.r.pay > 0);
  h += sect('Not paid yet (' + np.length + ')') + '<div class="card nopad">' + (np.map((x) => '<div class="row pv2 bb"><div class="grow"><b>' + esc(x.s.name) + '</b></div><b class="num">' + inr(x.r.pay) + '</b></div>').join('') || '<div class="pad muted small">Everyone has paid.</div>') + '</div>';
  return h;
}

/* ---------- Settings ---------- */
function vSettings() {
  const st = D.settings, f = U.f, cid = Drive.clientId();
  let h = btn('← Back', 'tab', { t: 'today' }, 'linkbtn');
  h += card('<div class="b">School and payments</div>' + field('sSchool', 'School name', st.school) + field('sUpi', 'UPI ID for fee payments (for example name@okhdfcbank)', st.upi) + field('sPayee', 'Name shown on the pay page', st.payee) + btn('Save', 'saveSettings', {}, 'primary wide mt'));
  h += card('<div class="b">Back up to Google Drive</div><div class="small muted">Your data stays on this phone. A copy is saved in Google Drive, folder <b>' + esc(DRIVE_FOLDER) + '</b>, file <b>' + esc(DRIVE_FILE) + '</b>. On a new phone or laptop, tap Connect and the latest copy loads by itself.</div>' +
    (cid ? '' : field('sClient', 'Google client ID (one-time setup)', st.clientId, 'placeholder="xxxx.apps.googleusercontent.com"') + (st.clientId ? '' : '') + btn('Save client ID', 'saveClient', {}, 'ghost wide')) +
    btn(D.settings.driveOn ? 'Back up now' : 'Connect Google Drive', 'driveSync', {}, 'primary wide mt') +
    (Drive.status ? '<div class="small teal">' + esc(Drive.status) + '</div>' : '') + '<div class="small muted">Last Drive backup: ' + (st.lastBackup ? new Date(st.lastBackup).toLocaleString() : 'not yet') + '</div>');
  h += card('<div class="b">Backup file</div><div class="small muted">A second copy you can save to iCloud Drive or Files, or send to yourself.</div>' + btn('Save a backup file', 'exportFile', {}, 'ghost wide') + '<label class="lab" for="restoreFile">Restore from a backup file</label><input type="file" id="restoreFile" accept=".json,application/json" data-file="restore">');
  h += card('<div class="b">Import students</div><div class="small muted">Choose the student list file (CSV). Names, WhatsApp numbers, classes and events are brought in. Existing students are updated, not doubled.</div><input type="file" id="csvFile" accept=".csv,text/csv" data-file="csv">' + (U.f.importMsg ? '<div class="small teal">' + esc(U.f.importMsg) + '</div>' : ''));
  h += card('<div class="b">Your data</div><div class="small muted">' + activeSt().length + ' students · ' + D.batches.length + ' batches · ' + D.events.length + ' events</div>' + btn('Delete all data on this phone', 'wipe', {}, 'danger wide'));
  return h;
}
