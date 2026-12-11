require('dotenv').config();
const express = require('express');
const path = require('path');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3000;

// Құпия мән кодта емес, environment variable ішінде
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false }
});

// Журналдау: уақыт, әдіс, URL, жауап коды, ұзақтығы
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    console.log(new Date().toISOString(), req.method, req.originalUrl,
      res.statusCode, (Date.now() - start) + 'ms');
  });
  next();
});

app.use(express.json());

// Frontend: public/ ішіндегі index.html, style.css, script.js
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Көмекші функциялар ----------
function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'id оң бүтін сан болуы керек' });
    return null;
  }
  return id;
}

function validateBook(body) {
  const text = (v) => (typeof v === 'string' ? v.trim() : '');
  const title = text(body.title);
  const author = text(body.author);
  const genre = text(body.genre);
  const thisYear = new Date().getFullYear();
  let year = null;
  const details = [];

  if (!title) details.push('title міндетті');
  if (!author) details.push('author міндетті');
  if (!genre) details.push('genre міндетті');
  if (body.year !== undefined && body.year !== null && body.year !== '') {
    year = Number(body.year);
    if (!Number.isInteger(year) || year < 1 || year > thisYear) {
      details.push(`year 1 мен ${thisYear} аралығындағы бүтін сан болуы керек`);
    }
  }
  return { details, book: { title, author, genre, year } };
}

// ---------- Health-check ----------
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', time: new Date().toISOString() });
});

app.get('/health/db', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (err) {
    console.error('Health DB error:', err.message);
    res.status(503).json({ status: 'degraded', database: 'unavailable' });
  }
});

// ---------- REST API: /api/books ----------
app.get('/api/books', async (req, res) => {
  const r = await pool.query('SELECT * FROM books ORDER BY id');
  res.status(200).json(r.rows);
});

app.get('/api/books/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const r = await pool.query('SELECT * FROM books WHERE id = $1', [id]);
  if (r.rows.length === 0) return res.status(404).json({ error: 'Кітап табылмады' });
  res.status(200).json(r.rows[0]);
});

app.post('/api/books', async (req, res) => {
  const { details, book } = validateBook(req.body || {});
  if (details.length) return res.status(400).json({ error: 'Деректер қате', details });
  const r = await pool.query(
    'INSERT INTO books (title, author, genre, year) VALUES ($1, $2, $3, $4) RETURNING *',
    [book.title, book.author, book.genre, book.year]
  );
  res.status(201).json(r.rows[0]);
});

app.put('/api/books/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const { details, book } = validateBook(req.body || {});
  if (details.length) return res.status(400).json({ error: 'Деректер қате', details });
  const r = await pool.query(
    'UPDATE books SET title = $1, author = $2, genre = $3, year = $4 WHERE id = $5 RETURNING *',
    [book.title, book.author, book.genre, book.year, id]
  );
  if (r.rows.length === 0) return res.status(404).json({ error: 'Кітап табылмады' });
  res.status(200).json(r.rows[0]);
});

app.delete('/api/books/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const r = await pool.query('DELETE FROM books WHERE id = $1 RETURNING id', [id]);
  if (r.rows.length === 0) return res.status(404).json({ error: 'Кітап табылмады' });
  res.status(204).end();
});

// Белгісіз API маршруты
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Маршрут табылмады' });
});

// Қателерді орталықтан өңдеу: клиентке құпия мәлімет жіберілмейді
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON форматы қате' });
  }
  console.error('Server error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

// Кестені құру және бастапқы 5 жазба (кесте бос болса ғана)
async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS books (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    genre TEXT NOT NULL,
    year INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM books');
  if (rows[0].n === 0) {
    await pool.query(`INSERT INTO books (title, author, genre, year) VALUES
      ('Абай жолы', 'Мұхтар Әуезов', 'Роман', 1942),
      ('Қара сөздер', 'Абай Құнанбайұлы', 'Философия', 1918),
      ('Көшпенділер', 'Ілияс Есенберлин', 'Тарихи роман', 1976),
      ('Ақ кеме', 'Шыңғыс Айтматов', 'Повесть', 1970),
      ('Бақытсыз Жамал', 'Міржақып Дулатұлы', 'Роман', 1910)`);
    console.log('Seed: 5 кітап қосылды');
  }
}

app.listen(PORT, () => {
  console.log(`Server started on ${PORT}`);
  initDb().catch((err) => console.error('DB init error:', err.message));
});
