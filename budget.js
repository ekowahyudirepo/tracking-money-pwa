'use strict';

/* =========================================================
   Anggaran per kategori, tabungan dari sisa anggaran, dan pie.
   Dimuat sebelum app.js; memakai helper global dari app.js saat dipanggil.

   settings.plans   = { 'YYYY-MM': { alloc: { Kategori: nominal }, withOpening, kept } }
   settings.savings = [{ id, m: 'YYYY-MM' asal sisa ('' = langsung dari/ke saldo), date: 'YYYY-MM-DD', amount, g: id target (opsional) }]
     amount positif = masuk tabungan (mengurangi saldo), negatif = kembali ke saldo.
   settings.goals   = [{ id, name, target, due: 'YYYY-MM-DD' (opsional) }]
   ========================================================= */

const MAX_GOALS = 20;
const MAX_GOAL_LEN = 30;
const PIE_MAX = 7; // lebih dari ini digabung menjadi "Kategori lain"

/* ---------- Data ---------- */
function cleanPlans(obj) {
  const out = {};
  Object.keys(obj && typeof obj === 'object' ? obj : {}).forEach((k) => {
    const p = obj[k];
    if (!/^\d{4}-\d{2}$/.test(k) || !p || typeof p !== 'object') return;
    const alloc = {};
    Object.keys(p.alloc || {}).forEach((c) => {
      const v = Math.floor(Number(p.alloc[c]) || 0);
      if (v > 0) alloc[c] = v;
    });
    out[k] = { alloc };
    if (p.withOpening) out[k].withOpening = true;
    if (p.kept) out[k].kept = true;
  });
  return out;
}
function cleanSavings(list) {
  return (Array.isArray(list) ? list : [])
    .filter((s) => s && s.id && /^\d{4}-\d{2}-\d{2}$/.test(s.date) && Math.trunc(Number(s.amount)))
    .map((s) => ({ id: String(s.id), m: /^\d{4}-\d{2}$/.test(s.m) ? s.m : '', date: s.date, amount: Math.trunc(Number(s.amount)), ...(s.g ? { g: String(s.g) } : {}) }));
}
function cleanGoals(list) {
  return (Array.isArray(list) ? list : [])
    .filter((g) => g && g.id && String(g.name || '').trim() && Number(g.target) > 0)
    .slice(0, MAX_GOALS)
    .map((g) => ({
      id: String(g.id), name: String(g.name).trim().slice(0, MAX_GOAL_LEN), target: Math.floor(Number(g.target)),
      ...(/^\d{4}-\d{2}-\d{2}$/.test(g.due) ? { due: g.due } : {})
    }));
}

const planKey = (idx) => Math.floor(idx / 12) + '-' + pad((idx % 12) + 1);
const planKeyIndex = (k) => Number(k.slice(0, 4)) * 12 + Number(k.slice(5, 7)) - 1;
const planOf = (idx) => settings.plans[planKey(idx)] || { alloc: {} };
const planTotal = (idx) => Object.values(planOf(idx).alloc).reduce((a, v) => a + v, 0);
// Anggaran bulan: total anggaran per kategori; bila belum dibuat, anggaran bulanan dari Pengaturan
const monthBudget = (idx) => planTotal(idx) || settings.budget || 0;

function spentByCategory(idx, excludeId) {
  const by = {};
  transactions.forEach((t) => {
    if (t.type === OUT && t.id !== excludeId && monthIndexOf(t.date) === idx) by[t.category] = (by[t.category] || 0) + t.amount;
  });
  return by;
}
function budgetedSpent(idx) {
  const by = spentByCategory(idx);
  return Object.keys(planOf(idx).alloc).reduce((a, c) => a + (by[c] || 0), 0);
}
function planFund(idx, withOpening) {
  const income = sum(transactions.filter((t) => monthIndexOf(t.date) === idx), IN);
  return income + (withOpening ? Math.max(0, balanceBeforeMonth(idx)) : 0);
}

const savingsTotal = () => settings.savings.reduce((a, s) => a + s.amount, 0);
// Tabungan dibagi per target; '' = tabungan umum (tanpa target, atau targetnya sudah dihapus)
const goalOf = (id) => settings.goals.find((g) => g.id === id);
const bucketOf = (s) => (s.g && goalOf(s.g) ? s.g : '');
const bucketTotal = (id) => settings.savings.filter((s) => bucketOf(s) === id).reduce((a, s) => a + s.amount, 0);
const bucketName = (id) => (id ? goalOf(id).name : 'Tabungan umum');
const savedWhere = (test) => settings.savings.filter((s) => test(fromDateInput(s.date))).reduce((a, s) => a + s.amount, 0);
const savedInMonth = (idx) => savedWhere((ms) => monthIndexOf(ms) === idx);
const savedInDay = (key) => savedWhere((ms) => dayKey(ms) === key);
const savedFromPlan = (idx) => settings.savings.filter((s) => s.m === planKey(idx)).reduce((a, s) => a + s.amount, 0);

