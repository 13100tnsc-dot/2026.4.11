'use strict';

// ===== 定数 =====
const STORAGE_KEY        = 'kakeibo_transactions';
const MEMBERS_STORAGE_KEY = 'kakeibo_members';

const CATEGORIES = {
  expense: [
    { id: 'food',          label: '食費',       icon: '🍽️' },
    { id: 'eating_out',    label: '外食',        icon: '🍜' },
    { id: 'transport',     label: '交通費',      icon: '🚃' },
    { id: 'housing',       label: '住居費',      icon: '🏠' },
    { id: 'utilities',     label: '光熱費',      icon: '💡' },
    { id: 'communication', label: '通信費',      icon: '📱' },
    { id: 'medical',       label: '医療費',      icon: '🏥' },
    { id: 'education',     label: '教育費',      icon: '📚' },
    { id: 'clothing',      label: '衣類',        icon: '👔' },
    { id: 'entertainment', label: '娯楽',        icon: '🎮' },
    { id: 'daily',         label: '日用品',      icon: '🧴' },
    { id: 'insurance',     label: '保険',        icon: '🛡️' },
    { id: 'other_exp',     label: 'その他支出',  icon: '📦' },
  ],
  income: [
    { id: 'salary',     label: '給与',       icon: '💼' },
    { id: 'bonus',      label: 'ボーナス',   icon: '🎁' },
    { id: 'freelance',  label: '副業',       icon: '💻' },
    { id: 'investment', label: '投資',       icon: '📈' },
    { id: 'allowance',  label: '小遣い',     icon: '💰' },
    { id: 'other_inc',  label: 'その他収入', icon: '💵' },
  ],
};

const CHART_COLORS = [
  '#6366f1','#22c55e','#f59e0b','#ef4444','#3b82f6',
  '#ec4899','#14b8a6','#f97316','#8b5cf6','#06b6d4',
  '#84cc16','#a855f7','#f43f5e','#0ea5e9',
];

const MEMBER_ICONS = ['👤','👦','👧','👨','👩','👴','👵','🧒','👶'];

// ===== 状態 =====
const state = {
  transactions: [],
  members: [],          // [{ id, name }]
  currentYear:  new Date().getFullYear(),
  currentMonth: new Date().getMonth() + 1,
  pendingDeleteId: null,
  charts: {},           // { expense, member, trend }
};

// ===== ローカルストレージ =====
function loadData() {
  try {
    state.transactions = JSON.parse(localStorage.getItem(STORAGE_KEY)  || '[]');
    state.members      = JSON.parse(localStorage.getItem(MEMBERS_STORAGE_KEY) || '[]');
  } catch {
    state.transactions = [];
    state.members      = [];
  }
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.transactions));
}

function saveMembers() {
  localStorage.setItem(MEMBERS_STORAGE_KEY, JSON.stringify(state.members));
}

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

// ===== データ操作 =====
function addTransaction(tx) {
  state.transactions.push({ ...tx, id: generateId() });
  saveTransactions();
}

function deleteTransaction(id) {
  state.transactions = state.transactions.filter(t => t.id !== id);
  saveTransactions();
}

function addMember(name) {
  state.members.push({ id: generateId(), name: name.trim() });
  saveMembers();
}

function deleteMember(id) {
  state.members = state.members.filter(m => m.id !== id);
  saveMembers();
}

function getMonthTransactions(year, month) {
  const ym = `${year}-${String(month).padStart(2, '0')}`;
  return state.transactions.filter(t => t.date.startsWith(ym));
}

function sumByType(txList, type) {
  return txList.filter(t => t.type === type).reduce((s, t) => s + t.amount, 0);
}

// ===== カテゴリヘルパー =====
function getCategoryInfo(type, categoryId) {
  const list = CATEGORIES[type] || [];
  return list.find(c => c.id === categoryId) || { label: categoryId, icon: '❓' };
}

function getMemberName(memberId) {
  if (!memberId) return null;
  const m = state.members.find(m => m.id === memberId);
  return m ? m.name : null;
}

function getMemberIcon(idx) {
  return MEMBER_ICONS[idx % MEMBER_ICONS.length];
}

