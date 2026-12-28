/**
 * Smoke-прогон по живому приложению: поднимает dev-сервер, водит по нему
 * headless-Chromium и проверяет то, что юнит-тесты не видят — реальные
 * заголовки вкладок, работу 404, мета-теги и переключение языка.
 *
 *   npm run smoke                          # поднимет сервер сам
 *   BASE_URL=http://localhost:4200 npm run smoke   # по уже запущенному
 */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = Number(process.env.PORT ?? 4300);
// let: после старта заменяется конечным адресом, если сервер перенаправляет на другой
let BASE = process.env.BASE_URL ?? `http://localhost:${PORT}`;
const OWN_SERVER = !process.env.BASE_URL;
const SERVER_TIMEOUT_MS = 180_000;

const checks = [];

/** Части идут параллельно, поэтому каждая копит вывод у себя и печатает его целиком. */
async function section(run) {
  const started = Date.now();
  const lines = [];
  const title = text => lines.push(`\n${text}`);
  // actual можно передать функцией: тогда ждём нужного значения до 5 секунд,
  // чтобы загруженная машина не превращалась в ложные падения
  const check = async (name, actual, expected) => {
    if (typeof actual === 'function') {
      const read = actual;
      const deadline = Date.now() + 5000;
      while ((actual = await read()) !== expected && Date.now() < deadline) {
        await new Promise(r => setTimeout(r, 100));
      }
    }
    const ok = actual === expected;
    checks.push({ ok, name, actual, expected });
    lines.push(`${ok ? '  ok  ' : ' FAIL '} ${name}` + (ok ? '' : `\n         ожидалось: ${expected}\n         получено:  ${actual}`));
  };
  try {
    await run(check, title);
  } catch (e) {
    // упавшая часть не должна прятать результаты остальных
    await check('часть прогона дошла до конца', String(e.message ?? e).split('\n')[0], 'да');
  }
  console.log(`${lines.join('\n')}\n  (${((Date.now() - started) / 1000).toFixed(0)} с)`);
}

async function waitForServer(url) {
  const deadline = Date.now() + SERVER_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // сервер ещё поднимается
    }
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error(`dev-сервер не ответил за ${SERVER_TIMEOUT_MS / 1000} с: ${url}`);
}

function startServer() {
  // detached — чтобы убить всю группу: ng serve порождает дочерние процессы
  const child = spawn('npx', ['ng', 'serve', '--port', String(PORT)], {
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', () => {});
  child.stderr.on('data', d => process.stderr.write(d));
  return child;
}

function stopServer(child) {
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    // уже умер
  }
}

/** Открывает выпадашку языка в шапке и выбирает язык по его названию. */
async function switchLang(page, label) {
  await page.locator('.desktop-lang .lang-trigger').click();
  await page.locator(`.desktop-lang .lang-option[data-tooltip="${label}"]`).click();
  await page.waitForTimeout(600);
}

/** Язык на кнопке — флаг, поэтому название читаем из aria-label. */
const triggerLang = page => page.locator('.desktop-lang .lang-trigger').getAttribute('aria-label');

/**
 * Чистый контекст с заданным языком (null — первый визит, язык по умолчанию).
 * Внешние сервисы заглушены: прогон не должен зависеть от CMS, грузить хостинг
 * (он режет плотные очереди запросов) и накручивать посещения в аналитике.
 */
async function newPage(browser, viewport, lang) {
  const context = await browser.newContext({
    viewport,
    // декоративные анимации без видеокарты съедают процессор и тормозят прогон
    reducedMotion: 'reduce',
    storageState: {
      cookies: [],
      origins: lang ? [{ origin: BASE, localStorage: [{ name: 'hydro-site:lang', value: lang }] }] : []
    }
  });
  await context.route(url => url.origin !== new URL(BASE).origin, route => {
    const isCms = new URL(route.request().url()).hostname === 'cms.hydrogeo.kz';
    return route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*' },
      contentType: isCms ? 'application/json' : 'text/plain',
      body: isCms ? '[]' : ''
    });
  });
  const page = await context.newPage();
  // без этого каждый устаревший селектор держит прогон по 30 секунд
  page.setDefaultTimeout(10_000);
  page.setDefaultNavigationTimeout(30_000);
  return page;
}

const htmlLang = page => page.evaluate(() => document.documentElement.lang);