// Sisa anggaran bulan itu yang belum dipindahkan ke tabungan
const planLeft = (idx) => planTotal(idx) - budgetedSpent(idx) - savedFromPlan(idx);
// Uang yang benar-benar ada: tabungan tidak boleh membuat saldo minus
const savable = (idx) => Math.max(0, Math.min(balanceBeforeMonth(idx + 1), balanceBeforeMonth(currentMonthIndex() + 1)));
function monthClosing(idx) {
  const cur = currentMonthIndex();
  return idx < cur || (idx === cur && new Date().getDate() === daysInMonth(cur));
}

function renameInPlans(old, name) {
  Object.values(settings.plans).forEach((p) => {
    if (!(old in p.alloc)) return;
    const v = p.alloc[old];
    delete p.alloc[old];
    p.alloc[name] = (p.alloc[name] || 0) + v;
  });
}

/* ---------- Pie ---------- */
// Warna mengikuti kategori (urutan di Pengaturan), bukan peringkat nominal
function colorSlots(names) {
  const order = settings.cats[OUT];
  const pos = (n) => { const i = order.indexOf(n); return i < 0 ? 1000 : i; };
  const used = {};
  const slots = {};
  names.slice().sort((a, b) => pos(a) - pos(b) || a.localeCompare(b)).forEach((n) => {
    let s = pos(n) % 8;
    while (used[s]) s = (s + 1) % 8;
    used[s] = true;
    slots[n] = s + 1;
  });
  return slots;
}

// entries: [[nama, nominal]] terurut dari terbesar. Hasil: potongan pie dan warna untuk setiap nama.
function pieModel(entries, rest) {
  const top = entries.length > PIE_MAX + 1 ? entries.slice(0, PIE_MAX) : entries;
  const tail = entries.slice(top.length);
  const slots = colorSlots(top.map((e) => e[0]));
  const colors = {};
  const parts = top.map(([name, value]) => {
    colors[name] = 'var(--c' + slots[name] + ')';
    return { name, value, slot: slots[name], color: colors[name], ink: 'var(--c' + slots[name] + '-ink)' };
  }).sort((a, b) => a.slot - b.slot);
  if (tail.length) {
    tail.forEach((e) => { colors[e[0]] = 'var(--c-other)'; });
    parts.push({ name: 'Kategori lain (' + tail.length + ')', value: tail.reduce((a, e) => a + e[1], 0), color: 'var(--c-other)', ink: 'var(--c-other-ink)' });
  }
  if (rest && rest.value > 0) parts.push({ name: rest.name, value: rest.value, color: 'var(--c-rest)', ink: 'var(--fg)' });
  return { parts, colors };
}

function pieHtml(parts, title) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  if (!(total > 0)) return '';
  const pct = (v) => { const x = (v / total) * 100; return x > 0 && x < 1 ? '<1%' : Math.round(x) + '%'; };
  const pt = (a, r) => (100 + r * Math.sin(a)).toFixed(2) + ' ' + (100 - r * Math.cos(a)).toFixed(2);
  let angle = 0;
  let labels = '';
  const shapes = parts.map((p) => {
    const from = angle;
    const to = angle + (p.value / total) * 2 * Math.PI;
    angle = to;
    const mid = (from + to) / 2;
    if (p.value / total >= 0.07) {
      const [x, y] = (p.value === total ? '100 100' : pt(mid, 64)).split(' ');
      labels += '<text x="' + x + '" y="' + y + '" style="fill:' + p.ink + '">' + pct(p.value) + '</text>';
    }
    const text = p.name + ': ' + fmtRp(p.value) + ' (' + pct(p.value) + ')';
    const attrs = ' class="slice" data-action="pie-pick" data-label="' + esc(text) + '" style="fill:' + p.color + '"><title>' + esc(text) + '</title>';
    return p.value === total
      ? '<circle cx="100" cy="100" r="96"' + attrs + '</circle>'
      : '<path d="M100 100L' + pt(from, 96) + 'A96 96 0 ' + (to - from > Math.PI ? 1 : 0) + ' 1 ' + pt(to, 96) + 'Z"' + attrs + '</path>';
  }).join('');
  const base = 'Total ' + fmtRp(total);
  return '<div class="pie"><svg viewBox="0 0 200 200" role="img" aria-label="' + esc(title + '. ' + parts.map((p) => p.name + ' ' + pct(p.value)).join(', ')) + '">' +
    shapes + '<g class="pie-labels" aria-hidden="true">' + labels + '</g></svg>' +
    '<div class="pie-read" aria-live="polite" data-base="' + esc(base) + '">' + esc(base) + '</div>' +
    '<div class="small muted">Ketuk potongan untuk melihat nominalnya.</div></div>';
}

