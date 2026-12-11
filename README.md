# Электрондық кітапхана (№1 нұсқа)

Бұлттық веб-қосымша: пайдаланушы интерфейсі + REST API (Node.js/Express) + бұлттық PostgreSQL. Render-де орналастырылған.

## Архитектура

Браузер (public/: index.html, style.css, script.js) → fetch() → Render Web Service (Express, /api/books) → PostgreSQL (books кестесі) → JSON → интерфейс.

## Маршруттар

| Әдіс | Маршрут | Сипаттама | Код |
|---|---|---|---|
| GET | /api/books | Барлық кітаптар | 200 |
| GET | /api/books/:id | Бір кітап | 200 / 404 / 400 |
| POST | /api/books | Жаңа кітап (title, author, genre міндетті) | 201 / 400 |
| PUT | /api/books/:id | Кітапты өзгерту | 200 / 400 / 404 |
| DELETE | /api/books/:id | Кітапты жою | 204 / 404 |
| GET | /health | Қолданба күйі | 200 |
| GET | /health/db | Деректер қоры күйі | 200 / 503 |

## Кесте

`books(id SERIAL PK, title TEXT NOT NULL, author TEXT NOT NULL, genre TEXT NOT NULL, year INTEGER, created_at TIMESTAMPTZ)` — сервер іске қосылғанда автоматты құрылады, бос болса 5 кітап қосылады.

## Жергілікті іске қосу

```
npm install
copy .env.example .env   # DATABASE_URL жазыңыз
npm start                # http://localhost:3000
```

## Render

Build: `npm install` · Start: `npm start` · Environment: `DATABASE_URL` · Health Check Path: `/health`.

Құпия мәндер репозиторийде сақталмайды (`.env` — `.gitignore` ішінде).