// ===== フォーマット =====
function formatAmount(n) {
  return '¥' + Math.abs(n).toLocaleString('ja-JP');
}

function formatDate(dateStr) {
  const [, m, d] = dateStr.split('-');
  return `${parseInt(m)}/${parseInt(d)}`;
}

function formatDiff(curr, prev) {
  if (prev === 0) return null;
  const diff = curr - prev;
  const pct  = Math.round(Math.abs(diff / prev) * 100);
  if (diff > 0) return { sign: '+', pct, cls: 'up' };
  if (diff < 0) return { sign: '-', pct, cls: 'down' };
  return { sign: '±', pct: 0, cls: 'flat' };
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ===== UI: カテゴリ選択肢 =====
function updateCategoryOptions(type) {
  const sel = document.getElementById('transaction-category');
  sel.innerHTML = '<option value="">選択してください</option>';
  CATEGORIES[type].forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat.id;
    opt.textContent = `${cat.icon} ${cat.label}`;
    sel.appendChild(opt);
  });
}

// ===== UI: メンバー選択肢 =====
function updateMemberOptions() {
  const sel = document.getElementById('transaction-member');
  sel.innerHTML = '<option value="">未設定</option>';
  state.members.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.name;
    sel.appendChild(opt);
  });
}

// ===== UI: 月ラベル =====
function updateMonthLabel() {
  document.getElementById('current-month-label').textContent =
    `${state.currentYear}年 ${state.currentMonth}月`;
}

// ===== UI: サマリー =====
function updateSummary(txList) {
  const income  = sumByType(txList, 'income');
  const expense = sumByType(txList, 'expense');
  const balance = income - expense;

  document.getElementById('total-income').textContent  = formatAmount(income);
  document.getElementById('total-expense').textContent = formatAmount(expense);

  const balEl = document.getElementById('balance');
  balEl.textContent = (balance >= 0 ? '' : '-') + formatAmount(balance);
  balEl.classList.toggle('negative', balance < 0);
}

// ===== UI: 取引一覧 =====
function updateTransactionsList(txList) {
  const container  = document.getElementById('transactions-list');
  const filterType = document.getElementById('filter-type').value;

  let filtered = filterType ? txList.filter(t => t.type === filterType) : txList;
  filtered = filtered.slice().sort((a, b) => b.date.localeCompare(a.date));

  if (filtered.length === 0) {
    container.innerHTML = '<p class="empty-msg">取引データがありません</p>';
    return;
  }

  container.innerHTML = '';
  filtered.forEach(tx => {
    const info       = getCategoryInfo(tx.type, tx.category);
    const memberName = getMemberName(tx.member);
    const sign       = tx.type === 'income' ? '+' : '-';
    const item       = document.createElement('div');
    item.className   = `transaction-item ${tx.type}`;
    item.dataset.id  = tx.id;

    item.innerHTML = `
      <div class="transaction-icon">${info.icon}</div>
      <div class="transaction-details">
        <div class="transaction-category">${info.label}</div>
        <div class="transaction-memo">${escapeHtml(tx.memo || '(メモなし)')}</div>
        <div class="transaction-meta">
          ${memberName ? `<span class="transaction-member-badge">${escapeHtml(memberName)}</span>` : ''}
          <span class="transaction-date">${formatDate(tx.date)}</span>
        </div>
      </div>
      <div class="transaction-amount">${sign}${formatAmount(tx.amount)}</div>
      <button class="transaction-delete" data-id="${tx.id}" aria-label="削除">✕</button>
    `;
    container.appendChild(item);
  });
}

// ===== UI: 支出円グラフ =====
function updateExpenseChart(txList) {
  const expenses  = txList.filter(t => t.type === 'expense');
  const noDataMsg = document.getElementById('chart-no-data');
  const canvas    = document.getElementById('expense-chart');

  if (expenses.length === 0) {
    noDataMsg.style.display = 'block';
    canvas.style.display = 'none';
    if (state.charts.expense) { state.charts.expense.destroy(); state.charts.expense = null; }
    return;
  }

  noDataMsg.style.display = 'none';
  canvas.style.display = 'block';

  const byCategory = {};
  expenses.forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
  });

  const labels = [], data = [], colors = [];
  Object.entries(byCategory).forEach(([catId, amount], i) => {
    const info = getCategoryInfo('expense', catId);
    labels.push(`${info.icon} ${info.label}`);
    data.push(amount);
    colors.push(CHART_COLORS[i % CHART_COLORS.length]);
  });

  if (state.charts.expense) state.charts.expense.destroy();

  state.charts.expense = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: { font: { size: 10 }, boxWidth: 10, padding: 8 },
        },
        tooltip: { callbacks: { label: ctx => ` ${formatAmount(ctx.raw)}` } },
      },
    },
  });
}

