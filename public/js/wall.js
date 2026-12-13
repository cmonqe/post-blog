// public/js/wall.js - JavaScript, що працює в браузері (не на сервері).
// Підключається в partials/head.ejs (з defer, тобто після побудови сторінки).
// Що робить:
//   1) видалення поста: власне вікно підтвердження й анімація «відклеювання»;
//   2) форма поста: перевірка порожніх полів, лічильники символів, живе прев'ю;
//   3) телефон: ховає нижню кнопку «Написати пост», коли видно іншу таку кнопку;
//   4) редагування: вирізка «перелітає» у форму під час переходу сторінки;
//   5) лайки без перезавантаження сторінки;
//   6) прибирає службові параметри з адреси після публікації/редагування.
// Сайт працює і без цього файлу: форми просто відправляються на сервер.

// 1. Видалення поста

// Питає підтвердження у вікні-наліпці (partials/peel-dialog.ejs).
// Повертає Promise: true - «Видалити», false - «Залишити», Esc або клік повз вікно.
let askDelete = () => {
  let dialog = document.querySelector('.peel-dialog');
  // Запасний варіант для старих браузерів без <dialog> - системне вікно
  if (!dialog || typeof dialog.showModal !== 'function') {
    return Promise.resolve(confirm('Видалити цей пост? Його не можна буде відновити.'));
  }
  return new Promise((resolve) => {
    dialog.returnValue = '';
    dialog.showModal(); // відкриває вікно поверх сторінки, фокус переходить на «Залишити»
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true });
  });
};

// Клік по затемненню довкола вікна закриває його, як «Залишити»
document.addEventListener('click', (event) => {
  if (event.target.matches('.peel-dialog')) event.target.close();
});

// Слухаємо всі відправки форм на сторінці (так званий «делегований» обробник:
// один слухач на весь документ замість окремого на кожну кнопку).
document.addEventListener('submit', async (event) => {
  let form = event.target;
  // Нас цікавлять лише форми видалення - вони мають атрибут data-peel
  if (!form.matches('[data-peel]')) return;
  event.preventDefault(); // зупиняємо звичайну відправку, щоб спершу спитати й показати анімацію

  if (!(await askDelete())) return; // «Залишити» - нічого не робимо

  let clipping = form.closest('.clipping'); // вирізка, у якій лежить ця форма
  if (!clipping) {
    form.submit();
    return;
  }

  // send - відправляє форму лише один раз, навіть якщо її викличуть двічі
  let sent = false;
  let send = () => {
    if (sent) return;
    sent = true;
    form.submit(); // сервер видалить пост і поверне сторінку /posts
  };

  // Клас is-peeling запускає CSS-анімацію: вирізка відклеюється й падає
  // (а якщо в системі вимкнено анімації - просто тихо зникає).
  clipping.classList.add('is-peeling');
  clipping.addEventListener('animationend', (e) => {
    if (e.target === clipping && (e.animationName === 'peel' || e.animationName === 'fade-out')) send();
  });
  // Запасний варіант: якщо подія анімації не прийде, відправити через 1 секунду
  setTimeout(send, 1000);
});

// 2. Форма поста

let composeForm = document.querySelector('[data-compose]');

if (composeForm) {
  let messages = {
    title: 'Напишіть заголовок.',
    description: 'Напишіть кілька рядків тексту.',
    author: 'Підпишіть пост своїм ім’ям.',
  };

  // Показати або прибрати підказку під полем
  let setError = (field, text) => {
    let box = field.closest('.field');
    let error = document.getElementById(field.id + '-error');
    error.textContent = text;
    if (text) {
      field.setAttribute('aria-invalid', 'true');
      // Перезапуск класу, щоб поле «струсилось» і при повторній спробі
      box.classList.remove('has-error');
      void box.offsetWidth;
      box.classList.add('has-error');
    } else {
      field.removeAttribute('aria-invalid');
      box.classList.remove('has-error');
    }
  };

  // Перевірка перед відправкою: поле з самих пробілів теж вважається порожнім
  composeForm.addEventListener('submit', (event) => {
    let firstEmpty = null;
    composeForm.querySelectorAll('[required]').forEach((field) => {
      let empty = field.value.trim() === '';
      setError(field, empty ? messages[field.name] : '');
      if (empty && !firstEmpty) firstEmpty = field;
    });
    if (firstEmpty) {
      event.preventDefault(); // не відправляємо, поки є порожні поля
      firstEmpty.focus(); // фокус на перше порожнє поле, читалка прочитає підказку
    }
  });

  // Під час набору: лічильник, прев'ю, зникнення підказки
  let update = (field) => {
    let counter = document.querySelector(`[data-counter-for="${field.id}"]`);
    if (counter) {
      let max = Number(field.maxLength);
      counter.textContent = `${field.value.length} / ${max}`;
      counter.classList.toggle('is-near', field.value.length >= max * 0.9);
    }

    let preview = document.querySelector(`[data-preview="${field.name}"]`);
    if (preview) {
      let text = field.value.trim();
      // textContent (а не innerHTML) - текст вставляється як текст, без HTML
      preview.textContent = text || preview.dataset.empty;
      preview.classList.toggle('is-empty', !text);
    }

    if (field.value.trim()) setError(field, '');
    updatePaper();
  };

  // Вид паперу в прев'ю: ті самі межі, що й paperKind в app.js
  let previewCard = document.querySelector('.preview-card');
  let updatePaper = () => {
    if (!previewCard) return;
    let title = composeForm.querySelector('#title').value.trim();
    let text = composeForm.querySelector('#description').value.trim();
    let lined = text.length > 380;
    let sticker = !lined && text.length <= 80 && title.length <= 40;
    previewCard.classList.toggle('is-lined', lined);
    previewCard.classList.toggle('is-sticker', sticker);
    // Наліпці скотч не потрібен
    previewCard.querySelector('.tape').hidden = sticker;
  };
  updatePaper();

  composeForm.querySelectorAll('input, textarea').forEach((field) => {
    field.addEventListener('input', () => update(field));
  });
}

