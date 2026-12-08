'use strict';
(() => {
  const KEY = 'simple-todo-public-v1';
  const periods = {morning: ['☀', '朝'], daytime: ['◷', '日中'], evening: ['◒', '夕方'], night: ['☾', '就寝前']};
  const $ = id => document.getElementById(id);
  const initial = () => [
    {id: 'initial-morning', title: '買い物リストを作る', period: 'morning', status: 'pending'},
    {id: 'initial-evening', title: 'メールに返信する', period: 'evening', status: 'pending'},
    {id: 'initial-night', title: '部屋を片付ける', period: 'night', status: 'pending'}
  ];
  let tasks = [], filter = 'all', editing = null, deleting = null, storageBlocked = false;
  function storageError(message) { $('storage-error').textContent = message; $('storage-error').hidden = false; }
  function persist(next) {
    if (storageBlocked) { storageError('保存データを読み込めませんでした。データ保護のため変更を止めています。ブラウザの保存設定や保存データを確認してください。'); return false; }
    try { localStorage.setItem(KEY, JSON.stringify(next)); tasks = next; $('storage-error').hidden = true; return true; }
    catch { storageError('保存できませんでした。変更は反映していません。ブラウザの保存設定や空き容量を確認してください。'); return false; }
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) { tasks = initial(); persist(tasks); return; }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || !parsed.every(t => t && typeof t.id === 'string' && typeof t.title === 'string' && t.title.trim() && t.title.length <= 120 && Object.hasOwn(periods, t.period) && ['pending','done'].includes(t.status)) || new Set(parsed.map(t => t.id)).size !== parsed.length) throw new Error('Invalid data');
      tasks = parsed;
    } catch { storageBlocked = true; storageError('保存データを読み込めませんでした。元のデータは上書きしていません。ブラウザの保存設定や保存データを確認してください。'); }
  }
  function announce(text) { $('announcement').textContent = text; }
  function element(tag, className, text) { const el = document.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = text; return el; }
  function render() {
    const done = tasks.filter(t => t.status === 'done').length;
    $('total-count').textContent = tasks.length;
    $('progress-text').textContent = `${done} / ${tasks.length} 件完了`;
    $('progress').max = tasks.length || 1; $('progress').value = done;
    const visible = tasks.filter(t => filter === 'all' || t.status === filter);
    $('visible-count').textContent = `${visible.length} 件`;
    const list = $('task-list'); list.replaceChildren();
    for (const [period, [icon, label]] of Object.entries(periods)) {
      const group = visible.filter(t => t.period === period);
      if (!group.length) continue;
      const heading = element('h3', 'period-heading');
      const symbol = element('span', 'period-icon', icon); symbol.setAttribute('aria-hidden', 'true'); heading.append(symbol, document.createTextNode(label)); list.append(heading);
      for (const task of group) {
        const row = element('article', `task ${task.status === 'done' ? 'done' : ''}`);
        const toggle = element('button', 'toggle', task.status === 'done' ? '✓' : ''); toggle.type = 'button';
        toggle.setAttribute('aria-label', `${task.title}を${task.status === 'done' ? '未着手' : '完了'}にする`); toggle.setAttribute('aria-pressed', String(task.status === 'done'));
        toggle.addEventListener('click', () => {
          const status = task.status === 'done' ? 'pending' : 'done';
          if (persist(tasks.map(t => t.id === task.id ? {...t, status} : t))) {
            if (editing === task.id) $('edit-status').value = status;
            render(); announce(`${task.title}を${status === 'done' ? '完了' : '未着手'}にしました`);
            const buttons = [...list.querySelectorAll('.toggle')];
            (buttons.find(b => b.getAttribute('aria-label').startsWith(task.title + 'を')) || document.querySelector(`[data-filter="${filter}"]`)).focus();
          }
        });
        const main = element('div', 'task-main'); main.append(element('p', 'task-title', task.title), element('span', 'badge', task.status === 'done' ? '完了' : '未着手'));
        const actions = element('div', 'task-actions');
        const edit = element('button', '', '編集'); edit.type = 'button'; edit.setAttribute('aria-label', `${task.title}を編集`); edit.addEventListener('click', () => startEdit(task));
        const remove = element('button', '', '削除'); remove.type = 'button'; remove.setAttribute('aria-label', `${task.title}を削除`); remove.addEventListener('click', () => { deleting = task.id; $('delete-title').textContent = task.title; $('delete-dialog').showModal(); $('delete-cancel').focus(); });
        actions.append(edit, remove); row.append(toggle, main, actions); list.append(row);
      }
    }
    if (!visible.length) list.append(element('p', 'empty', tasks.length ? 'このステータスのタスクはありません。' : 'まだタスクがありません。フォームから追加しましょう。'));
  }
  function clearForm() {
    editing = null; $('todo-form').reset(); $('form-heading').textContent = 'タスクを登録'; $('submit-button').textContent = 'タスクを追加'; $('cancel-edit').hidden = true; $('edit-status-wrap').hidden = true; $('title-error').textContent = ''; $('title').removeAttribute('aria-invalid');
  }
  function startEdit(task) {
    editing = task.id; $('title').value = task.title; $('period').value = task.period; $('edit-status').value = task.status; $('form-heading').textContent = 'タスクを編集'; $('submit-button').textContent = '変更を保存'; $('cancel-edit').hidden = false; $('edit-status-wrap').hidden = false; $('title-error').textContent = ''; $('title').removeAttribute('aria-invalid'); $('title').focus(); $('todo-form').scrollIntoView({block:'nearest'});
  }
  $('todo-form').addEventListener('submit', event => {
    event.preventDefault(); const title = $('title').value.trim();
    if (!title) { $('title-error').textContent = 'タイトルを入力してください。'; $('title').setAttribute('aria-invalid', 'true'); $('title').focus(); return; }
    const period = $('period').value;
    const next = editing ? tasks.map(t => t.id === editing ? {...t, title, period, status: $('edit-status').value} : t) : [...tasks, {id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`, title, period, status: 'pending'}];
    if (persist(next)) { const edited = Boolean(editing); clearForm(); render(); announce(edited ? '変更を保存しました。' : 'タスクを追加しました。'); $('title').focus(); }
  });
  $('title').addEventListener('input', () => { if ($('title').value.trim()) { $('title-error').textContent = ''; $('title').removeAttribute('aria-invalid'); } });
  $('cancel-edit').addEventListener('click', () => { clearForm(); $('title').focus(); });
  function setFilter(next) {
    filter = next;
    $('hide-completed').checked = filter === 'pending';
    document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
    render();
  }
  document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => setFilter(button.dataset.filter)));
  $('hide-completed').addEventListener('change', () => setFilter($('hide-completed').checked ? 'pending' : 'all'));
  $('delete-cancel').addEventListener('click', () => $('delete-dialog').close());
  $('delete-dialog').addEventListener('close', () => { deleting = null; });
  $('delete-confirm').addEventListener('click', () => {
    if (deleting && persist(tasks.filter(t => t.id !== deleting))) { if (editing === deleting) clearForm(); $('delete-dialog').close(); render(); announce('タスクを削除しました。'); document.querySelector(`[data-filter="${filter}"]`).focus(); }
  });
  load(); render();
})();
