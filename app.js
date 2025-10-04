// Minimal, readable todo app
// State
/** @typedef {{ id: string, text: string, completed: boolean }} Task */

const UI = {
  addForm: /** @type {HTMLFormElement} */ (document.getElementById('add-form')),
  taskInput: /** @type {HTMLInputElement} */ (document.getElementById('task-input')),
  addButton: /** @type {HTMLButtonElement} */ (document.getElementById('add-btn')),
  searchInput: /** @type {HTMLInputElement} */ (document.getElementById('search-input')),
  clearAll: /** @type {HTMLButtonElement} */ (document.getElementById('clear-all')),
  taskList: /** @type {HTMLUListElement} */ (document.getElementById('task-list')),
  error: /** @type {HTMLParagraphElement} */ (document.getElementById('error')),
};

const STORAGE_KEY = 'tasks.v2';

/** @type {Task[]} */
let tasks = [];

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    tasks = raw ? JSON.parse(raw) : [];
  } catch (err) {
    tasks = [];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function setError(message) {
  UI.error.textContent = message || '';
}

function createTaskElement(task) {
  const li = document.createElement('li');
  li.className = `task-item${task.completed ? ' completed' : ''}`;
  li.dataset.id = task.id;
  li.draggable = true;

  const check = document.createElement('input');
  check.type = 'checkbox';
  check.className = 'check';
  check.checked = task.completed;

  const title = document.createElement('div');
  title.className = 'title';

  const label = document.createElement('span');
  label.className = 'label';
  label.textContent = task.text;

  title.appendChild(label);

  const actions = document.createElement('div');
  actions.className = 'actions';

  const editBtn = document.createElement('button');
  editBtn.className = 'icon-btn';
  editBtn.title = 'Edit';
  editBtn.textContent = '✏️';

  const delBtn = document.createElement('button');
  delBtn.className = 'icon-btn danger';
  delBtn.title = 'Delete';
  delBtn.textContent = '🗑️';

  actions.appendChild(editBtn);
  actions.appendChild(delBtn);

  li.appendChild(check);
  li.appendChild(title);
  li.appendChild(actions);

  return li;
}

function render() {
  const filter = UI.searchInput.value.trim().toLowerCase();
  UI.taskList.innerHTML = '';

  const filtered = tasks.filter(t => t.text.toLowerCase().includes(filter));

  if (filtered.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = filter ? 'No matching tasks' : 'No tasks yet';
    UI.taskList.appendChild(empty);
    return;
  }

  for (const task of filtered) {
    UI.taskList.appendChild(createTaskElement(task));
  }
}

function addTask(text) {
  tasks.unshift({ id: generateId(), text: text.trim(), completed: false });
  saveTasks();
  render();
}

function updateTask(id, updater) {
  const index = tasks.findIndex(t => t.id === id);
  if (index === -1) return;
  const updated = { ...tasks[index] };
  updater(updated);
  tasks[index] = updated;
  saveTasks();
  render();
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  render();
}

// Inline edit helpers
function startInlineEdit(li) {
  const id = li.dataset.id;
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  const title = li.querySelector('.title');
  if (!title) return;
  title.innerHTML = '';

  const input = document.createElement('input');
  input.type = 'text';
  input.value = task.text;
  input.className = 'input';
  input.style.padding = '6px 10px';

  title.appendChild(input);
  input.focus();
  input.select();

  const commit = () => {
    const next = input.value.trim();
    if (next === '') {
      setError('Please enter a task');
      return;
    }
    updateTask(id, t => (t.text = next));
  };
  const cancel = () => render();

  input.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') commit();
    if (ev.key === 'Escape') cancel();
  });
  input.addEventListener('blur', commit);
}

// Drag & drop reordering
let dragId = null;

function reorderTasks(sourceId, targetId) {
  if (!sourceId || !targetId || sourceId === targetId) return;
  const from = tasks.findIndex(t => t.id === sourceId);
  const to = tasks.findIndex(t => t.id === targetId);
  if (from < 0 || to < 0) return;
  const [moved] = tasks.splice(from, 1);
  tasks.splice(to, 0, moved);
  saveTasks();
  render();
}

function setupEvents() {
  UI.addForm.addEventListener('submit', ev => {
    ev.preventDefault();
    const text = UI.taskInput.value.trim();
    if (!text) {
      setError('Please enter a task');
      return;
    }
    setError('');
    addTask(text);
    UI.taskInput.value = '';
    UI.taskInput.focus();
  });

  UI.searchInput.addEventListener('input', () => render());

  UI.clearAll.addEventListener('click', () => {
    const before = tasks.length;
    tasks = tasks.filter(t => !t.completed);
    if (tasks.length !== before) {
      saveTasks();
      render();
    }
  });

  // Event delegation for list actions
  UI.taskList.addEventListener('click', ev => {
    const target = ev.target;
    const li = target instanceof HTMLElement ? target.closest('li.task-item') : null;
    if (!li) return;
    const id = li.dataset.id;

    if (target instanceof HTMLInputElement && target.type === 'checkbox') {
      updateTask(id, t => (t.completed = target.checked));
      return;
    }

    if (target instanceof HTMLButtonElement) {
      if (target.textContent === '🗑️') {
        deleteTask(id);
        return;
      }
      if (target.textContent === '✏️') {
        startInlineEdit(li);
        return;
      }
    }
  });

  // Drag and drop
  UI.taskList.addEventListener('dragstart', ev => {
    const li = ev.target instanceof HTMLElement ? ev.target.closest('li.task-item') : null;
    if (!li) return;
    dragId = li.dataset.id || null;
    li.classList.add('dragging');
    ev.dataTransfer?.setData('text/plain', dragId || '');
  });
  UI.taskList.addEventListener('dragend', ev => {
    const li = ev.target instanceof HTMLElement ? ev.target.closest('li.task-item') : null;
    if (li) li.classList.remove('dragging');
    dragId = null;
  });
  UI.taskList.addEventListener('dragover', ev => {
    ev.preventDefault();
    const li = ev.target instanceof HTMLElement ? ev.target.closest('li.task-item') : null;
    if (!li) return;
    const overId = li.dataset.id || null;
    if (dragId && overId) {
      // Visual hint could be added; keep minimal here
    }
  });
  UI.taskList.addEventListener('drop', ev => {
    ev.preventDefault();
    const li = ev.target instanceof HTMLElement ? ev.target.closest('li.task-item') : null;
    if (!li) return;
    const overId = li.dataset.id || null;
    if (dragId && overId) reorderTasks(dragId, overId);
  });
}

// Init
loadTasks();
setupEvents();
render();