// 3. Нижня кнопка на телефоні
// IntersectionObserver повідомляє, коли елемент з'являється на екрані чи зникає з нього.

let writeBar = document.querySelector('.write-bar');

if (writeBar && 'IntersectionObserver' in window) {
  let visible = new Set();
  let observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    });
    writeBar.classList.toggle('is-hidden', visible.size > 0);
  });
  // Інші кнопки «Написати пост» на сторінці (у шапці на телефоні її приховано)
  document.querySelectorAll('main .btn[href="/add-post"]').forEach((button) => observer.observe(button));
}

// 4. Редагування: вирізка перелітає у форму
// Перед переходом даємо вирізці ім'я post-card - таке саме має аркуш форми на новій сторінці,
// і браузер плавно перетворює одне на інше (View Transitions).

document.addEventListener('click', (event) => {
  let link = event.target.closest('a[href^="/edit-post/"]');
  if (!link) return;
  let clipping = link.closest('.clipping');
  if (!clipping) return;
  // Ім'я має бути єдиним на сторінці: знімаємо його зі щойно наклеєного/переклеєного поста
  document.querySelectorAll('.clipping.is-pasted, .clipping.is-retaped').forEach((other) => {
    other.style.viewTransitionName = 'none';
  });
  clipping.style.viewTransitionName = 'post-card';
});

// Після повернення кнопкою «Назад» прибираємо ім'я, щоб воно не лишилось на старій вирізці
window.addEventListener('pageshow', () => {
  document.querySelectorAll('.clipping[style*="view-transition-name"]').forEach((clipping) => {
    clipping.style.viewTransitionName = '';
  });
});

// 5. Лайки
// Браузер запам'ятовує вподобані пости в localStorage (сховище в самому браузері),
// щоб показати заповнене сердечко і дозволити зняти лайк повторним натиском.

let likedKey = 'post-blog-liked';
let readLiked = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(likedKey)) || []);
  } catch (error) {
    return new Set();
  }
};
let saveLiked = (set) => {
  try {
    localStorage.setItem(likedKey, JSON.stringify([...set]));
  } catch (error) {
    // сховище недоступне (приватний режим) - лайк просто не запам'ятається
  }
};

// Показати стан кнопки: заповнене сердечко і правильна кількість
let paintLike = (form, liked, count) => {
  let button = form.querySelector('.like');
  button.classList.toggle('is-liked', liked);
  button.setAttribute('aria-pressed', String(liked));
  if (count !== undefined) {
    form.querySelector('.like-count').textContent = count;
    button.setAttribute('aria-label', `Подобається, ${count}`);
  }
};

let liked = readLiked();
document.querySelectorAll('[data-like]').forEach((form) => paintLike(form, liked.has(form.dataset.like)));

document.addEventListener('submit', async (event) => {
  let form = event.target;
  if (!form.matches('[data-like]')) return;
  event.preventDefault(); // відправляємо самі, без перезавантаження

  let id = form.dataset.like;
  let set = readLiked();
  let undo = set.has(id);
  let button = form.querySelector('.like');

  try {
    let response = await fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: 'undo=' + (undo ? '1' : '0'),
    });
    if (!response.ok) throw new Error(response.status);
    let data = await response.json();

    if (undo) set.delete(id);
    else set.add(id);
    saveLiked(set);
    paintLike(form, !undo, data.likes);

    if (!undo) {
      // Сердечко підстрибує, а маленька наліпка злітає вгору
      button.classList.remove('pop');
      void button.offsetWidth;
      button.classList.add('pop');
      let sticker = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      sticker.setAttribute('viewBox', '0 0 24 24');
      sticker.setAttribute('class', 'heart-sticker');
      sticker.setAttribute('aria-hidden', 'true');
      sticker.innerHTML = '<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/>';
      form.appendChild(sticker);
      sticker.addEventListener('animationend', () => sticker.remove());
      setTimeout(() => sticker.remove(), 1500);
    }
  } catch (error) {
    form.submit(); // щось пішло не так - відправляємо звичайну форму
  }
});

// 6. Чиста адреса
// Після створення чи редагування сервер відкриває /posts?pasted=<id> або ?retaped=<id>,
// щоб показати анімацію саме для цього поста. Одразу прибираємо ці параметри з адреси,
// щоб при оновленні сторінки анімація не повторювалась.
if (location.search.includes('pasted=') || location.search.includes('retaped=')) {
  history.replaceState(null, '', location.pathname);
}
