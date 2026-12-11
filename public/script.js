// Тек салыстырмалы адрес: жергілікті де, Render-де де жұмыс істейді.
// DATABASE_URL және құпия мәндер браузерде БОЛМАЙДЫ.
const API = '/api/books';

const form = document.getElementById('book-form');
const titleInput = document.getElementById('f-title');
const authorInput = document.getElementById('f-author');
const genreInput = document.getElementById('f-genre');
const yearInput = document.getElementById('f-year');
const submitBtn = document.getElementById('submit-btn');
const cancelBtn = document.getElementById('cancel-btn');
const formTitle = document.getElementById('form-title');
const message = document.getElementById('message');
const list = document.getElementById('list');
const search = document.getElementById('search');
const dbStatus = document.getElementById('db-status');

let books = [];
let editId = null;

function showMessage(text, type) {
  message.textContent = text;
  message.className = 'msg ' + type;
  message.hidden = false;
}

// Барлық сұраныстар осы функция арқылы: HTTP қатесін түсінікті мәтінге айналдырады
async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    let text = (data && data.error) || 'Сұраныс орындалмады';
    if (data && data.details) text += ': ' + data.details.join(', ');
    if (res.status >= 500) text = 'Сервер уақытша қолжетімсіз, кейінірек қайталаңыз';
    throw new Error(text + ' (' + res.status + ')');
  }
  return data;
}

function createCard(book) {
  const card = document.createElement('article');
  card.className = 'card';

  const title = document.createElement('h3');
  title.textContent = book.title; // textContent: XSS-тен қорғайды
  const author = document.createElement('p');
  author.className = 'author';
  author.textContent = book.author;
  const info = document.createElement('p');
  info.textContent = book.genre + (book.year ? ' · ' + book.year + ' ж.' : '');

  const actions = document.createElement('div');
  actions.className = 'actions';
  const editBtn = document.createElement('button');
  editBtn.textContent = 'Өзгерту';
  editBtn.className = 'secondary';
  editBtn.addEventListener('click', () => startEdit(book));
  const delBtn = document.createElement('button');
  delBtn.textContent = 'Жою';
  delBtn.className = 'danger';
  delBtn.addEventListener('click', () => removeBook(book));
  actions.append(editBtn, delBtn);

  card.append(title, author, info, actions);
  return card;
}

function render() {
  const q = search.value.trim().toLowerCase();
  const shown = books.filter((b) =>
    (b.title + ' ' + b.author + ' ' + b.genre).toLowerCase().includes(q));
  list.replaceChildren();
  if (shown.length === 0) {
    const p = document.createElement('p');
    p.className = 'state';
    p.textContent = books.length ? 'Іздеу бойынша ештеңе табылмады.' : 'Әзірге кітап жоқ. Алғашқысын қосыңыз.';
    list.append(p);
    return;
  }
  shown.forEach((b) => list.append(createCard(b)));
}

async function loadBooks() {
  list.innerHTML = '<p class="state">Жүктелуде…</p>';
  try {
    books = await request(API); // GET
    render();
  } catch (err) {
    list.innerHTML = '';
    showMessage('Тізімді жүктеу мүмкін болмады. ' + err.message, 'error');
  }
}

function readForm() {
  const y = yearInput.value.trim();
  return {
    title: titleInput.value.trim(),
    author: authorInput.value.trim(),
    genre: genreInput.value.trim(),
    year: y === '' ? null : Number(y)
  };
}

// Клиенттік валидация (серверде де тексеріледі!)
function validate(d) {
  const errors = [];
  const thisYear = new Date().getFullYear();
  if (!d.title) errors.push('атауын енгізіңіз');
  if (!d.author) errors.push('авторын енгізіңіз');
  if (!d.genre) errors.push('жанрын енгізіңіз');
  if (d.year !== null && (!Number.isInteger(d.year) || d.year < 1 || d.year > thisYear)) {
    errors.push('жылы 1 мен ' + thisYear + ' аралығында болсын');
  }
  return errors;
}

function resetForm() {
  form.reset();
  editId = null;
  formTitle.textContent = 'Жаңа кітап';
  submitBtn.textContent = 'Қосу';
  cancelBtn.hidden = true;
}

function startEdit(book) {
  editId = book.id;
  titleInput.value = book.title;
  authorInput.value = book.author;
  genreInput.value = book.genre;
  yearInput.value = book.year ?? '';
  formTitle.textContent = 'Кітапты өзгерту (#' + book.id + ')';
  submitBtn.textContent = 'Сақтау';
  cancelBtn.hidden = false;
  document.getElementById('form-section').scrollIntoView({ behavior: 'smooth' });
  titleInput.focus();
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = readForm();
  const errors = validate(data);
  if (errors.length) {
    showMessage('Тексеріңіз: ' + errors.join('; '), 'error');
    return;
  }
  submitBtn.disabled = true;
  try {
    if (editId === null) {
      await request(API, { method: 'POST', body: JSON.stringify(data) });
      showMessage('Кітап қосылды', 'success');
    } else {
      await request(API + '/' + editId, { method: 'PUT', body: JSON.stringify(data) });
      showMessage('Өзгерістер сақталды', 'success');
    }
    resetForm();
    await loadBooks();
  } catch (err) {
    showMessage(err.message, 'error');
  } finally {
    submitBtn.disabled = false;
  }
});

async function removeBook(book) {
  if (!confirm('«' + book.title + '» жойылсын ба?')) return;
  try {
    await request(API + '/' + book.id, { method: 'DELETE' });
    showMessage('Кітап жойылды', 'success');
    if (editId === book.id) resetForm();
    await loadBooks();
  } catch (err) {
    showMessage(err.message, 'error');
  }
}

async function checkDb() {
  try {
    await request('/health/db');
    dbStatus.textContent = 'DB: қосулы';
    dbStatus.className = 'badge ok';
  } catch {
    dbStatus.textContent = 'DB: қолжетімсіз';
    dbStatus.className = 'badge bad';
  }
}

cancelBtn.addEventListener('click', resetForm);
search.addEventListener('input', render);

loadBooks();
checkDb();
