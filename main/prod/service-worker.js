let cdnRoot = '';
const pingImg = 'https://cdn.2550505.com/share/ping.png';
const defaulRoot = 'https://cdn.2550505.com';
// 只认设置页的这几条线路（同 src/utils/cdn-route.js 的 CDN_ROUTES），页面发来的、库里存的都按它核对
const routes = [defaulRoot, 'https://cdn.ihan.club', 'https://cdn.ihan.fan', 'https://ihancdn.hanser.fun'];
// 这些图床的图片不带 referrer 去拉，按主机名认（本身或子域），地址里别处带了这些字不算
const thirdPictureDomain = ['hdslb.com', 'img-blog.csdnimg.cn', 'baidu.com', 'sns-webpic-qc.xhscdn.com', 'tiebapic.baidu.com', 'zhimg.com'];

function isThirdPicture(url) {
    let host;
    try {
        host = new URL(url).hostname;
    } catch (e) {
        return false;
    }
    return thirdPictureDomain.some((domain) => host === domain || host.endsWith(`.${domain}`));
}
self.addEventListener("install", () => {
    self.skipWaiting();
});
// 装好就接管已经打开的页面，第一次访问也按选好的线路加载图片
self.addEventListener('activate', (e) => {
    e.waitUntil(self.clients.claim());
});
// 页面选完线路（自动或手动）会发过来，马上生效。库只在启动时读一次，靠它的话要等 service worker 重启
self.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'cdn-root' && routes.includes(e.data.root)) {
        cdnRoot = e.data.root;
    }
});
self.addEventListener('fetch', (e) => {
    const sourceUrl = e.request.url;
    if (!cdnRoot || sourceUrl === pingImg) {
        return;
    }
    if (sourceUrl.startsWith(`${defaulRoot}/`) && cdnRoot !== defaulRoot) {
        const url = cdnRoot + sourceUrl.slice(defaulRoot.length);
        const req = new Request(url);
        // 选中的线路连不上（域名解析不了、断连）就退回原地址，不让整页图片跟着一条线路挂掉
        e.respondWith(
            fetch(req, {
                mode: 'no-cors',
                referrer: cdnRoot
            }).catch(() => fetch(e.request))
        );
        return;
    }
    if (isThirdPicture(sourceUrl)) {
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
        cdnRoot = storedCdnRoot && routes.includes(storedCdnRoot.root) ? storedCdnRoot.root : defaulRoot;
    };
};
req.onerror = () => {
    console.log("数据库出错");
};
