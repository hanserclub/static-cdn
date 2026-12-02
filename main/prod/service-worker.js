let cdnRoot = '';
const pingImg = 'https://cdn.2550505.com/share/ping.png';
const defaulRoot = 'https://cdn.2550505.com';
self.addEventListener("install", () => {
    self.skipWaiting();
});
// 装好就接管已经打开的页面，第一次访问也按选好的线路加载图片
self.addEventListener('activate', (e) => {
    e.waitUntil(self.clients.claim());
});
// 页面选完线路（自动或手动）会发过来，马上生效。库只在启动时读一次，靠它的话要等 service worker 重启
self.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'cdn-root' && e.data.root) {
        cdnRoot = e.data.root;
    }
});
self.addEventListener('fetch', (e) => {
    const sourceUrl = e.request.url;
    if (!cdnRoot || sourceUrl === pingImg) {
        return;
    }
    if (sourceUrl.includes(defaulRoot) && cdnRoot && cdnRoot !== defaulRoot) {
        const url = sourceUrl.replace(defaulRoot, cdnRoot);
        const req = new Request(url);
        // 选中的线路连不上（域名解析不了、断连）就退回原地址，不让整页图片跟着一条线路挂掉
        e.respondWith(
            fetch(req, {
                mode: 'no-cors',
                referrer: cdnRoot
            }).catch(() => fetch(e.request))
        );
    }
    const thirdPictureDomain = ['hdslb.com', 'img-blog.csdnimg.cn', 'baidu.com', 'sns-webpic-qc.xhscdn.com', 'tiebapic.baidu.com', 'zhimg.com'];
    if (thirdPictureDomain.find((item) => sourceUrl.includes(item))) {
        e.respondWith(
            fetch(sourceUrl, {
                referrerPolicy: 'no-referrer'
            }).then((response) => {
                return response;
            })
        );
    }
});

// 创建或链接数据库
const req = indexedDB.open("cdn", 1);
req.onupgradeneeded = () => {
    const db = req.result;
    // 创建表
    const store = db.createObjectStore("cdnRoot", {keyPath: 'id'}, {autoIncrement: true});
    // 设置id为主键
    store.createIndex('cdnRoot_id_unqiue', 'id', {unique: true});
};

req.onsuccess = (event) => {
    const db = event.target.result;
    const transaction = db.transaction(['cdnRoot'], 'readwrite');
    const store = transaction.objectStore('cdnRoot');
    store.get(1).onsuccess = (event) => {
        // 页面已经发来新线路的话以它为准，库里可能还是旧值
        if (cdnRoot) {
            return;
        }
        const storedCdnRoot = event.target.result;
        cdnRoot = storedCdnRoot ? storedCdnRoot.root : defaulRoot;
    };
};
req.onerror = () => {
    console.log("数据库出错");
};