function pickSlice(el) {
  const pie = el.closest('.pie');
  const read = pie.querySelector('.pie-read');
  const on = !el.classList.contains('on');
  pie.querySelectorAll('.slice').forEach((s) => s.classList.remove('on'));
  pie.classList.toggle('picked', on);
  if (on) el.classList.add('on');
  read.textContent = on ? el.dataset.label : read.dataset.base;
}

const swatch = (color) => '<i class="sw" style="background:' + color + '"></i>';

/* ---------- Kartu anggaran ---------- */
function budgetListHtml(idx, colors) {
  const plan = planOf(idx);
  const spent = spentByCategory(idx);
  return Object.keys(plan.alloc).sort((a, b) => plan.alloc[b] - plan.alloc[a]).map((c) => {
    const cap = plan.alloc[c];
    const used = spent[c] || 0;
    const ratio = used / cap;
    const cls = ratio > 1 ? 'over' : ratio >= 0.8 ? 'warn' : '';
    return '<div class="cat"><div class="top"><b>' + (colors ? swatch(colors[c]) : '') + esc(c) + '</b>' +
      '<span class="' + (used > cap ? 'out' : '') + '">' + (used > cap ? 'Lebih ' + fmtRp(used - cap) : 'Sisa ' + fmtRp(cap - used)) + '</span></div>' +
      '<div class="progress"><div class="' + cls + '" style="width:' + Math.min(100, ratio * 100) + '%"></div></div>' +
      '<div class="small muted cat-note">Terpakai ' + fmtRp(used) + ' dari ' + fmtRp(cap) + ' (' + Math.round(ratio * 100) + '%)</div></div>';
  }).join('');
}

function unbudgetedHtml(idx) {
  const plan = planOf(idx);
  const spent = spentByCategory(idx);
  const rows = Object.keys(spent).filter((c) => !(c in plan.alloc)).sort((a, b) => spent[b] - spent[a]);
  if (!rows.length) return '';
  return '<div class="card"><h2>Pengeluaran tanpa anggaran</h2>' +
    '<div class="small muted">Kategori ini belum diberi anggaran, jadi tidak mengurangi anggaran mana pun.</div>' +
    rows.map((c) => '<div class="line"><span>' + esc(c) + '</span><span>' + fmtRp(spent[c]) + '</span></div>').join('') + '</div>';
}

function leftoverCard(idx) {
  if (!planTotal(idx)) return '';
  const left = planLeft(idx);
  const saved = savedFromPlan(idx);
  let body = '<div class="line"><span>' + (saved > 0 ? 'Sisa yang belum ditabung' : 'Sisa anggaran') + '</span><span class="' + (left < 0 ? 'out' : '') + '">' +
    (left < 0 ? 'Lebih ' + fmtRp(-left) : fmtRp(left)) + '</span></div>';
  if (saved > 0) body += '<div class="line"><span>Sudah jadi tabungan</span><span class="in">' + fmtRp(saved) + '</span></div>';
  if (!monthClosing(idx)) {
    body += '<div class="small muted">Mulai hari terakhir ' + monthLabel(idx) + ', sisa ini bisa kamu jadikan tabungan.</div>';
  } else if (left > 0) {
    body += savable(idx) > 0
      ? '<div class="btns" style="margin-top:12px"><button class="btn block" data-action="save-left" data-value="' + idx + '">Jadikan tabungan</button>' +
        (planOf(idx).kept ? '<div class="small muted">Kamu memilih membiarkannya di saldo. Masih bisa ditabung kapan saja.</div>'
          : '<button class="btn outline block" data-action="keep-left" data-value="' + idx + '">Biarkan di saldo</button>') + '</div>'
      : '<div class="small muted">Saldo tidak tersisa, jadi belum ada uang yang bisa ditabung.</div>';
  }
  return '<div class="card"><h2>Sisa anggaran ' + monthLabel(idx) + '</h2>' + body + '</div>';
}

