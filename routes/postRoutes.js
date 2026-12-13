// routes/postRoutes.js - МАРШРУТИ.
// Пов'язують адресу в браузері (URL) і метод запиту (GET/POST)
// з функцією контролера, яка цей запит обробить.
// GET - отримати сторінку, POST - надіслати дані з форми.

let express = require('express');
let postController = require('../controllers/postController');

let router = express.Router(); // окремий «міні-застосунок» лише для маршрутів

// Головна сторінка: останні пости і запрошення написати свій
router.get('/', postController.getHome);

// Сторінка всіх постів (з ?author=Ім'я - лише пости цього автора)
router.get('/posts', postController.getPosts);

// Окрема сторінка одного поста з повним текстом
router.get('/posts/:id', postController.getPost);

// Лайк: додати (або зняти, якщо в формі undo=1) сердечко
router.post('/posts/:id/like', postController.likePost);

// Створення поста: GET показує форму, POST зберігає дані з неї
router.get('/add-post', postController.getAddPost);
router.post('/add-post', postController.addPost);

// Редагування: :id - це змінна частина адреси (ідентифікатор поста),
// наприклад /edit-post/6b1c0baf0c31c00b3ddeeaca
router.get('/edit-post/:id', postController.getEditPost);
router.post('/edit-post/:id', postController.editPost);

// Видалення. Використовуємо POST, бо звичайна HTML-форма
// не вміє надсилати метод DELETE.
router.post('/delete-post/:id', postController.deletePost);

module.exports = router;
