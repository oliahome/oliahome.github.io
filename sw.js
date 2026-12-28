/* Service worker trang quản lý Olia: (1) nhận THÔNG BÁO ĐẨY (web push, không dùng app bên thứ ba), (2) mở trang khi mất mạng (cuối tệp).
   Push gửi rỗng -> SW hỏi máy chủ layThongBaoPush(endpoint) lấy nội dung tin chờ của đúng máy này. */
var API = "https://script.google.com/macros/s/AKfycbygGmVkODZFun3jXnDih-udYXSusG9xUb_QrvV-MPG40OR8qh0qD5gvh95rD1IxfoyIAw/exec";
var MD = { title: "Olia Home", body: "Có cập nhật mới — bấm để xem", url: "ql" };
var TEN = { don: "Đơn mới", chat: "Tin nhắn", airbnb: "Airbnb", khach: "Khách sắp đến" };
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
function layTin() {
  var het = new Promise(function (ok) { setTimeout(function () { ok(null); }, 20000); });
  var hoi = self.registration.pushManager.getSubscription().then(function (sub) {
    if (!sub) return null;
    return fetch(API, { method: "POST", redirect: "follow", credentials: "omit", cache: "no-store", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ham: "layThongBaoPush", args: [sub.endpoint] }) })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (r) { return r && r.ok && r.data && r.data.title ? r.data : null; });
  }).catch(function () { return null; });
  return Promise.race([hoi, het]);
}
self.addEventListener("push", function (e) {
  e.waitUntil(layTin().then(function (t) {
    t = t || MD; var tag = String(t.tag || "");
    return self.registration.getNotifications(tag ? { tag: tag } : {}).then(function (cu) {
      var ds = tag ? ((cu[0] && cu[0].data && cu[0].data.ds) || []) : [];
      ds = [String(t.body || t.title)].concat(ds).slice(0, 20);
      if (tag) cu.forEach(function (n) { n.close(); });
      return self.registration.showNotification(ds.length > 1 ? (TEN[tag] || t.title) + " (" + ds.length + ")" : String(t.title || MD.title), {
        body: ds.slice(0, 5).join("\n") + (ds.length > 5 ? "\n… và " + (ds.length - 5) + " tin nữa" : ""),
        icon: "ql-icon-180.png", badge: "ql-icon-180.png", lang: "vi", tag: tag || undefined, renotify: !!tag, data: { url: String(t.url || MD.url), ds: ds, tag: tag, tieu: String(t.title || "") } });
    });
  }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var d = e.notification.data || {}, tin = { olia: "tb", tag: d.tag || "", tieu: d.tieu || e.notification.title || "" };   /* mở app tới đúng thẻ thông báo trên trang */
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (ds) {
    for (var i = 0; i < ds.length; i++) if (/\/ql/.test(ds[i].url) && "focus" in ds[i]) { ds[i].postMessage(tin); return ds[i].focus(); }
    return self.clients.openWindow((d.url || MD.url) + "#tb=" + encodeURIComponent(tin.tag) + "&tt=" + encodeURIComponent(tin.tieu));
  }));
});

/* ---- MỞ TRANG KHI MẤT MẠNG ----
   Giữ trên máy đúng một bản trang /ql và phông chữ của trang. Có mạng thì luôn lấy bản mới trên mạng trước; mạng đứt, máy chủ hỏng
   hoặc quá 4 giây chưa trả lời mới dùng bản cất (trang tự tải lại vì có bản mới, địa chỉ có ?r=, thì đợi 15 giây). Trang khách, trang Fujix và mọi lệnh gọi máy chủ không đi qua đây.
   Dữ liệu khách không nằm ở đây (trang tự lưu trong localStorage, đăng xuất là xoá). */
var KHO = "olia-ql-1", TRANG = "/ql";
function laTrang(u) { return u.origin === self.location.origin && /^\/ql(\.html)?$/.test(u.pathname); }
function catTrang(r) {   /* chỉ cất bản tải đủ, đúng trang quản lý, không qua chuyển hướng */
  if (!r || r.status !== 200 || r.redirected || r.type !== "basic" || !/text\/html/i.test(r.headers.get("content-type") || "")) return Promise.resolve();
  return caches.open(KHO).then(function (c) { return c.put(TRANG, r); });
}
function banCat() { return caches.open(KHO).then(function (c) { return c.match(TRANG); }).catch(function () {}); }
self.addEventListener("install", function (e) { e.waitUntil(fetch(TRANG).then(catTrang).catch(function () {})); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ds) { return Promise.all(ds.filter(function (k) { return /^olia-ql-/.test(k) && k !== KHO; }).map(function (k) { return caches.delete(k); })); }).catch(function () {}));
});
self.addEventListener("fetch", function (e) {
  var q = e.request, u; if (q.method !== "GET") return;
  try { u = new URL(q.url); } catch (x) { return; }
  if (q.mode === "navigate") {
    if (!laTrang(u)) return;
    var moi = fetch(q);
    e.waitUntil(moi.then(function (r) { return catTrang(r.clone()); }).catch(function () {}));
    e.respondWith(banCat().then(function (cu) {
      if (!cu) return moi;
      return Promise.race([moi.then(function (r) { return r.status >= 400 ? cu : r; }, function () { return cu; }),
        new Promise(function (ok) { setTimeout(function () { ok(cu); }, /[?&]r=\d/.test(u.search) ? 15000 : 4000); })]);
    }));
    return;
  }
  if (u.hostname === "fonts.gstatic.com" && /^\/s\/bevietnampro\//.test(u.pathname))
    e.respondWith(caches.open(KHO).then(function (c) { return c.match(u.href); }).catch(function () {}).then(function (co) { return co || fetch(q); }));
});