function savingsCard() {
  const total = savingsTotal();
  const rows = settings.savings.slice().sort((a, b) => b.date.localeCompare(a.date));
  return '<div class="card"><h2>Tabungan</h2><div class="big">' + fmtRp(total) + '</div>' +
    '<div class="small muted">Uang di tabungan dipisahkan dari saldo dan tidak dihitung sebagai pengeluaran.</div>' +
    (settings.goals.length && total > 0 ? '<div class="line"><span>Tabungan umum (tanpa target)</span><span>' + fmtRp(bucketTotal('')) + '</span></div>' : '') +
    '<div class="two-btn" style="margin:12px 0"><button class="btn" data-action="put-saving" data-value="">Tambah</button>' +
    (total > 0 ? '<button class="btn outline" data-action="take-saving" data-value="">Ambil</button>' : '') + '</div>' +
    rows.map((s) => '<div class="cat-row"><span class="grow"><b>' + (s.amount < 0 ? 'Diambil ke saldo' : s.m ? 'Sisa ' + monthLabel(planKeyIndex(s.m)) : 'Dari saldo') + '</b><small>' +
      esc(new Date(fromDateInput(s.date)).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + (settings.goals.length ? ' • ' + bucketName(bucketOf(s)) : '')) + '</small></span>' +
      '<span class="amt ' + (s.amount > 0 ? 'in' : 'out') + '">' + (s.amount > 0 ? '+' : '-') + fmtRp(Math.abs(s.amount)) + '</span>' +
      (settings.goals.length ? '<button class="icon-btn sm" data-action="assign-saving" data-value="' + esc(s.id) + '" aria-label="Ubah target catatan ini">' + icon('edit') + '</button>' : '') +
      '<button class="icon-btn sm" data-action="del-saving" data-value="' + esc(s.id) + '" aria-label="Batalkan catatan tabungan">' + icon('close') + '</button></div>').join('') + '</div>';
}

function goalNote(g, saved) {
  const need = g.target - saved;
  if (need <= 0) return 'Target tercapai';
  let note = 'Kurang ' + fmtRp(need);
  if (g.due) {
    const label = new Date(fromDateInput(g.due)).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    if (g.due < toDateInput(Date.now())) note += '. Tenggat ' + label + ' sudah lewat';
    else {
      const months = Math.max(1, monthIndexOf(fromDateInput(g.due)) - currentMonthIndex());
      note += '. Tabung ' + fmtRp(Math.ceil(need / months)) + ' per bulan sampai ' + label;
    }
  }
  return note;
}

function goalsCard() {
  return '<div class="card"><h2>Target tabungan</h2>' +
    (settings.goals.length ? '' : '<div class="small muted">Buat target, misalnya dana darurat Rp 10.000.000, lalu pantau progresnya.</div>') +
    settings.goals.map((g) => {
      const saved = bucketTotal(g.id);
      const pct = Math.floor((saved / g.target) * 100);
      const btn = (action, text) => '<button class="btn outline sm" data-action="' + action + '" data-value="' + esc(g.id) + '">' + text + '</button>';
      return '<div class="cat goal"><div class="top"><b>' + esc(g.name) + '</b><span>' + pct + '%</span></div>' +
        '<div class="progress" role="progressbar" aria-label="' + esc(g.name) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.min(100, pct) + '"><div style="width:' + Math.min(100, (saved / g.target) * 100) + '%"></div></div>' +
        '<div class="small cat-note">' + fmtRp(saved) + ' dari ' + fmtRp(g.target) + '</div>' +
        '<div class="small muted">' + esc(goalNote(g, saved)) + '</div>' +
        '<div class="goal-btns">' + btn('put-saving', 'Tabung') + (saved > 0 ? btn('take-saving', 'Ambil') : '') + btn('goal-edit', 'Ubah') + '</div></div>';
    }).join('') +
    '<div style="margin-top:16px"><button class="btn block" data-action="goal-new">Tambah target</button></div></div>';
}

// Pengingat di Beranda: sisa anggaran yang belum diputuskan
function leftoverBanner() {
  const cur = currentMonthIndex();
  const idx = [cur, cur - 1].find((i) => monthClosing(i) && planTotal(i) > 0 && !planOf(i).kept && planLeft(i) > 0 && savable(i) > 0);
  if (idx === undefined) return '';
  return '<div class="card" style="margin-top:12px"><h2>Sisa anggaran ' + monthLabel(idx) + ': ' + fmtRp(planLeft(idx)) + '</h2>' +
    '<div class="two-btn"><button class="btn" data-action="save-left" data-value="' + idx + '">Jadikan tabungan</button>' +
    '<button class="btn outline" data-action="keep-left" data-value="' + idx + '">Biarkan di saldo</button></div></div>';
}