// ===== UI: カテゴリ別内訳 =====
function updateCategoryBreakdown(txList) {
  const container = document.getElementById('category-breakdown');

  const byCategory = {};
  txList.forEach(t => {
    if (!byCategory[t.category]) byCategory[t.category] = { type: t.type, amount: 0, count: 0 };
    byCategory[t.category].amount += t.amount;
    byCategory[t.category].count++;
  });

  if (Object.keys(byCategory).length === 0) {
    container.innerHTML = '<p class="empty-msg">データがありません</p>';
    return;
  }

  const maxAmount = Math.max(...Object.values(byCategory).map(v => v.amount));
  const entries = Object.entries(byCategory).sort((a, b) => b[1].amount - a[1].amount);

  container.innerHTML = '';
  entries.forEach(([catId, { type, amount, count }]) => {
    const info = getCategoryInfo(type, catId);
    const pct  = maxAmount > 0 ? Math.round((amount / maxAmount) * 100) : 0;
    const el   = document.createElement('div');
    el.className = 'category-item';
    el.innerHTML = `
      <div class="category-item-header">
        <div class="category-item-label">
          <span class="category-item-icon">${info.icon}</span>${info.label}
        </div>
        <div class="category-item-right">
          <div class="category-item-amount ${type}">${formatAmount(amount)}</div>
          <div class="category-item-count">${count}件</div>
        </div>
      </div>
      <div class="category-bar-bg">
        <div class="category-bar-fill ${type}" style="width:${pct}%"></div>
      </div>
    `;
    container.appendChild(el);
  });
}

// ===== UI: 家族別グラフ =====
function updateMemberChart(txList) {
  const noDataMsg = document.getElementById('member-chart-no-data');
  const canvas    = document.getElementById('member-chart');
  const expenses  = txList.filter(t => t.type === 'expense' && t.member);

  if (expenses.length === 0 || state.members.length === 0) {
    noDataMsg.style.display = 'block';
    canvas.style.display = 'none';
    if (state.charts.member) { state.charts.member.destroy(); state.charts.member = null; }
    return;
  }

  noDataMsg.style.display = 'none';
  canvas.style.display = 'block';

  const byMember = {};
  expenses.forEach(t => {
    byMember[t.member] = (byMember[t.member] || 0) + t.amount;
  });

  const labels = [], data = [], colors = [];
  Object.entries(byMember).forEach(([memberId, amount], i) => {
    const name = getMemberName(memberId);
    if (!name) return;
    labels.push(name);
    data.push(amount);
    colors.push(CHART_COLORS[(i + 4) % CHART_COLORS.length]);
  });

  if (state.charts.member) state.charts.member.destroy();

  state.charts.member = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: { font: { size: 10 }, boxWidth: 10, padding: 8 },
        },
        tooltip: { callbacks: { label: ctx => ` ${formatAmount(ctx.raw)}` } },
      },
    },
  });
}

