// controllers/postController.js - КОНТРОЛЕР (літера C у MVC).
// Тут уся логіка: що зробити, коли користувач відкрив сторінку
// або надіслав форму. Контролер бере дані з моделі (база даних)
// і передає їх у шаблон (view), який показує сторінку.
//
// Усі функції отримують:
//   req - запит від браузера (адреса, дані форми, параметри);
//   res - відповідь, яку ми повертаємо (сторінка або переадресація).

let mongoose = require('mongoose');
let Post = require('../models/postModel'); // модель поста

// Показує сторінку «не знайдено» (код 404), якщо id некоректний або поста немає
let renderNotFound = (res) =>
  res.status(404).render('error', {
    title: 'Пост не знайдено',
    message: 'Такого поста немає. Можливо, його вже видалили.',
  });

// Перевіряє, чи схожий рядок на id MongoDB (24 символи 0-9, a-f).
// Без цієї перевірки запит з адресою /edit-post/abc викликав би помилку бази.
let isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Текст помилки для кожного поля форми
let fieldMessages = {
  title: 'Напишіть заголовок.',
  description: 'Напишіть кілька рядків тексту.',
  author: 'Підпишіть пост своїм ім’ям.',
};

// Перетворює ValidationError від Mongoose на { title: '...', author: '...' },
// щоб шаблон показав підказку саме під тим полем, яке порожнє
let toFieldErrors = (error) => {
  let errors = {};
  Object.keys(error.errors).forEach((field) => {
    if (fieldMessages[field]) errors[field] = fieldMessages[field];
  });
  return errors;
};

// GET / - головна сторінка
let getHome = async (req, res) => {
  // Робимо два запити до бази одночасно (Promise.all), щоб було швидше:
  // 1) 4 найновіші пости (sort createdAt: -1 - від нових до старих);
  // 2) загальна кількість постів.
  let [latest, total] = await Promise.all([
    Post.find().sort({ createdAt: -1 }).limit(4),
    Post.countDocuments(),
  ]);
  // Показуємо шаблон views/index.ejs і передаємо йому дані.
  // active - яке посилання в меню підсвітити.
  res.render('index', { active: 'home', latest, total });
};

// GET /posts - усі пости
let getPosts = async (req, res) => {
  // ?author=Ім'я - показати лише пости цього автора (клік по підпису на вирізці)
  let author = typeof req.query.author === 'string' ? req.query.author.trim() : '';
  let posts = await Post.find(author ? { author } : {}).sort({ createdAt: -1 });
  res.render('posts', {
    active: 'posts',
    posts,
    author,
    // ?pasted=<id> - id щойно створеного поста (для анімації «наклеювання»)
    pasted: req.query.pasted || null,
    // ?retaped=<id> - id щойно відредагованого поста (анімація «переклеювання»)
    retaped: req.query.retaped || null,
  });
};

// GET /posts/:id - один пост на всю сторінку
let getPost = async (req, res) => {
  let { id } = req.params;
  if (!isValidId(id)) return renderNotFound(res);
  let post = await Post.findById(id);
  if (!post) return renderNotFound(res);
  res.render('post', { active: 'posts', post });
};

// Куди повернути людину після лайка без JavaScript: на ту саму сторінку,
// але лише якщо вона з нашого сайту (адресу з чужого сайту ігноруємо)
let backTo = (req) => {
  try {
    let from = new URL(req.get('Referer'));
    if (from.host === req.get('host')) return from.pathname + from.search;
  } catch (error) {
    // немає Referer або він некоректний - повертаємо на стіну
  }
  return '/posts';
};

// POST /posts/:id/like - лайк
let likePost = async (req, res) => {
  let { id } = req.params;
  if (!isValidId(id)) return renderNotFound(res);
  let undo = req.body.undo === '1'; // 1 - зняти лайк
  // $inc змінює число прямо в базі (+1 або -1), без читання поста.
  // timestamps: false - лайк не змінює updatedAt, інакше пост позначився б як «виправлено».
  let post = await Post.findOneAndUpdate(
    undo ? { _id: id, likes: { $gt: 0 } } : { _id: id }, // знімати лише якщо лайків більше 0
    { $inc: { likes: undo ? -1 : 1 } },
    { new: true, timestamps: false }
  );
  if (!post) post = await Post.findById(id); // лайків уже 0 - просто беремо пост
  if (!post) return renderNotFound(res);

  // JavaScript на сторінці просить JSON (без перезавантаження), звичайна форма - HTML
  if (req.accepts(['html', 'json']) === 'json') return res.json({ likes: post.likes });
  res.redirect(backTo(req));
};

// GET /add-post - порожня форма нового поста
let getAddPost = (req, res) => {
  // post: {} - порожній пост, щоб поля форми були пусті; error: null - помилки немає
  res.render('add-post', { active: 'add', post: {}, errors: {} });
};

// POST /add-post - зберегти новий пост
let addPost = async (req, res) => {
  // Беремо з форми тільки потрібні поля (так ніхто не допише зайвих полів у базу)
  let { title, description, author } = req.body;
  try {
    let post = await Post.create({ title, description, author }); // запис у MongoDB
    // Після успіху переходимо на сторінку всіх постів.
    // Переадресація після POST не дає двічі надіслати форму при оновленні сторінки.
    res.redirect(`/posts?pasted=${post._id}`);
  } catch (error) {
    // ValidationError - якесь обов'язкове поле порожнє.
    // Будь-яку іншу помилку передаємо далі, в загальний обробник у app.js.
    if (error.name !== 'ValidationError') throw error;
    // Показуємо форму знову, з уже введеним текстом і повідомленням про помилку
    res.status(400).render('add-post', {
      active: 'add',
      post: { title, description, author },
      errors: toFieldErrors(error),
    });
  }
};

// GET /edit-post/:id - форма редагування
let getEditPost = async (req, res) => {
  let { id } = req.params; // id з адреси
  if (!isValidId(id)) return renderNotFound(res);
  let post = await Post.findById(id); // шукаємо пост у базі
  if (!post) return renderNotFound(res);
  res.render('edit-post', { active: 'posts', post, errors: {} });
};

// POST /edit-post/:id - зберегти зміни
let editPost = async (req, res) => {
  let { id } = req.params;
  if (!isValidId(id)) return renderNotFound(res);
  let { title, description, author } = req.body;
  try {
    let post = await Post.findByIdAndUpdate(
      id,
      { title, description, author },
      // runValidators - перевіряти правила схеми й під час оновлення;
      // new - повернути вже оновлений пост, а не старий
      { runValidators: true, new: true }
    );
    if (!post) return renderNotFound(res);
    res.redirect(`/posts?retaped=${post._id}`);
  } catch (error) {
    if (error.name !== 'ValidationError') throw error;
    res.status(400).render('edit-post', {
      active: 'posts',
      post: { _id: id, title, description, author },
      errors: toFieldErrors(error),
    });
  }
};

// POST /delete-post/:id - видалити пост
let deletePost = async (req, res) => {
  let { id } = req.params;
  if (!isValidId(id)) return renderNotFound(res);
  await Post.findByIdAndDelete(id); // видаляємо документ з бази
  res.redirect('/posts');
};

// Експортуємо функції, щоб маршрути (routes/postRoutes.js) могли їх викликати
module.exports = {
  getHome,
  getPosts,
  getPost,
  likePost,
  getAddPost,
  addPost,
  getEditPost,
  editPost,
  deletePost,
};