function renderBudget() {
  const idx = ui.month;
  const plan = planOf(idx);
  const total = planTotal(idx);
  const fund = planFund(idx, plan.withOpening);
  const free = fund - total;
  const head = monthSelector() + '<div class="stack">';
  if (!total) {
    const legacy = settings.budget > 0 ? '<div class="small muted" style="margin-top:8px">Selama belum dibagi, Beranda memakai anggaran bulanan ' + fmtRp(settings.budget) + ' dari Pengaturan.</div>' : '';
    return head + '<div class="card"><h2>Bagi pemasukan ke anggaran</h2>' +
      '<div class="line"><span>Pemasukan ' + monthLabel(idx) + '</span><span class="in">' + fmtRp(fund) + '</span></div>' +
      '<div class="muted small">Pilih kategori dan tentukan jatahnya. Setiap pengeluaran di kategori itu langsung mengurangi anggarannya.</div>' + legacy +
      '<div style="margin-top:12px"><button class="btn block" data-action="plan-edit">Buat anggaran</button></div></div>' +
      goalsCard() + savingsCard() + '</div>';
  }
  const entries = Object.keys(plan.alloc).map((c) => [c, plan.alloc[c]]).sort((a, b) => b[1] - a[1]);
  const pie = pieModel(entries, { name: 'Belum dibagi', value: free });
  const left = total - budgetedSpent(idx);
  return head +
    '<div class="card hero"><div class="lbl">Sisa anggaran ' + monthLabel(idx) + '</div><div class="big">' + (left < 0 ? '-' : '') + fmtRp(Math.abs(left)) + '</div>' +
    '<div class="small opening">Terpakai ' + fmtRp(total - left) + ' dari ' + fmtRp(total) + '</div></div>' +
    '<div class="card"><h2>Pembagian pemasukan</h2>' +
    '<div class="line"><span>' + (plan.withOpening ? 'Pemasukan + saldo awal' : 'Pemasukan') + '</span><span>' + fmtRp(fund) + '</span></div>' +
    '<div class="line"><span>Sudah dibagi</span><span>' + fmtRp(total) + '</span></div>' +
    '<div class="line"><span>' + (free < 0 ? 'Anggaran melebihi dana' : 'Belum dibagi') + '</span><span class="' + (free < 0 ? 'out' : '') + '">' + fmtRp(Math.abs(free)) + '</span></div>' +
    pieHtml(pie.parts, 'Pembagian pemasukan') +
    (free > 0 ? '<div class="small muted pie-rest">' + swatch('var(--c-rest)') + 'Belum dibagi. Warna lain dijelaskan di daftar kategori di bawah.</div>' : '') +
    '<div style="margin-top:12px"><button class="btn block" data-action="plan-edit">Ubah pembagian</button></div></div>' +
    '<div class="card"><h2>Anggaran per kategori</h2>' + budgetListHtml(idx, pie.colors) + '</div>' +
    unbudgetedHtml(idx) + leftoverCard(idx) + goalsCard() + savingsCard() + '</div>';
}

/* ---------- Form pembagian anggaran ---------- */
let planDraft = null;

function openPlan() {
  const plan = planOf(ui.month);
  planDraft = { idx: ui.month, alloc: Object.assign({}, plan.alloc), withOpening: !!plan.withOpening };
  renderPlanSheet();
  $('#overlay').hidden = false;
}

const planDraftTotal = () => Object.values(planDraft.alloc).reduce((a, v) => a + v, 0);
const pctText = (v, fund) => (fund > 0 && v > 0 ? String(Math.round((v / fund) * 1000) / 10).replace('.', ',') : '');

