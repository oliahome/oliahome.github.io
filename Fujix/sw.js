// Fujix: mở được khi mất mạng. Ưu tiên bản mới trên mạng, mất mạng thì dùng bản đã lưu. Chỉ phụ trách thư mục /Fujix/.
const C = "fujix-31", F = ["./", "lang.js", "core.js", "looks.js", "recipes.js", "tone.js", "rx.js", "smart.js", "lop.js", "raf.js", "dr.js", "drw.js", "gl.js", "erase.js", "gemini.js", "scene.js", "local.js", "app.js", "scope.js", "usb.js", "zoom.js", "kit.js", "may.js", "day.js", "copy.js", "kt.js", "classes.js", "pro.js", "guide.js", "pts.js", "thang.js", "ui.js", "thuvien.js", "learn.js", "vmp4.js", "vdoc.js", "vfx.js", "vtime.js", "vtieng.js", "vchu.js", "vgem.js", "vdai.js", "vdao.js", "video.js", "cam.png", "manifest.webmanifest", "icon-180.png", "icon-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("fujix-") && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