// ===== UI: 家族別内訳 =====
function updateMemberBreakdown(txList) {
  const container = document.getElementById('member-breakdown');

  if (state.members.length === 0) {
    container.innerHTML = '<p class="empty-msg">家族メンバーを追加してください</p>';
    return;
  }

  const byMember = {};
  state.members.forEach(m => {
    byMember[m.id] = { name: m.name, expense: 0, income: 0, count: 0 };
  });

  // 未設定分
  const unassigned = { name: '未設定', expense: 0, income: 0, count: 0 };
  txList.forEach(t => {
    const target = (t.member && byMember[t.member]) ? byMember[t.member] : unassigned;
    if (t.type === 'expense') target.expense += t.amount;
    else target.income += t.amount;
    target.count++;
  });

  const allEntries = [...Object.values(byMember), ...(unassigned.count > 0 ? [unassigned] : [])];
  const maxExp = Math.max(...allEntries.map(v => v.expense), 1);

  if (allEntries.every(e => e.count === 0)) {
    container.innerHTML = '<p class="empty-msg">データがありません</p>';
    return;
  }

  container.innerHTML = '';
  allEntries.forEach((entry, i) => {
    if (entry.count === 0 && entry.name !== '未設定') return;
    const pct = Math.round((entry.expense / maxExp) * 100);
    const icon = entry.name === '未設定' ? '❓' : getMemberIcon(i);
    const el = document.createElement('div');
    el.className = 'category-item';
    el.innerHTML = `
      <div class="category-item-header">
        <div class="category-item-label">
          <span class="category-item-icon">${icon}</span>${escapeHtml(entry.name)}
        </div>
        <div class="category-item-right">
          <div class="category-item-amount">${formatAmount(entry.expense)}</div>
          <div class="category-item-count">${entry.count}件</div>
        </div>
      </div>
      <div class="category-bar-bg">
        <div class="category-bar-fill member" style="width:${pct}%"></div>
      </div>
    `;
    container.appendChild(el);
  });
}

// ===== UI: 前月比・前年同月比 =====
function getPrevMonth(year, month) {
  if (month === 1) return { year: year - 1, month: 12 };
  return { year, month: month - 1 };
}

function renderCompareBlock(containerId, curr, prev, currLabel, prevLabel) {
  const container = document.getElementById(containerId);

  const currIncome  = sumByType(curr, 'income');
  const currExpense = sumByType(curr, 'expense');
  const prevIncome  = sumByType(prev, 'income');
  const prevExpense = sumByType(prev, 'expense');
  const currBal     = currIncome - currExpense;
  const prevBal     = prevIncome - prevExpense;

  if (curr.length === 0 && prev.length === 0) {
    container.innerHTML = '<p class="empty-msg">データがありません</p>';
    return;
  }

  function diffTag(curr, prev) {
    const d = formatDiff(curr, prev);
    if (!d) return '';
    const arrow = d.sign === '+' ? '▲' : (d.sign === '-' ? '▼' : '±');
    return `<span class="compare-diff ${d.cls}">${arrow} ${d.pct}%</span>`;
  }

  const maxVal = Math.max(currIncome, currExpense, prevIncome, prevExpense, 1);

  function barHeight(val) {
    return Math.max(Math.round((val / maxVal) * 40), val > 0 ? 3 : 0);
  }

  container.innerHTML = `
    <div class="compare-row">
      <div class="compare-label">収入</div>
      <div class="compare-value">${formatAmount(currIncome)}</div>
      ${diffTag(currIncome, prevIncome)}
      <div class="compare-bar-wrap">
        <div class="compare-bar-col">
          <div class="compare-bar income-bar" style="height:${barHeight(prevIncome)}px"></div>
          <div class="compare-bar-label">${prevLabel}</div>
        </div>
        <div class="compare-bar-col">
          <div class="compare-bar income-bar" style="height:${barHeight(currIncome)}px;opacity:1"></div>
          <div class="compare-bar-label">${currLabel}</div>
        </div>
      </div>
    </div>
    <div class="compare-row">
      <div class="compare-label">支出</div>
      <div class="compare-value">${formatAmount(currExpense)}</div>
      ${diffTag(currExpense, prevExpense)}
      <div class="compare-bar-wrap">
        <div class="compare-bar-col">
          <div class="compare-bar expense-bar" style="height:${barHeight(prevExpense)}px"></div>
          <div class="compare-bar-label">${prevLabel}</div>
        </div>
        <div class="compare-bar-col">
          <div class="compare-bar expense-bar" style="height:${barHeight(currExpense)}px;opacity:1"></div>
          <div class="compare-bar-label">${currLabel}</div>
        </div>
      </div>
    </div>
    <div class="compare-row">
      <div class="compare-label">収支</div>
      <div class="compare-value" style="color:${currBal >= 0 ? 'var(--balance-color)' : 'var(--expense-color)'}">${currBal >= 0 ? '' : '-'}${formatAmount(currBal)}</div>
      ${diffTag(currBal, prevBal)}
    </div>
  `;
}