/** Ждёт появления/исчезновения пунктов, чтобы не считать их до перерисовки. */
async function langOptionCount(page, expected) {
  await page.locator('.desktop-lang .lang-option').first()
    .waitFor({ state: expected ? 'visible' : 'detached', timeout: 2000 })
    .catch(() => {});
  return page.locator('.desktop-lang .lang-option').count();
}

/** Снимок того, что видит пользователь на странице. */
async function open(page, path) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  return {
    path: new URL(page.url()).pathname,
    title: await page.title(),
    robots: await page.locator('meta[name="robots"]').getAttribute('content').catch(() => null),
    is404: (await page.locator('.not-found-card .code').count()) > 0
  };
}

const server = OWN_SERVER ? startServer() : null;
let browser;

// Прерванный прогон (Ctrl+C, таймаут) не должен оставлять dev-сервер на порту
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    if (server) stopServer(server);
    process.exit(130);
  });
}

try {
  if (server) {
    console.log(`Поднимаю dev-сервер на ${BASE} …`);
  }
  await waitForServer(BASE);
  // http→https или домен без www→www: заглушки и язык привязаны к origin, нужен конечный
  BASE = new URL((await fetch(BASE)).url).origin;

  browser = await chromium.launch({ args: ['--no-sandbox'] });
  // Внешние адреса заглушены, но на всякий случай считаем только свои ошибки.
  const consoleErrors = [];
  const isOurs = url => typeof url === 'string' && url.startsWith(BASE);
  const watchedPage = async (viewport, lang) => {
    const page = await newPage(browser, viewport, lang);
    page.on('console', m => {
      if (m.type() === 'error' && isOurs(m.location()?.url)) consoleErrors.push(m.text());
    });
    page.on('pageerror', e => {
      if ((e.stack ?? '').includes(BASE)) consoleErrors.push(String(e));
    });
    return page;
  };
  const DESKTOP = { width: 1280, height: 900 };
  const PHONE = { width: 390, height: 844 };

  const routes = section(async (check, title) => {
    const page = await watchedPage(DESKTOP, 'ru');
    title('Маршруты и заголовки вкладок');
    const home = await open(page, '/');
    await check('/ редиректит на /home', home.path, '/home');
    await check('/ — заголовок сайта', () => page.title(), 'НАО «НГС «Казгидрогеология»');

    const about = await open(page, '/about');
    await check('/about — заголовок раздела', () => page.title(), 'История предприятия — НАО «НГС «Казгидрогеология»');

    const security = await open(page, '/security');
    await check('/security — заголовок раздела', () => page.title(), 'Служба ИБ и ТБ — НАО «НГС «Казгидрогеология»');
    await check('/security — оба документа на месте', await page.locator('.doc-item').count(), 2);
    for (const href of await page.locator('.doc-item').evaluateAll(a => a.map(x => x.getAttribute('href')))) {
      const res = await page.request.get(`${BASE}/${encodeURI(href)}`);
      await check(`отдаётся ${href.split('/').pop().slice(0, 24)}…`, res.headers()['content-type'], 'application/pdf');
    }

    await page.goto(BASE + '/anti-corruption', { waitUntil: 'networkidle' });
    const officerPhoto = await page.locator('.officer-photo img').evaluate(
      el => el.complete && el.naturalWidth > 0
    );
    await check('фото комплаенс-офицера загрузилось', officerPhoto, true);

    const news = await open(page, '/news/1');
    await check('/news/1 — новость открывается', news.is404, false);
    await check('/news/1 — заголовок', () => page.title(), 'Новости — НАО «НГС «Казгидрогеология»');

  });

  const notFound = section(async (check, title) => {
    const page = await watchedPage(DESKTOP, 'ru');
    title('Страница 404');
    const missingNews = await open(page, '/news/999');
    await check('/news/999 показывает 404', missingNews.is404, true);
    await check('/news/999 сохраняет адрес', missingNews.path, '/news/999');
    await check('/news/999 — noindex', missingNews.robots, 'noindex, follow');
    await check('/news/999 — заголовок', () => page.title(), 'Страница не найдена — НАО «НГС «Казгидрогеология»');

    const unknown = await open(page, '/nesushchestvuyushchiy-put');
    await check('неизвестный путь показывает 404', unknown.is404, true);
    await check('неизвестный путь сохраняет адрес', unknown.path, '/nesushchestvuyushchiy-put');
    await check('неизвестный путь — noindex', unknown.robots, 'noindex, follow');

    const afterNotFound = await open(page, '/services');
    await check('noindex снят при уходе с 404', afterNotFound.robots, null);

  });

  // null — первый визит: сайт открывается на казахском, его видит каждый новый посетитель
  const rawKeys = [null, 'ru'].map(lang => section(async (check, title) => {
    const page = await watchedPage(DESKTOP, lang);
    // Симптом устаревшего кэша переводов и просто забытого ключа один и тот же:
    // на странице вместо текста виден сам ключ вида SECURITY.TITLE.
    title(`Непереведённые ключи, ${lang ?? 'kz по умолчанию'}`);
    const RAW_KEY = /\b[A-Z][A-Z0-9_]{2,}(\.[A-Z][A-Z0-9_]+)+\b/;
    for (const path of ['/home', '/security', '/anti-corruption', '/ombucmen', '/reception']) {
      await page.goto(BASE + path, { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
      const raw = (await page.locator('body').innerText()).split('\n').find(l => RAW_KEY.test(l));
      await check(`${path} — ключи переводов не видны`, raw ?? '—', '—');
    }
  }));

  const menusAndLanguage = section(async (check, title) => {
    const page = await watchedPage(DESKTOP, 'ru');
    // Списки разделов держатся на :hover, поэтому после перехода курсор
    // остаётся над меню и оно продолжает висеть, пока его не подавить.
    title('Выпадающие меню разделов');
    await page.goto(BASE + '/home', { waitUntil: 'networkidle' });
    const group = page.locator('.dropdown').first();
    const groupMenu = group.locator('.dropdown-menu');

    await group.hover();
    await page.waitForTimeout(400);
    await check('наведение раскрывает список', () => groupMenu.isVisible(), true);

    await page.locator('.dropdown-menu a[href="/about"]').first().click();
    await page.waitForURL('**/about');
    await groupMenu.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
    await check('переход состоялся', new URL(page.url()).pathname, '/about');
    await check('список скрыт, хотя курсор над ним', () => groupMenu.isVisible(), false);

    await page.mouse.move(640, 500);
    await page.waitForTimeout(300);
    await group.hover();
    await page.waitForTimeout(400);
    await check('список снова работает после увода курсора', () => groupMenu.isVisible(), true);

    title('Язык');
    await page.goto(BASE + '/contacts', { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.removeItem('hydro-site:lang'));
    await page.reload({ waitUntil: 'networkidle' });
    await check('казахский по умолчанию', async () => (await page.locator('h1').first().textContent()).trim(), 'Байланыс');
    await check('lang документа — kz', () => htmlLang(page), 'kz');
    await check('выпадашка закрыта до клика', await langOptionCount(page, false), 0);
    await check('кнопка называет текущий язык', () => triggerLang(page), 'Қазақша');

    await page.locator('.desktop-lang .lang-trigger').click();
    await check('клик открывает список из трёх языков', await langOptionCount(page, true), 3);

    await page.keyboard.press('Escape');
    await check('Escape закрывает список', await langOptionCount(page, false), 0);

    await switchLang(page, 'English');
    const heading = async () => (await page.locator('h1').first().textContent()).trim();
    await check('заголовок переведён на EN', heading, 'Contacts');
    await check('lang документа — en', () => htmlLang(page), 'en');
    await check('кнопка называет выбранный язык', () => triggerLang(page), 'English');
    await check('выбор языка сохранён', await page.evaluate(() => localStorage.getItem('hydro-site:lang')), 'en');

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await check('язык пережил перезагрузку', heading, 'Contacts');
    await check('lang документа пережил перезагрузку', () => htmlLang(page), 'en');
  });

  const translation = section(async (check, title) => {
    const page = await watchedPage(DESKTOP, 'ru');
    // Главная проверка: текст обязан действительно поменяться. Фолбэк на ru
    // делает непереведённую страницу неотличимой от переведённой, и без этой
    // проверки пустой en.json выглядит как рабочее переключение.
    title('Перевод страниц на EN');
    const RU_LETTERS = /[а-яё]/i;
    await page.goto(BASE + '/home', { waitUntil: 'networkidle' });
    for (const path of ['/home', '/about', '/services', '/contacts', '/projects', '/vacancies']) {
      await page.evaluate(() => localStorage.setItem('hydro-site:lang', 'ru'));
      await page.goto(BASE + path, { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
      const before = await page.locator('main, body').first().innerText();

      await switchLang(page, 'English');
      const text = () => page.locator('main, body').first().innerText();

      await check(`${path} — текст меняется на EN`, async () => (await text()) !== before, true);
      // хвосты кириллицы допустимы: имена, новости и биографии живут в данных
      await check(`${path} — кириллицы в EN меньше половины`, async () => {
        const lines = (await text()).split('\n');
        return lines.filter(l => RU_LETTERS.test(l)).length / lines.length < 0.5;
      }, true);
    }
  });

  const phone = section(async (check, title) => {
    const mobile = await watchedPage(PHONE, 'ru');
    // Мобильный вид: переключатель живёт внутри меню-бургера, и меню должно
    // прокручиваться — иначе нижние пункты физически недоступны на телефоне.
    title('Мобильный переключатель (390×844)');
    await mobile.goto(BASE + '/about', { waitUntil: 'networkidle' });
    await check('в шапке на мобильном переключателя нет', await mobile.locator('.desktop-lang').isVisible(), false);

    await mobile.locator('.burger').click();
    const mobileTrigger = mobile.locator('app-lang-switcher.on-dark .lang-trigger');
    await mobileTrigger.scrollIntoViewIfNeeded().catch(() => {});

    // Проверяем именно попадание в экран: без прокрутки меню кнопка остаётся
    // «видимой» по DOM, но лежит ниже нижнего края и недоступна для клика.
    const box = await mobileTrigger.boundingBox();
    const inViewport = !!box && box.y >= 0 && box.y + box.height <= 844;
    await check('переключатель в меню попадает в экран', inViewport, true);

    let mobileLang = 'переключить не удалось';
    try {
      await mobileTrigger.click({ timeout: 5000 });
      await mobile.locator('app-lang-switcher.on-dark .lang-option[data-tooltip="English"]')
        .click({ timeout: 5000 });
      await mobile.waitForTimeout(600);
      mobileLang = await htmlLang(mobile);
    } catch {
      // остаётся сообщение об ошибке — его и покажет проверка
    }
    await check('язык переключается с мобильного', mobileLang, 'en');

  });

  // null — первый визит: сайт открывается на казахском, его видит каждый новый посетитель
  const phoneLayout = [null, 'ru'].map(lang => section(async (check, title) => {
    const mobile = await watchedPage(PHONE, lang);
    title(`Вёрстка на телефоне (390×844), ${lang ?? 'kz по умолчанию'}`);
    // Горизонтальный вылет на телефоне: страница едет вбок вместе с шапкой и
    // подвалом. Ловится только замером, глазами на десктопе не видно.
    const pageOverflow = () => mobile.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );

    for (const path of ['/home', '/about', '/reception', '/contacts', '/projects', '/ombucmen', '/anti-corruption', '/security']) {
      await mobile.goto(BASE + path, { waitUntil: 'networkidle' });
      await mobile.waitForTimeout(400);
      await check(`${path} — нет горизонтальной прокрутки`, await pageOverflow() <= 0, true);
    }

    // биография раскрывается по клику, поэтому в обычный обход не попадает
    await mobile.goto(BASE + '/leadership', { waitUntil: 'networkidle' });
    await mobile.locator('.leader-card').first().click();
    await mobile.waitForTimeout(600);
    await check('/leadership с раскрытой биографией — нет прокрутки', await pageOverflow() <= 0, true);

    // на телефоне график приёма — карточки: каждая строка целиком в экране
    await mobile.goto(BASE + '/reception', { waitUntil: 'networkidle' });
    await mobile.waitForTimeout(400);
    const rows = await mobile.locator('.table-wrapper tbody tr').evaluateAll(trs => trs.map(tr => {
      const r = tr.getBoundingClientRect();
      return getComputedStyle(tr).display !== 'table-row' && r.left >= 0 && r.right <= innerWidth && r.height > 0;
    }));
    await check('график приёма показан карточками по ширине экрана', rows.length > 0 && rows.every(Boolean), true);
  }));

  await Promise.all([routes, notFound, ...rawKeys, menusAndLanguage, translation, phone, ...phoneLayout]);

  await section(async (check, title) => {
    title('Консоль');
    await check('нет ошибок в консоли', consoleErrors.join(' | ') || '—', '—');
  });
} finally {
  await browser?.close();
  if (server) stopServer(server);
}

const failed = checks.filter(c => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} проверок прошло`);
process.exit(failed.length ? 1 : 0);
