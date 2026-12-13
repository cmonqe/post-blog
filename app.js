// app.js - головний файл застосунку (точка входу).
// Тут ми створюємо сервер Express, налаштовуємо шаблони,
// підключаємо маршрути та з'єднуємося з базою MongoDB.
// Запуск: npm run dev (з автоперезапуском) або npm start.

// Читаємо змінні з файлу .env (наприклад, MONGO_URI і PORT)
// і кладемо їх у process.env. Файл .env не потрапляє на GitHub.
require('dotenv').config();

let express = require('express'); // веб-фреймворк: сервер, маршрути, middleware
let path = require('path'); // вбудований модуль Node для роботи зі шляхами до файлів
let mongoose = require('mongoose'); // бібліотека для роботи з MongoDB через моделі
let postRoutes = require('./routes/postRoutes'); // усі маршрути (адреси) нашого блогу

let app = express(); // створюємо сам застосунок
let PORT = process.env.PORT || 3000; // порт з .env або 3000 за замовчуванням

// Шаблонізатор EJS
// EJS дозволяє писати HTML зі вставками JavaScript (<%= ... %>).
// Сторінки лежать у папці views.
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Допоміжні функції для шаблонів
// Усе, що лежить в app.locals, доступне в кожному EJS-шаблоні.

// Дата українською: «10 грудня 2026 р.»
app.locals.formatDate = (date) =>
  date
    ? new Date(date).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;

// Українська множина: plural(5, ['пост', 'пости', 'постів']) → 'постів'
// 1 пост, 2 пости, 5 постів, 11 постів, 21 пост
let plural = (n, [one, few, many]) => {
  let last = n % 10; // остання цифра числа
  let lastTwo = n % 100; // дві останні цифри (для 11–14)
  if (last === 1 && lastTwo !== 11) return one;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return few;
  return many;
};

app.locals.postsWord = (n) => plural(n, ['пост', 'пости', 'постів']);

// Скільки часу минуло, словами: «щойно», «5 хвилин тому», «вчора», «3 дні тому».
// Для старших за тиждень повертає null - тоді лишається тільки дата.
app.locals.timeAgo = (date) => {
  if (!date) return null;
  let minutes = Math.floor((Date.now() - new Date(date)) / 60000);
  if (minutes < 1) return 'щойно';
  if (minutes < 60) return `${minutes} ${plural(minutes, ['хвилину', 'хвилини', 'хвилин'])} тому`;
  let hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${plural(hours, ['годину', 'години', 'годин'])} тому`;
  let days = Math.floor(hours / 24);
  if (days === 1) return 'вчора';
  if (days < 7) return `${days} ${plural(days, ['день', 'дні', 'днів'])} тому`;
  return null;
};

// Вигляд паперу залежить від довжини поста:
// короткий - квадратна наліпка, довгий - аркуш у лінійку, решта - звичайна вирізка.
// Ці ж межі використовує живе прев'ю у public/js/wall.js.
app.locals.paperKind = (post) => {
  let text = post.description || '';
  if (text.length > 380) return 'is-lined';
  if (text.length <= 80 && (post.title || '').length <= 40) return 'is-sticker';
  return '';
};

// Чи змінювали пост після публікації.
// Mongoose сам ставить createdAt і updatedAt; якщо між ними більше
// 2 секунд, значить пост редагували (і ми покажемо «виправлено»).
app.locals.wasEdited = (post) =>
  Boolean(post.createdAt && post.updatedAt && post.updatedAt - post.createdAt > 2000);

// Middleware (обробники, що працюють для кожного запиту)

// Розбирає дані HTML-форм (title=...&author=...) і кладе їх у req.body
app.use(express.urlencoded({ extended: false }));

// Віддає статичні файли з папки public: CSS, JavaScript, картинки.
// Наприклад, /css/style.css → public/css/style.css
app.use(express.static(path.join(__dirname, 'public')));

// Підключаємо маршрути блогу (/, /posts, /add-post, ...)
app.use(postRoutes);

// Обробка помилок

// Якщо жоден маршрут не підійшов - сторінка 404 «не знайдено»
app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Сторінку не знайдено',
    message: 'Такої сторінки немає. Перевірте адресу.',
  });
});

// Будь-яка інша помилка (наприклад, база даних недоступна).
// У Express 5 помилки з async-функцій потрапляють сюди автоматично.
// Чотири параметри (error, req, res, next) - так Express розуміє,
// що це обробник помилок.
app.use((error, req, res, next) => {
  console.error(error); // деталі пишемо в консоль сервера, а не користувачу
  res.status(500).render('error', {
    title: 'Щось пішло не так',
    message: 'Не вдалося виконати дію. Спробуйте ще раз трохи пізніше.',
  });
});

// Запуск
// Спершу підключаємося до MongoDB, і тільки після успіху запускаємо сервер,
// щоб сайт не відкривався без бази даних.
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('Підключено до MongoDB');
    app.listen(PORT, () => {
      console.log(`Сервер працює: http://localhost:${PORT}`);
    });
  })
  .catch((error) => console.log('Помилка підключення:', error.message));