function updateCompareTab() {
  const { currentYear: y, currentMonth: m } = state;
  const curr = getMonthTransactions(y, m);

  // 前月
  const pm = getPrevMonth(y, m);
  const prev = getMonthTransactions(pm.year, pm.month);
  renderCompareBlock('mom-compare', curr, prev,
    `${m}月`, `${pm.month}月`);

  // 前年同月
  const prevYear = getMonthTransactions(y - 1, m);
  renderCompareBlock('yoy-compare', curr, prevYear,
    `${y}年`, `${y - 1}年`);

  updateTrendChart();
}

// ===== UI: 月次推移グラフ =====
function updateTrendChart() {
  const { currentYear: y, currentMonth: m } = state;

  // 直近6ヶ月
  const months = [];
  for (let i = 5; i >= 0; i--) {
    let month = m - i;
    let year  = y;
    while (month <= 0) { month += 12; year--; }
    months.push({ year, month });
  }

  const incomeData  = months.map(({ year, month }) => sumByType(getMonthTransactions(year, month), 'income'));
  const expenseData = months.map(({ year, month }) => sumByType(getMonthTransactions(year, month), 'expense'));
  const labels      = months.map(({ month }) => `${month}月`);

  const canvas = document.getElementById('trend-chart');
  if (state.charts.trend) state.charts.trend.destroy();

  state.charts.trend = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: '収入',
          data: incomeData,
          backgroundColor: 'rgba(34,197,94,0.7)',
          borderRadius: 4,
        },
        {
          label: '支出',
          data: expenseData,
          backgroundColor: 'rgba(239,68,68,0.7)',
          borderRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { font: { size: 10 }, boxWidth: 10, padding: 8 } },
        tooltip: { callbacks: { label: ctx => ` ${formatAmount(ctx.raw)}` } },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: v => v >= 10000 ? `${Math.round(v / 1000)}k` : v,
            font: { size: 10 },
          },
          grid: { color: 'rgba(0,0,0,0.05)' },
        },
        x: { ticks: { font: { size: 10 } }, grid: { display: false } },
      },
    },
  });
}

// ===== UI: 家族メンバーリスト =====
function renderMemberList() {
  const container = document.getElementById('member-list');
  if (state.members.length === 0) {
    container.innerHTML = '<p class="empty-msg">メンバーがいません</p>';
    return;
  }

  container.innerHTML = '';
  state.members.forEach((m, i) => {
    const item = document.createElement('div');
    item.className = 'member-item';
    item.innerHTML = `
      <span class="member-item-icon">${getMemberIcon(i)}</span>
      <span class="member-item-name">${escapeHtml(m.name)}</span>
      <button class="member-delete-btn" data-id="${m.id}" aria-label="${escapeHtml(m.name)}を削除">✕</button>
    `;
    container.appendChild(item);
  });
}

// ===== 全体再描画 =====
function render() {
  updateMonthLabel();
  updateMemberOptions();
  const txList = getMonthTransactions(state.currentYear, state.currentMonth);
  updateSummary(txList);
  updateTransactionsList(txList);
  updateExpenseChart(txList);
  updateCategoryBreakdown(txList);
  updateMemberChart(txList);
  updateMemberBreakdown(txList);
  updateCompareTab();
}

// ===== ドロワー =====
function openDrawer() {
  document.getElementById('transaction-drawer').classList.add('open');
  document.getElementById('drawer-overlay').classList.add('open');
}

function closeDrawer() {
  document.getElementById('transaction-drawer').classList.remove('open');
  document.getElementById('drawer-overlay').classList.remove('open');
}

// ===== モーダル =====
function openDeleteModal(id) {
  state.pendingDeleteId = id;
  document.getElementById('delete-modal').classList.add('open');
  document.getElementById('modal-overlay').classList.add('open');
}

function closeDeleteModal() {
  state.pendingDeleteId = null;
  document.getElementById('delete-modal').classList.remove('open');
  document.getElementById('modal-overlay').classList.remove('open');
}

function openMemberModal() {
  renderMemberList();
  document.getElementById('member-modal').classList.add('open');
  document.getElementById('modal-overlay').classList.add('open');
}

