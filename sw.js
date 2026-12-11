/* Service worker trang quản lý Olia — chỉ để nhận THÔNG BÁO ĐẨY (web push, không dùng app bên thứ ba). Không cache gì.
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
