/* سرویس‌ورکر — کار آفلاین + گرفتنِ نسخه‌ی جدید وقتی اینترنت هست
 *
 * چرا دو روش متفاوت؟
 *   • خودِ برنامه (index.html) ← «اول اینترنت»:
 *     تا اینترنت هست، همیشه آخرین نسخه باز می‌شود؛ نبود اینترنت،
 *     نسخه‌ی ذخیره‌شده. بدون این، جایگزین‌کردن فایل روی هاست هیچ اثری
 *     نداشت و کاربر تا ابد نسخه‌ی قدیمی را می‌دید.
 *   • آیکون و لوگو ← «اول حافظه»: اینها عوض نمی‌شوند و باید سریع بیایند.
 */
const CACHE = 'charge-v2-3';
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './logo-header.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) =>
    Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

/** آیا این درخواست، بازکردنِ خودِ برنامه است (نه آیکون و لوگو)؟ */
function isPage(req) {
  if (req.mode === 'navigate' || req.destination === 'document') return true;
  try { return new URL(req.url).pathname.endsWith('.html'); } catch { return false; }
}

/**
 * آیا این درخواست، گفتگو با سرور همگام‌سازی است؟
 *
 * چرا این بررسی حیاتی است: سرویس‌ورکر پاسخِ «شماره‌ی نسخه‌ی سرور» را
 * ذخیره می‌کرد و دفعه‌ی بعد همان عدد کهنه را تحویل می‌داد. برنامه خیال
 * می‌کرد سرور هنوز عقب است، شماره‌ی کوچکی می‌فرستاد، و سرور با خطای
 * ۴۰۰ ردش می‌کرد — «جایگزینی انجام نشد». اینها هرگز نباید ذخیره شوند.
 */
function isApi(req) {
  try {
    const u = new URL(req.url);
    return u.pathname.includes('/rest/v1/')
        || u.pathname.includes('/auth/v1/')
        || u.hostname.endsWith('.supabase.co');
  } catch { return false; }
}

self.addEventListener('fetch', (e) => {
  // ── سرور همگام‌سازی: هرگز دست نزن، مستقیم برود اینترنت ──
  if (isApi(e.request)) return;

  if (e.request.method !== 'GET') return;

  // ── خودِ برنامه: اول اینترنت ──
  if (isPage(e.request)) {
    e.respondWith(
      fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(e.request).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // ── بقیه (آیکون، لوگو، منیفست): اول حافظه ──
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