function renderPlanSheet() {
  const d = planDraft;
  const fund = planFund(d.idx, d.withOpening);
  const cats = settings.cats[OUT].concat(Object.keys(d.alloc).filter((c) => !settings.cats[OUT].includes(c)));
  const prev = Object.keys(planOf(d.idx - 1).alloc).length > 0;
  const chosen = cats.filter((c) => c in d.alloc);
  const top = $('#sheet').scrollTop;
  $('#sheet').innerHTML = '<h2>Anggaran ' + monthLabel(d.idx) + '</h2>' +
    '<div id="plan-sum" class="plan-sum"></div>' +
    '<div class="chips">' + chip('Sertakan saldo awal bulan', 'plan-opening', '1', d.withOpening) +
    (prev ? chip('Salin bulan lalu', 'plan-copy', '1', false) : '') + '</div>' +
    '<div class="field"><span>Pilih kategori</span><div class="chips">' +
    cats.map((c) => '<button class="chip' + (c in d.alloc ? ' active' : '') + '" aria-pressed="' + (c in d.alloc) + '" data-action="plan-cat" data-value="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div></div>' +
    chosen.map((c) => '<div class="field"><span>' + esc(c) + '</span><div class="plan-row">' +
      '<div class="money">Rp&nbsp;<input data-money data-plan-amt="' + esc(c) + '" aria-label="Nominal ' + esc(c) + '" inputmode="numeric" autocomplete="off" placeholder="0" value="' + (d.alloc[c] ? d.alloc[c].toLocaleString('id-ID') : '') + '"></div>' +
      '<div class="money pct"><input data-plan-pct="' + esc(c) + '" aria-label="Persen ' + esc(c) + '" inputmode="decimal" autocomplete="off" placeholder="0" value="' + pctText(d.alloc[c], fund) + '"' + (fund > 0 ? '' : ' disabled') + '>%</div></div></div>').join('') +
    (chosen.length ? '<div style="margin-top:12px"><button class="btn text" data-action="plan-split">Bagi rata sisa dana ke kategori yang kosong</button></div>' : '') +
    '<div class="actions"><button class="btn outline" data-action="sheet-cancel">Batal</button><button class="btn" data-action="plan-save">Simpan</button></div>';
  $('#sheet').scrollTop = top;
  updatePlanSum();
}

function updatePlanSum() {
  const fund = planFund(planDraft.idx, planDraft.withOpening);
  const free = fund - planDraftTotal();
  $('#plan-sum').innerHTML = '<div class="line"><span>Dana</span><span>' + fmtRp(fund) + '</span></div>' +
    '<div class="line"><span>' + (free < 0 ? 'Melebihi dana' : 'Belum dibagi') + '</span><span class="' + (free < 0 ? 'out' : '') + '">' + fmtRp(Math.abs(free)) + '</span></div>';
}

function savePlan() {
  const d = planDraft;
  const key = planKey(d.idx);
  const alloc = {};
  Object.keys(d.alloc).forEach((c) => { if (d.alloc[c] > 0) alloc[c] = d.alloc[c]; });
  if (Object.keys(alloc).length) {
    const old = settings.plans[key] || {};
    settings.plans[key] = { alloc };
    if (d.withOpening) settings.plans[key].withOpening = true;
    if (old.kept) settings.plans[key].kept = true;
  } else delete settings.plans[key];
  saveSettings();
  closeSheet();
  render();
  toast(Object.keys(alloc).length ? 'Anggaran disimpan' : 'Anggaran bulan ini dikosongkan');
}

/* ---------- Form tabungan ---------- */
// mode 'left' = dari sisa anggaran bulan idx, 'put' = dari saldo, 'take' = ambil ke saldo; g = target ('' = umum)
let savingDraft = null;

function savingMax(d) {
  if (d.mode === 'take') return bucketTotal(d.g);
  return d.mode === 'left' ? Math.min(planLeft(d.idx), savable(d.idx)) : savable(currentMonthIndex());
}

function openSaving(d) {
  if (d.mode === 'take' && !(bucketTotal(d.g) > 0)) {
    const filled = settings.goals.find((g) => bucketTotal(g.id) > 0);
    if (filled) d.g = filled.id;
  }
  const max = savingMax(d);
  if (!(max > 0)) { toast(d.mode === 'put' ? 'Saldo tidak tersisa untuk ditabung' : 'Tidak ada sisa yang bisa dipindahkan'); return; }
  savingDraft = d;
  d.text = d.mode === 'left' ? max.toLocaleString('id-ID') : '';
  renderSavingSheet();
  $('#overlay').hidden = false;
}

function renderSavingSheet() {
  const d = savingDraft;
  const max = savingMax(d);
  const take = d.mode === 'take';
  const buckets = [''].concat(settings.goals.map((g) => g.id)).filter((id) => !take || bucketTotal(id) > 0);
  const info = take ? 'Uang kembali ke saldo hari ini.'
    : d.mode === 'put' ? 'Uang dipindahkan dari saldo ke tabungan hari ini.'
    : 'Sisa anggaran ' + monthLabel(d.idx) + ' dipindahkan dari saldo ke tabungan.' + (max < planLeft(d.idx) ? ' Dibatasi saldo yang ada.' : '');
  $('#sheet').innerHTML = '<h2>' + (take ? 'Ambil dari tabungan' : d.mode === 'put' ? 'Tambah tabungan' : 'Jadikan tabungan') + '</h2>' +
    '<div class="small muted">' + info + ' Maksimal ' + fmtRp(max) + '.</div>' +
    (settings.goals.length ? '<div class="field"><span>' + (take ? 'Ambil dari' : 'Simpan ke') + '</span><div class="chips">' +
      buckets.map((id) => chip(esc(bucketName(id)), 'saving-goal', esc(id), id === d.g)).join('') + '</div></div>' : '') +
    '<label class="field"><span>Nominal</span><div class="money">Rp&nbsp;<input id="saving-amt" data-money inputmode="numeric" autocomplete="off" placeholder="0" value="' + d.text + '"></div></label>' +
    '<div class="actions"><button class="btn outline" data-action="sheet-cancel">Batal</button><button class="btn" data-action="saving-save">' + (take ? 'Ambil' : 'Tabung') + '</button></div>';
}

function saveSaving() {
  const d = savingDraft;
  const max = savingMax(d);
  const amount = parseMoney($('#saving-amt').value);
  if (!(amount > 0)) { toast('Isi nominal dulu'); return; }
  if (amount > max) { toast('Maksimal ' + fmtRp(max)); return; }
  const goal = goalOf(d.g);
  const before = bucketTotal(d.g);
  const entry = { id: newId(), m: '', date: toDateInput(Date.now()), amount: d.mode === 'take' ? -amount : amount };
  if (d.mode === 'left') {
    // Dicatat di akhir bulan asalnya, supaya saldo akhir bulan itu sudah tanpa uang tabungan
    const last = planKey(d.idx) + '-' + pad(daysInMonth(d.idx));
    entry.m = planKey(d.idx);
    if (last < entry.date) entry.date = last;
  }
  if (goal) entry.g = goal.id;
  settings.savings.push(entry);
  saveSettings();
  closeSheet();
  render();
  toast(d.mode === 'take' ? fmtRp(amount) + ' kembali ke saldo'
    : goal && before < goal.target && before + amount >= goal.target ? 'Selamat, target ' + goal.name + ' tercapai!'
    : fmtRp(amount) + ' masuk ' + (goal ? goal.name : 'tabungan'));
}

/* ---------- Form target tabungan ---------- */
let goalDraft = null; // { id } atau { id: null }

function openGoal(id) {
  const g = goalOf(id) || { name: '', target: 0, due: '' };
  goalDraft = { id: id || null };
  $('#sheet').innerHTML = '<h2>' + (id ? 'Ubah target' : 'Tambah target') + '</h2>' +
    '<label class="field"><span>Nama target</span><input id="goal-name" type="text" maxlength="' + MAX_GOAL_LEN + '" autocomplete="off" placeholder="Dana darurat" value="' + esc(g.name) + '"></label>' +
    '<label class="field"><span>Nominal target</span><div class="money">Rp&nbsp;<input id="goal-target" data-money inputmode="numeric" autocomplete="off" placeholder="0" value="' + (g.target ? g.target.toLocaleString('id-ID') : '') + '"></div></label>' +
    '<label class="field"><span>Tenggat (opsional)</span><input id="goal-due" type="date" value="' + esc(g.due || '') + '"></label>' +
    '<div class="actions">' + (id ? '<button class="btn danger" data-action="goal-del">Hapus</button>' : '') +
    '<button class="btn outline" data-action="sheet-cancel">Batal</button><button class="btn" data-action="goal-save">Simpan</button></div>';
  $('#overlay').hidden = false;
}

function saveGoal() {
  const name = $('#goal-name').value.trim().replace(/\s+/g, ' ');
  const target = parseMoney($('#goal-target').value);
  const due = $('#goal-due').value;
  if (!name) { toast('Tulis nama target dulu'); return; }
  if (!(target > 0)) { toast('Isi nominal target dulu'); return; }
  if (settings.goals.some((g) => g.id !== goalDraft.id && g.name.toLowerCase() === name.toLowerCase())) { toast('Nama target sudah ada'); return; }
  const data = { id: goalDraft.id || newId(), name, target };
  if (due) data.due = due;
  // Bila target dihapus di perangkat lain saat form terbuka, target dibuat lagi
  if (goalOf(data.id)) settings.goals = settings.goals.map((g) => (g.id === data.id ? data : g));
  else settings.goals.push(data);
  saveSettings();
  closeSheet();
  render();
  toast('Target disimpan');
}

function openAssign(id) {
  const s = settings.savings.find((x) => x.id === id);
  if (!s) return;
  $('#sheet').innerHTML = '<h2>Pindahkan catatan</h2><div class="small muted">Pilih target untuk ' + fmtRp(Math.abs(s.amount)) + ' ini.</div><div class="chips">' +
    [''].concat(settings.goals.map((g) => g.id)).map((g) => '<button class="chip' + (g === bucketOf(s) ? ' active' : '') + '" data-action="assign-pick" data-id="' + esc(id) + '" data-value="' + esc(g) + '">' + esc(bucketName(g)) + '</button>').join('') +
    '</div><div class="actions"><button class="btn outline" data-action="sheet-cancel">Batal</button></div>';
  $('#overlay').hidden = false;
}

function assignSaving(id, g) {
  const s = settings.savings.find((x) => x.id === id);
  if (!s) { closeSheet(); return; }
  const from = bucketOf(s);
  if (from !== g) {
    // Tidak boleh ada target (atau tabungan umum) yang isinya jadi minus
    if (bucketTotal(from) - s.amount < 0 || bucketTotal(g) + s.amount < 0) { toast('Tidak bisa dipindahkan, isi tabungannya tidak cukup'); return; }
    if (g) s.g = g; else delete s.g;
    saveSettings();
    toast('Dipindahkan ke ' + bucketName(g));
  }
  closeSheet();
  render();
}

/* ---------- Petunjuk di form transaksi ---------- */
function categoryHint() {
  const el = $('#f-budget');
  if (!el || !draft) return;
  el.className = 'limit-hint small muted';
  el.textContent = '';
  if (draft.type !== OUT || !draft.date) return;
  const idx = monthIndexOf(fromDateInput(draft.date));
  const cap = planOf(idx).alloc[draft.category];
  if (!cap) return;
  const left = cap - (spentByCategory(idx, draft.id)[draft.category] || 0) - parseMoney(draft.amountText);
  if (left < 0) el.className = 'limit-hint small out';
  el.textContent = left < 0
    ? 'Melebihi anggaran ' + draft.category + ' sebesar ' + fmtRp(-left)
    : 'Sisa anggaran ' + draft.category + ' setelah ini: ' + fmtRp(left);
}

/* ---------- Event ---------- */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const value = el.dataset.value;
  switch (el.dataset.action) {
    case 'pie-pick': pickSlice(el); break;
    case 'plan-edit': openPlan(); break;
    case 'plan-cat':
      if (value in planDraft.alloc) delete planDraft.alloc[value];
      else planDraft.alloc[value] = 0;
      renderPlanSheet();
      break;
    case 'plan-opening': planDraft.withOpening = !planDraft.withOpening; renderPlanSheet(); break;
    case 'plan-copy': planDraft.alloc = Object.assign({}, planOf(planDraft.idx - 1).alloc); renderPlanSheet(); break;
    case 'plan-split': {
      const empty = Object.keys(planDraft.alloc).filter((c) => !planDraft.alloc[c]);
      const share = Math.floor((planFund(planDraft.idx, planDraft.withOpening) - planDraftTotal()) / (empty.length || 1));
      if (!empty.length) { toast('Semua kategori terpilih sudah terisi'); break; }
      if (share <= 0) { toast('Tidak ada sisa dana untuk dibagi'); break; }
      empty.forEach((c) => { planDraft.alloc[c] = share; });
      renderPlanSheet();
      break;
    }
    case 'plan-save': savePlan(); break;
    case 'save-left': openSaving({ mode: 'left', idx: Number(value), g: '' }); break;
    case 'keep-left':
      settings.plans[planKey(Number(value))].kept = true;
      saveSettings();
      render();
      toast('Sisa anggaran tetap di saldo');
      break;
    case 'put-saving': openSaving({ mode: 'put', g: value }); break;
    case 'take-saving': openSaving({ mode: 'take', g: value }); break;
    case 'saving-goal':
      savingDraft.text = $('#saving-amt').value;
      savingDraft.g = value;
      renderSavingSheet();
      break;
    case 'assign-saving': openAssign(value); break;
    case 'assign-pick': assignSaving(el.dataset.id, value); break;
    case 'goal-new':
      if (settings.goals.length >= MAX_GOALS) toast('Maksimal ' + MAX_GOALS + ' target');
      else openGoal('');
      break;
    case 'goal-edit': openGoal(value); break;
    case 'goal-save': saveGoal(); break;
    case 'goal-del':
      if (!confirm('Hapus target ini? Uangnya tetap ada di tabungan umum.')) break;
      settings.savings.forEach((s) => { if (s.g === goalDraft.id) delete s.g; });
      settings.goals = settings.goals.filter((g) => g.id !== goalDraft.id);
      saveSettings();
      closeSheet();
      render();
      toast('Target dihapus');
      break;
    case 'saving-save': saveSaving(); break;
    case 'del-saving': {
      const s = settings.savings.find((x) => x.id === value);
      if (!s) break;
      if (bucketTotal(bucketOf(s)) - s.amount < 0) { toast('Tabungan ini sudah diambil sebagian. Batalkan pengambilannya dulu.'); break; }
      if (!confirm('Batalkan catatan tabungan ini? Saldo akan dihitung ulang.')) break;
      settings.savings = settings.savings.filter((x) => x.id !== value);
      saveSettings();
      render();
      toast('Catatan tabungan dibatalkan');
      break;
    }
  }
});

document.addEventListener('input', (e) => {
  if (!planDraft) return;
  const el = e.target;
  const fund = planFund(planDraft.idx, planDraft.withOpening);
  const row = el.closest('.plan-row');
  if (el.dataset.planAmt !== undefined) {
    const v = parseMoney(el.value);
    planDraft.alloc[el.dataset.planAmt] = v;
    row.querySelector('[data-plan-pct]').value = pctText(v, fund);
  } else if (el.dataset.planPct !== undefined) {
    const p = Math.min(1000, Math.max(0, parseFloat(el.value.replace(',', '.')) || 0));
    const v = Math.round((fund * p) / 100);
    planDraft.alloc[el.dataset.planPct] = v;
    row.querySelector('[data-plan-amt]').value = v ? v.toLocaleString('id-ID') : '';
  } else return;
  updatePlanSum();
});