function closeMemberModal() {
  document.getElementById('member-modal').classList.remove('open');
  document.getElementById('modal-overlay').classList.remove('open');
}

// ===== イベント =====
function initEvents() {
  // 月ナビ
  document.getElementById('prev-month').addEventListener('click', () => {
    if (state.currentMonth === 1) { state.currentMonth = 12; state.currentYear--; }
    else state.currentMonth--;
    render();
  });

  document.getElementById('next-month').addEventListener('click', () => {
    if (state.currentMonth === 12) { state.currentMonth = 1; state.currentYear++; }
    else state.currentMonth++;
    render();
  });

  // タブ切り替え
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');

      // タブ切り替え時にグラフをリフレッシュ
      if (btn.dataset.tab === 'category' || btn.dataset.tab === 'member' || btn.dataset.tab === 'compare') {
        render();
      }
    });
  });

  // FAB
  document.getElementById('fab-add').addEventListener('click', openDrawer);
  document.getElementById('drawer-overlay').addEventListener('click', closeDrawer);

  // 種別トグル
  document.querySelectorAll('.type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('transaction-type').value = btn.dataset.type;
      updateCategoryOptions(btn.dataset.type);
    });
  });

  // 取引フォーム送信
  document.getElementById('transaction-form').addEventListener('submit', e => {
    e.preventDefault();
    const type     = document.getElementById('transaction-type').value;
    const date     = document.getElementById('transaction-date').value;
    const category = document.getElementById('transaction-category').value;
    const amount   = parseInt(document.getElementById('transaction-amount').value, 10);
    const member   = document.getElementById('transaction-member').value;
    const memo     = document.getElementById('transaction-memo').value.trim();

    if (!date || !category || !amount || amount <= 0) return;

    addTransaction({ type, date, category, amount, member: member || null, memo });

    // リセット
    document.getElementById('transaction-category').value = '';
    document.getElementById('transaction-amount').value = '';
    document.getElementById('transaction-memo').value = '';
    document.getElementById('transaction-member').value = '';

    const [y, m] = date.split('-').map(Number);
    state.currentYear  = y;
    state.currentMonth = m;

    closeDrawer();
    render();
  });

  // 取引削除
  document.getElementById('transactions-list').addEventListener('click', e => {
    const btn = e.target.closest('.transaction-delete');
    if (btn) openDeleteModal(btn.dataset.id);
  });

  // フィルター
  document.getElementById('filter-type').addEventListener('change', () => {
    updateTransactionsList(getMonthTransactions(state.currentYear, state.currentMonth));
  });

  // 削除モーダル
  document.getElementById('modal-cancel').addEventListener('click', () => {
    closeDeleteModal();
  });

  document.getElementById('modal-overlay').addEventListener('click', () => {
    closeDeleteModal();
    closeMemberModal();
  });

  document.getElementById('modal-confirm').addEventListener('click', () => {
    if (state.pendingDeleteId) {
      deleteTransaction(state.pendingDeleteId);
      closeDeleteModal();
      render();
    }
  });

  // 家族メンバーモーダル
  document.getElementById('btn-member').addEventListener('click', openMemberModal);

  document.getElementById('modal-member-close').addEventListener('click', () => {
    closeMemberModal();
    render();
  });

  document.getElementById('btn-add-member').addEventListener('click', () => {
    const input = document.getElementById('new-member-name');
    const name  = input.value.trim();
    if (!name) return;
    addMember(name);
    input.value = '';
    renderMemberList();
    updateMemberOptions();
  });

  document.getElementById('new-member-name').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('btn-add-member').click();
    }
  });

  document.getElementById('member-list').addEventListener('click', e => {
    const btn = e.target.closest('.member-delete-btn');
    if (btn) {
      deleteMember(btn.dataset.id);
      renderMemberList();
    }
  });

  // Escキー
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeDeleteModal();
      closeMemberModal();
      closeDrawer();
    }
  });
}

// ===== 初期化 =====
function init() {
  loadData();

  const today = new Date().toISOString().split('T')[0];
  document.getElementById('transaction-date').value = today;

  updateCategoryOptions('expense');
  updateMemberOptions();

  initEvents();
  render();
}

document.addEventListener('DOMContentLoaded', init);
