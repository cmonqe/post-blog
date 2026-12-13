// models/postModel.js - МОДЕЛЬ (літера M у MVC).
// Описує, як виглядає один пост у базі MongoDB.
// Через цю модель контролер створює, читає, змінює і видаляє пости.

let mongoose = require('mongoose');
let Schema = mongoose.Schema;

// Схема - це «креслення» документа: які поля є та які в них правила.
let postSchema = new Schema(
  {
    // Заголовок поста
    title: {
      type: String, // текст
      required: true, // обов'язкове поле: без нього пост не збережеться
      trim: true, // прибирає пробіли на початку й у кінці
    },
    // Текст (опис) поста
    description: {
      type: String,
      required: true,
      trim: true,
    },
    // Автор (підпис)
    author: {
      type: String,
      required: true,
      trim: true,
    },
    // Скільки разів пост вподобали (кнопка з сердечком).
    // default: 0 - у старих постів, де цього поля ще немає, буде 0
    likes: {
      type: Number,
      default: 0,
      min: 0, // не може бути від'ємним
    },
  },
  // timestamps: Mongoose сам додає поля createdAt (коли створено)
  // і updatedAt (коли востаннє змінено).
  { timestamps: true }
);

// Створюємо модель з назвою 'postModel'.
// У базі вона стає колекцією «postmodels»: Mongoose пише назву
// малими літерами й додає «s» в кінці.
let postModel = mongoose.model('postModel', postSchema);

module.exports = postModel;
