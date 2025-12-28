// Dark To-Do app with grouping for Planned and collapsible groups.
// Persistent in localStorage.

(function () {
  const KEY = 'dark_todo_v1';

  // sample defaults
  const defaults = [
    { id: 1, text: 'FINISH FLAT', list: 'tasks', due: '2025-12-01', important: false, myday: false, done: false },
    { id: 2, text: 'pay fee by coming sunday', list: 'tasks', due: addDaysISO(todayISO(), 1), important: false, myday: true, done: false },
    { id: 3, text: 'FINISH DBMS', list: 'tasks', due: '2025-12-16', important: false, myday: false, done: false },
    { id: 4, text: 'FINISH OS', list: 'tasks', due: '2025-12-31', important: false, myday: false, done: false },
    { id: 5, text: 'FINISH DS', list: 'tasks', due: '2026-01-15', important: false, myday: false, done: false },
  ];

  // load / save
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : defaults.slice();
    } catch (e) { return defaults.slice(); }
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(tasks)); }

  // helpers for dates
  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function toDate(d) { return d ? new Date(d + 'T00:00:00') : null; }
  function addDaysISO(iso, days) { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + days); return d.toISOString().slice(0,10); }
  function formatFriendly(iso) { if(!iso) return ''; const d=new Date(iso+'T00:00:00'); return d.toLocaleDateString(undefined, { weekday:'short', day:'numeric', month:'short', year:'numeric' }); }

  // week boundaries (Monday - Friday) for current week
  function weekBoundaries(dateISO) {
    const d = new Date(dateISO + 'T00:00:00');
    const day = d.getDay(); // 0 Sun, 1 Mon ...
    // compute Monday of this week
    const diffToMon = (day === 0) ? -6 : 1 - day; // if Sun -> previous Monday
    const mon = new Date(d); mon.setDate(d.getDate() + diffToMon);
    const fri = new Date(mon); fri.setDate(mon.getDate() + 4);
    return { mon: mon.toISOString().slice(0,10), fri: fri.toISOString().slice(0,10) };
  }

  // DOM refs
  const els = {
    sectionTitle: document.getElementById('sectionTitle'),
    sectionSubtitle: document.getElementById('sectionSubtitle'),
    todayDate: document.getElementById('todayDate'),
    addBtn: document.getElementById('addBtn'),
    taskInput: document.getElementById('taskInput'),
    dueInput: document.getElementById('dueInput'),
    contentArea: document.getElementById('contentArea'),
    suggestionList: document.getElementById('suggestionList'),
    navItems: document.querySelectorAll('.nav-item'),
    quickAddMyDay: document.getElementById('quickAddMyDay'),
    search: document.getElementById('search'),
  };

  let tasks = load();
  let section = 'myday'; // myday, important, planned, tasks

  // initial UI
  document.getElementById('todayDate').textContent = new Date().toLocaleDateString();
  document.getElementById('sectionSubtitle').textContent = '';

  // render
  function render() {
    // header
    els.sectionTitle.textContent = section === 'myday' ? 'My Day' :
      section === 'important' ? 'Important' :
      section === 'planned' ? 'Planned' : 'All Tasks';
    // subtitle
    els.sectionSubtitle.textContent = '';

    // clear content
    els.contentArea.innerHTML = '';

    if (section === 'planned') {
      renderPlanned();
    } else {
      renderList(normalizeForSection(section));
    }

    renderSuggestions();
  }

  // returns filtered tasks for non-planned sections
  function normalizeForSection(sec) {
    const query = (els.search && els.search.value || '').toLowerCase().trim();
    return tasks.filter(t => {
      if (sec === 'myday') return t.myday || isDueToday(t.due);
      if (sec === 'important') return t.important;
      if (sec === 'tasks') return true;
      return true;
    }).filter(t => !query || t.text.toLowerCase().includes(query));
  }

  // is due today
  function isDueToday(iso) { if (!iso) return false; return iso === todayISO(); }

  // render generic list
  function renderList(list) {
    if (list.length === 0) {
      const empty = document.createElement('div'); empty.className = 'group-empty'; empty.textContent = 'No tasks';
      els.contentArea.appendChild(empty);
      return;
    }
    list.sort((a,b) => (a.due || '').localeCompare(b.due || '') || a.text.localeCompare(b.text));
    list.forEach(t => {
      const row = makeTaskRow(t);
      els.contentArea.appendChild(row);
    });
  }

  // PlANNED: groups -> Earlier, Tomorrow, This Week (Mon-Fri), Later
  function renderPlanned() {
    const q = (els.search && els.search.value || '').toLowerCase().trim();
    const today = todayISO();
    const tomorrow = addDaysISO(today, 1);
    const { mon, fri } = weekBoundaries(today);

    // categorize
    const earlier = [], tom = [], thisWeek = [], later = [];
    tasks.forEach(t => {
      if (!t.due) return; // planned page shows tasks with dates
      if (q && !t.text.toLowerCase().includes(q)) return;
      const d = t.due;
      if (d < today) earlier.push(t);
      else if (d === tomorrow) tom.push(t);
      else if (d >= mon && d <= fri) thisWeek.push(t);
      else later.push(t);
    });

    appendGroup('Earlier', earlier);
    appendGroup('Tomorrow', tom);
    appendGroup(`${formatRange(mon, fri)}`, thisWeek);
    appendGroup('Later', later);
  }

  function formatRange(a, b) {
    // output like "Mon, 1 Dec to Fri, 5 Dec"
    const ad = new Date(a+'T00:00:00'), bd = new Date(b+'T00:00:00');
    const opc = { weekday:'short', day:'numeric', month:'short' };
    return `${ad.toLocaleDateString(undefined, opc)} to ${bd.toLocaleDateString(undefined, opc)}`;
  }

  function appendGroup(title, arr) {
    const group = document.createElement('div'); group.className = 'group';
    const head = document.createElement('div'); head.className = 'group-header';
    const left = document.createElement('div'); left.textContent = `${title} ${arr.length ? arr.length : ''}`;
    const chev = document.createElement('div'); chev.textContent = '▾';
    head.appendChild(left); head.appendChild(chev);
    const body = document.createElement('div'); body.className = 'group-body';

    if (arr.length === 0) {
      const empty = document.createElement('div'); empty.className='group-empty'; empty.textContent = '—';
      body.appendChild(empty);
    } else {
      arr.sort((a,b) => (a.due||'').localeCompare(b.due||'') || a.text.localeCompare(b.text));
      arr.forEach(t => body.appendChild(makeTaskRow(t)));
    }

    head.addEventListener('click', () => {
      const visible = body.style.display !== 'none';
      body.style.display = visible ? 'none' : '';
      chev.textContent = visible ? '▸' : '▾';
    });

    // default: expanded
    body.style.display = '';
    group.appendChild(head); group.appendChild(body);
    els.contentArea.appendChild(group);
  }

  // build task DOM row
  function makeTaskRow(t) {
    const row = document.createElement('div'); row.className = 'task-row';

    const left = document.createElement('div'); left.className = 'task-left';
    const cb = document.createElement('div'); cb.className = 'checkbox'; cb.textContent = t.done ? '✓' : '';
    cb.title = 'Mark complete';
    cb.addEventListener('click', () => { t.done = !t.done; save(); render(); });

    const txtWrap = document.createElement('div');
    const title = document.createElement('div'); title.className = 'task-title'; title.textContent = t.text;
    const meta = document.createElement('div'); meta.className = 'meta';
    if (t.myday) {
      const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = 'My Day'; meta.appendChild(tag);
    }
    if (t.list && t.list !== 'tasks') {
      const tag2 = document.createElement('span'); tag2.className = 'tag'; tag2.textContent = t.list; meta.appendChild(tag2);
    }
    if (t.due) {
      const due = document.createElement('span'); due.className='due'; due.textContent = '📅 ' + formatFriendly(t.due); meta.appendChild(due);
    }
    txtWrap.appendChild(title); txtWrap.appendChild(meta);

    left.appendChild(cb); left.appendChild(txtWrap);

    const actions = document.createElement('div'); actions.className = 'actions';

    const star = document.createElement('button'); star.className = 'icon-btn';
    star.innerHTML = t.important ? '★' : '☆';
    star.title = 'Important';
    star.addEventListener('click', () => { t.important = !t.important; save(); render(); });

    const edit = document.createElement('button'); edit.className = 'icon-btn'; edit.textContent = '✎'; edit.title = 'Edit';
    edit.addEventListener('click', () => {
      const newText = prompt('Edit task', t.text);
      if (newText !== null) { t.text = newText.trim() || t.text; save(); render(); }
    });

    const addToMyDay = document.createElement('button'); addToMyDay.className = 'icon-btn'; addToMyDay.textContent = '+';
    addToMyDay.title = 'Add to My Day';
    addToMyDay.addEventListener('click', () => { t.myday = true; save(); render(); });

    const del = document.createElement('button'); del.className = 'icon-btn'; del.textContent = '🗑'; del.title = 'Delete';
    del.addEventListener('click', () => { tasks = tasks.filter(x => x.id !== t.id); save(); render(); });

    actions.appendChild(star); actions.appendChild(addToMyDay); actions.appendChild(edit); actions.appendChild(del);

    row.appendChild(left); row.appendChild(actions);
    return row;
  }

  // suggestions (overdue or no due date)
  function renderSuggestions() {
    els.suggestionList.innerHTML = '';
    const today = todayISO();
    const list = tasks.filter(t => !t.done && ( (t.due && t.due < today) || !t.due ) ).slice(0,8);
    if (list.length === 0) {
      const li = document.createElement('div'); li.className='group-empty'; li.textContent='No suggestions'; els.suggestionList.appendChild(li); return;
    }
    list.forEach(t => {
      const li = document.createElement('li'); li.className = 'suggestion-item';
      const txt = document.createElement('div'); txt.style.display='flex'; txt.style.flexDirection='column';
      const title = document.createElement('div'); title.textContent = t.text; const meta = document.createElement('div'); meta.className='meta'; meta.textContent = t.due ? formatFriendly(t.due) : 'No due date';
      txt.appendChild(title); txt.appendChild(meta);
      const btn = document.createElement('button'); btn.textContent = '+'; btn.className='icon-btn'; btn.title='Add to My Day';
      btn.addEventListener('click', () => { t.myday = true; save(); render(); });
      li.appendChild(txt); li.appendChild(btn);
      els.suggestionList.appendChild(li);
    });
  }

  // UI wiring
  els.addBtn.addEventListener('click', createTaskFromInputs);
  els.taskInput.addEventListener('keydown', e => { if (e.key === 'Enter') createTaskFromInputs(); });
  els.navItems.forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(nb => nb.classList.remove('active'));
    b.classList.add('active');
    section = b.dataset.section;
    render();
  }));
  els.quickAddMyDay.addEventListener('click', () => {
    const id = Date.now();
    tasks.push({ id, text: 'New My Day task', list: 'tasks', due: null, important: false, myday: true, done: false });
    save(); render();
  });

  els.search.addEventListener('input', () => render());

  function createTaskFromInputs() {
    const text = (els.taskInput.value || '').trim();
    const due = els.dueInput.value || null;
    if (!text) { alert('Enter a task'); return; }
    const id = Date.now();
    tasks.push({ id, text, list: 'tasks', due, important: false, myday: false, done: false });
    save();
    els.taskInput.value = ''; els.dueInput.value = '';
    render();
  }

  // init
  render();

})();
