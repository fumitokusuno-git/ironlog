/* ==========================================================
   IRONLOG サービスワーカー
   ----------------------------------------------------------
   PWA（ホーム画面に追加したアプリ）が、電波が弱い場所や機内モードでも
   最低限開けるように、アプリ本体のファイルをこの端末にキャッシュ（保存）
   しておく役割。データ（体重・筋トレ記録など）はこれまで通り localStorage
   に保存されるので、この仕組みとは無関係（キャッシュを消してもデータは
   消えない）。

   ファイルを更新したときは CACHE_NAME のバージョン番号（v1, v2, ...）を
   1つ増やすこと。そうすることで古いキャッシュが破棄され、新しいファイルが
   使われるようになる。番号を変えないと、スマホ側が古い内容のまま更新され
   ないことがある。
   ========================================================== */

const CACHE_NAME = "ironlog-cache-v1";

// アプリの起動に最低限必要なファイル一覧
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
  "./icons/icon-180.png",
];

// インストール時：アプリ本体一式をキャッシュに保存
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

// 有効化時：古いバージョンのキャッシュを削除
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// リクエスト時の方針：
// ・Anthropic APIへのリクエスト（AIトレーナー機能）はキャッシュせず、
//   常にネットワークにそのまま流す
// ・それ以外（アプリ本体のファイル）は「まずネットワークを試し、
//   失敗したら（電波なし等）キャッシュから返す」方式にして、
//   なるべく最新版を使いつつオフラインでも開けるようにする
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  if (url.origin !== self.location.origin) {
    // 外部（Anthropic APIなど）へのリクエストはそのまま素通し
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
