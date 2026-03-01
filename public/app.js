// ─── API 설정 ────────────────────────────────────────────────────────
const API_BASE_URL = 'http://localhost:5000/api/todos';

// ─── 상태 ────────────────────────────────────────────────────────
let todos = [];  // [{ _id, title, description, completed, createdAt, updatedAt }]
let filter = 'all';
let editingId = null;

// ─── 유틸 ────────────────────────────────────────────────────────
function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ─── API 호출 함수 ────────────────────────────────────────────────────────
async function apiRequest(url, options = {}) {
  try {
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    });
    
    let data;
    try {
      data = await response.json();
    } catch (e) {
      // JSON 파싱 실패 시 빈 객체 반환
      data = {};
    }
    
    if (!response.ok) {
      throw new Error(data.message || `요청 실패 (${response.status})`);
    }
    
    return data;
  } catch (error) {
    console.error('API 요청 오류:', error);
    throw error;
  }
}

// ─── 렌더링 ──────────────────────────────────────────────────────
function render() {
  const list = document.getElementById('todo-list');
  const visible = todos.filter(t =>
    filter === 'all' ? true : filter === 'done' ? t.completed : !t.completed
  );

  document.getElementById('total').textContent = todos.length;
  document.getElementById('done-count').textContent = todos.filter(t => t.completed).length;
  document.getElementById('remain').textContent = todos.filter(t => !t.completed).length;

  if (visible.length === 0) {
    list.innerHTML = `<div class="empty">
      <div class="empty-icon">✦</div>
      <p>${filter === 'done' ? '완료된 항목이 없어요.' : '할일이 없어요. 추가해 보세요!'}</p>
    </div>`;
    return;
  }

  list.innerHTML = '';
  visible.forEach(todo => {
    const item = document.createElement('div');
    item.className = 'todo-item' + (todo.completed ? ' done' : '');
    item.dataset.id = todo._id;
    const isEditing = editingId === todo._id;

    item.innerHTML = `
      <div class="check-box ${todo.completed ? 'checked' : ''}" data-action="toggle" data-id="${todo._id}"></div>
      ${isEditing
        ? `<input class="edit-input" id="edit-input-${todo._id}" value="${escapeHtml(todo.title)}" data-id="${todo._id}" />`
        : `<span class="todo-text">${escapeHtml(todo.title)}</span>`
      }
      <div class="actions">
        ${isEditing
          ? `<button class="icon-btn save" data-action="save" data-id="${todo._id}" title="저장">✓</button>`
          : `<button class="icon-btn edit" data-action="edit" data-id="${todo._id}" title="수정">✎</button>`
        }
        <button class="icon-btn del" data-action="delete" data-id="${todo._id}" title="삭제">✕</button>
      </div>
    `;
    list.appendChild(item);

    if (isEditing) {
      const inp = document.getElementById(`edit-input-${todo._id}`);
      if (inp) {
        inp.focus();
        inp.select();
        inp.addEventListener('keydown', e => {
          if (e.key === 'Enter') saveEdit(todo._id);
          if (e.key === 'Escape') { editingId = null; render(); }
        });
      }
    }
  });
}

// ─── 이벤트 위임 ─────────────────────────────────────────────────
function setupEventListeners() {
  const todoList = document.getElementById('todo-list');
  if (todoList) {
    todoList.addEventListener('click', e => {
      const el = e.target.closest('[data-action]');
      if (!el) return;
      const { action, id } = el.dataset;
      if (action === 'toggle') toggleTodo(id);
      if (action === 'edit') { editingId = id; render(); }
      if (action === 'save') saveEdit(id);
      if (action === 'delete') deleteTodo(id);
    });
  }

  const newTodoInput = document.getElementById('new-todo');
  if (newTodoInput) {
    newTodoInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') addTodo();
    });
  }
}

// ─── CRUD (백엔드 API) ────────────────────────────────────────────────────────

// 할일 목록 조회
async function fetchTodos() {
  try {
    const response = await apiRequest(API_BASE_URL);
    todos = response.data || [];
    todos.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); // 최신순 정렬
    render();
  } catch (error) {
    console.error('할일 조회 실패:', error);
    alert('할일을 불러오는데 실패했습니다.');
  }
}

// 할일 추가
async function addTodo() {
  const input = document.getElementById('new-todo');
  const title = input.value.trim();
  if (!title) return;
  
  input.value = '';
  
  try {
    await apiRequest(API_BASE_URL, {
      method: 'POST',
      body: JSON.stringify({ title })
    });
    await fetchTodos(); // 목록 새로고침
  } catch (error) {
    console.error('추가 실패:', error);
    alert('할일 추가에 실패했습니다.');
  }
}

// 완료 토글
async function toggleTodo(id) {
  const todo = todos.find(t => t._id === id);
  if (!todo) return;
  
  try {
    await apiRequest(`${API_BASE_URL}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ completed: !todo.completed })
    });
    await fetchTodos(); // 목록 새로고침
  } catch (error) {
    console.error('토글 실패:', error);
    alert('할일 상태 변경에 실패했습니다.');
  }
}

// 할일 수정
async function saveEdit(id) {
  const input = document.getElementById(`edit-input-${id}`);
  if (!input) return;
  
  const title = input.value.trim();
  if (!title) {
    alert('할일 제목을 입력해주세요.');
    return;
  }
  
  editingId = null;
  
  try {
    await apiRequest(`${API_BASE_URL}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ title })
    });
    await fetchTodos(); // 목록 새로고침
  } catch (error) {
    console.error('수정 실패:', error);
    alert('할일 수정에 실패했습니다.');
    render();
  }
}

// 할일 삭제
async function deleteTodo(id) {
  if (editingId === id) editingId = null;
  
  if (!confirm('정말 삭제하시겠습니까?')) return;
  
  try {
    await apiRequest(`${API_BASE_URL}/${id}`, {
      method: 'DELETE'
    });
    await fetchTodos(); // 목록 새로고침
  } catch (error) {
    console.error('삭제 실패:', error);
    alert('할일 삭제에 실패했습니다.');
  }
}

// 완료된 항목 일괄 삭제
async function clearDone() {
  const doneTodos = todos.filter(t => t.completed);
  if (doneTodos.length === 0) return;
  
  if (!confirm(`완료된 ${doneTodos.length}개의 할일을 모두 삭제하시겠습니까?`)) return;
  
  try {
    await apiRequest(`${API_BASE_URL}/completed`, {
      method: 'DELETE'
    });
    await fetchTodos(); // 목록 새로고침
  } catch (error) {
    console.error('일괄 삭제 실패:', error);
    alert('완료된 할일 삭제에 실패했습니다.');
  }
}

// 필터 설정
function setFilter(f, btn) {
  filter = f;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  render();
}

// ─── 전역 노출 ───────────────────────────────────────────────────
window.addTodo = addTodo;
window.clearDone = clearDone;
window.setFilter = setFilter;

// ─── 초기화 ──────────────────────────────────────────────────────
// 페이지 로드 시 초기화
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  fetchTodos();
});

// 주기적으로 할일 목록 새로고침 (선택사항)
// setInterval(fetchTodos, 5000);
