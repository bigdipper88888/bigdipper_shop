/* ===== 00-core.js ===== */
/* 北斗杂货铺 · core
 * 纯 ES2017、经典脚本；不依赖任何外部库。
 * 插件版与离线小工具版共用这一份源码。
 */
(function (BD) {
  'use strict';

  BD.version = '1.0.0';

  /* ---------- 运行配置 ----------
   * search       是否允许联网检索（离线小工具版为 false）
   * download     是否允许下载备份文件（离线小工具版为 false）
   * openExternal 是否允许打开外部链接（离线小工具版为 false）
   */
  BD.config = {
    search: true,
    download: true,
    openExternal: true,
    storageMode: 'web',
    visitorMode: false,
    wikiTimeout: 8000,
    locale: 'zh'
  };
  BD.configure = function (next) {
    if (!next) return BD.config;
    for (var k in next) {
      if (Object.prototype.hasOwnProperty.call(next, k)) BD.config[k] = next[k];
    }
    return BD.config;
  };

  /* IUCN 红色名录与中国野保等级 */
  BD.IUCN_LEVELS = [
    { value: '', label: '未评估' },
    { value: 'EX', label: '灭绝 EX' },
    { value: 'EW', label: '野外灭绝 EW' },
    { value: 'CR', label: '极危 CR' },
    { value: 'EN', label: '濒危 EN' },
    { value: 'VU', label: '易危 VU' },
    { value: 'NT', label: '近危 NT' },
    { value: 'LC', label: '无危 LC' },
    { value: 'DD', label: '数据缺乏 DD' },
    { value: 'NE', label: '未评估 NE' }
  ];
  BD.PROTECTION_LEVELS = [
    { value: '', label: '未标注' },
    { value: '国家一级', label: '国家一级' },
    { value: '国家二级', label: '国家二级' },
    { value: '三有', label: '三有保护' },
    { value: 'CITES I', label: 'CITES 附录 I' },
    { value: 'CITES II', label: 'CITES 附录 II' },
    { value: 'CITES III', label: 'CITES 附录 III' },
    { value: '地方保护', label: '地方保护' },
    { value: '其他', label: '其他' }
  ];
  BD.levelLabel = function (levels, value) {
    var key = String(value || '').trim();
    for (var i = 0; i < levels.length; i += 1) {
      if (levels[i].value === key) return levels[i].label;
    }
    return key;
  };

  /* ---------- 基础工具 ---------- */
  var util = {};

  util.esc = function (value) {
    return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  };
  util.attr = util.esc;

  var uidSeed = 0;
  util.uid = function (prefix) {
    uidSeed += 1;
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + uidSeed.toString(36);
  };

  util.pad = function (n) { return n < 10 ? '0' + n : '' + n; };

  util.today = function () {
    var d = new Date();
    return d.getFullYear() + '-' + util.pad(d.getMonth() + 1) + '-' + util.pad(d.getDate());
  };

  util.dateLabel = function (iso) {
    if (!iso) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
    if (!m) return String(iso);
    return m[1] + '.' + m[2] + '.' + m[3];
  };

  util.fromNow = function (iso) {
    if (!iso) return '';
    var t = new Date(iso).getTime();
    if (!t) return '';
    var diff = Date.now() - t;
    var day = Math.floor(diff / 86400000);
    if (day <= 0) {
      var hour = Math.floor(diff / 3600000);
      if (hour <= 0) return '刚刚';
      return hour + ' 小时前';
    }
    if (day < 30) return day + ' 天前';
    if (day < 365) return Math.floor(day / 30) + ' 个月前';
    return Math.floor(day / 365) + ' 年前';
  };

  util.debounce = function (fn, wait) {
    var timer = null;
    return function () {
      var ctx = this;
      var args = arguments;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { timer = null; fn.apply(ctx, args); }, wait);
    };
  };

  util.byId = function (id) { return document.getElementById(id); };

  util.q = function (root, sel) { return root ? root.querySelector(sel) : null; };
  util.qa = function (root, sel) {
    if (!root) return [];
    return Array.prototype.slice.call(root.querySelectorAll(sel));
  };

  util.escapeXml = function (value) {
    return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch];
    });
  };

  util.safeUrl = function (url) {
    var u = String(url || '').trim();
    if (/^https?:\/\/[^\s]+$/i.test(u)) return u;
    return '';
  };

  util.clampText = function (value, max) {
    var s = String(value || '').replace(/\s+/g, ' ').trim();
    if (s.length <= max) return s;
    return s.slice(0, max) + '…';
  };

  util.tags = function (input) {
    if (Array.isArray(input)) {
      return input.map(function (t) { return String(t).trim(); }).filter(Boolean);
    }
    return String(input || '')
      .split(/[,，、;；\s]+/)
      .map(function (t) { return t.trim(); })
      .filter(Boolean);
  };

  util.sum = function (list, key) {
    return list.reduce(function (acc, item) {
      var n = parseFloat(item[key]);
      return acc + (isNaN(n) ? 0 : n);
    }, 0);
  };

  util.money = function (n) {
    var v = parseFloat(n);
    if (isNaN(v)) v = 0;
    var fixed = Math.round(v * 100) / 100;
    var parts = String(fixed).split('.');
    if (parts[1] === undefined) return parts[0] + '.00';
    if (parts[1].length === 1) return parts[0] + '.' + parts[1] + '0';
    return parts[0] + '.' + parts[1];
  };

  /* 简易 Markdown：只支持标题、列表、粗体、段落，全部先转义，避免注入。 */
  util.richText = function (text) {
    var raw = String(text || '').replace(/\r\n/g, '\n');
    if (!raw.trim()) return '';
    var lines = raw.split('\n');
    var out = [];
    var listOpen = false;
    function closeList() {
      if (listOpen) { out.push('</ul>'); listOpen = false; }
    }
    for (var i = 0; i < lines.length; i += 1) {
      var line = lines[i];
      var trimmed = line.trim();
      if (!trimmed) { closeList(); continue; }
      if (/^###\s+/.test(trimmed)) {
        closeList();
        out.push('<h4>' + inline(trimmed.replace(/^###\s+/, '')) + '</h4>');
      } else if (/^##\s+/.test(trimmed)) {
        closeList();
        out.push('<h3>' + inline(trimmed.replace(/^##\s+/, '')) + '</h3>');
      } else if (/^#\s+/.test(trimmed)) {
        closeList();
        out.push('<h3>' + inline(trimmed.replace(/^#\s+/, '')) + '</h3>');
      } else if (/^[-*·]\s+/.test(trimmed)) {
        if (!listOpen) { out.push('<ul>'); listOpen = true; }
        out.push('<li>' + inline(trimmed.replace(/^[-*·]\s+/, '')) + '</li>');
      } else {
        closeList();
        out.push('<p>' + inline(trimmed) + '</p>');
      }
    }
    closeList();
    return out.join('');
  };

  function inline(text) {
    var safe = util.esc(text);
    safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    safe = safe.replace(/`([^`]+)`/g, '<code>$1</code>');
    return safe;
  }
  util.inline = inline;

  BD.util = util;

  /* ---------- 占位图：没有任何照片时，每个档案都有一张「待收录」星图 ---------- */
  function hashString(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul ? Math.imul(h, 16777619) : (h * 16777619) >>> 0;
    }
    return Math.abs(h);
  }

  function pseudo(seed) {
    var s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  var placeholderCache = {};

  util.placeholder = function (label, seedText) {
    var raw = String(label || '').trim() || '待收录';
    var seed = hashString(raw + '|' + (seedText || ''));
    var cacheKey = raw + '|' + seed;
    if (placeholderCache[cacheKey]) return placeholderCache[cacheKey];

    var rnd = pseudo(seed);
    var stars = '';
    for (var i = 0; i < 26; i += 1) {
      var x = Math.round(rnd() * 620) + 10;
      var y = Math.round(rnd() * 300) + 10;
      var r = (rnd() * 1.6 + 0.5).toFixed(2);
      var o = (rnd() * 0.6 + 0.25).toFixed(2);
      stars += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#e9e2c9" opacity="' + o + '"/>';
    }

    var caption = raw.length > 14 ? raw.slice(0, 14) + '…' : raw;

    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 440" width="640" height="440">' +
      '<defs>' +
      '<linearGradient id="bg" x1="0" y1="0" x2="0.2" y2="1">' +
      '<stop offset="0" stop-color="#081a26"/><stop offset="0.55" stop-color="#0f3441"/><stop offset="1" stop-color="#06131d"/>' +
      '</linearGradient>' +
      '<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#1f6f78" stop-opacity="0.55"/><stop offset="1" stop-color="#0b2530" stop-opacity="0"/>' +
      '</linearGradient>' +
      '<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">' +
      '<stop offset="0" stop-color="#f0dfb4" stop-opacity="0.55"/><stop offset="1" stop-color="#f0dfb4" stop-opacity="0"/>' +
      '</radialGradient>' +
      '</defs>' +
      '<rect width="640" height="440" fill="url(#bg)"/>' +
      stars +
      '<circle cx="520" cy="96" r="96" fill="url(#glow)"/>' +
      '<circle cx="520" cy="96" r="35" fill="#f1e4c3" opacity="0.92"/>' +
      '<circle cx="505" cy="86" r="35" fill="#0c2531" opacity="0.55"/>' +
      '<path d="M0 330 C 90 300 150 356 240 336 C 330 316 400 356 470 340 C 540 324 590 344 640 328 L640 440 L0 440 Z" fill="url(#sea)"/>' +
      '<path d="M0 366 C 90 342 150 388 240 372 C 330 356 400 390 470 376 C 540 362 590 378 640 366" fill="none" stroke="#7fc7bd" stroke-opacity="0.38" stroke-width="2"/>' +
      '<path d="M0 396 C 90 374 150 414 240 400 C 330 386 400 416 470 404 C 540 392 590 406 640 396" fill="none" stroke="#7fc7bd" stroke-opacity="0.2" stroke-width="2"/>' +
      '<g opacity="0.75" stroke="#d8b46a" stroke-width="1.1" fill="none">' +
      '<path d="M96 118 L150 88 L214 108 L268 76 L330 100 L392 70"/>' +
      '</g>' +
      '<g fill="#f4e7c8">' +
      '<circle cx="96" cy="118" r="3.4"/><circle cx="150" cy="88" r="2.6"/><circle cx="214" cy="108" r="3"/><circle cx="268" cy="76" r="2.4"/><circle cx="330" cy="100" r="3.2"/><circle cx="392" cy="70" r="2.2"/>' +
      '</g>' +
      '<g transform="translate(96,214)" fill="none" stroke="#9fd8cb" stroke-opacity="0.75" stroke-width="1.6">' +
      '<path d="M0 34 C 26 8 70 4 96 22 C 70 44 26 48 0 34 Z"/>' +
      '<path d="M0 34 C 32 34 64 44 96 62 C 60 68 22 56 0 34 Z" stroke-opacity="0.45"/>' +
      '<path d="M8 32 C 30 22 52 18 74 20" stroke-opacity="0.5"/>' +
      '</g>' +
      '<text x="320" y="246" text-anchor="middle" font-family="Songti SC, SimSun, serif" font-size="30" fill="#f4e7c8" letter-spacing="4">' + util.escapeXml(caption) + '</text>' +
      '<text x="320" y="288" text-anchor="middle" font-family="Songti SC, SimSun, serif" font-size="15" fill="#9fd8cb" letter-spacing="8">待 收 录</text>' +
      '<text x="320" y="312" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="9" fill="#7fa7a2" letter-spacing="5">PENDING / FIELD NOTE</text>' +
      '</svg>';

    var uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    placeholderCache[cacheKey] = uri;
    return uri;
  };

  /* ---------- 照片仓库：优先 IndexedDB，失败时退回 localStorage ---------- */
  var DB_NAME = 'beidou-shop';
  var DB_VERSION = 1;
  var DB_STORE = 'photos';
  var PHOTO_LS = 'beidou.photos.v1';
  var dbPromise = null;

  function openDB() {
    if (!window.indexedDB) return Promise.reject(new Error('no-indexeddb'));
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      var req;
      try {
        req = window.indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        reject(err);
        return;
      }
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('idb-open-failed')); };
      req.onblocked = function () { reject(new Error('idb-blocked')); };
    });
    return dbPromise;
  }

  var photos = {
    data: {},
    mode: 'memory',
    ready: null
  };

  photos.get = function (id) {
    return id ? this.data[id] : '';
  };

  photos.boot = function () {
    var self = this;
    if (self.ready) return self.ready;

    /* 小红书容器：照片存在容器 Storage 里，每个 key 一张 */
    if (BD.storage && BD.storage.mode === 'xhs') {
      var api = xhsApi();
      self.mode = 'xhs';
      if (!api) {
        self.mode = 'memory';
        self.ready = Promise.resolve();
        return self.ready;
      }
      var st = BD.getState ? BD.getState() : null;
      var ids = [];
      if (st) {
        [st.specimens, st.books, st.goods].forEach(function (list) {
          (list || []).forEach(function (item) {
            if (item && item.photoId && ids.indexOf(item.photoId) < 0) ids.push(item.photoId);
          });
        });
        (st.books || []).forEach(function (book) {
          (book.attachments || []).forEach(function (att) {
            if (att && att.refId && ids.indexOf(att.refId) < 0) ids.push(att.refId);
          });
        });
        Object.keys(st.tarot || {}).forEach(function (key) {
          var entry = st.tarot[key];
          if (entry && entry.photoId && ids.indexOf(entry.photoId) < 0) ids.push(entry.photoId);
        });
      }
      self.ready = Promise.all(ids.map(function (id) {
        return api.getStorage({ key: PHOTO_KEY_PREFIX + id }).then(function (res) {
          var raw = res && res.data;
          if (!raw) return;
          try {
            self.data[id] = JSON.parse(raw);
          } catch (err) {}
        }).catch(function () {});
      })).then(function () { return null; });
      return self.ready;
    }

    /* 离线容器里没有可用 SDK 时只保留内存数据，不退回浏览器存储 */
    if (BD.config.storageMode === 'xhs') {
      self.mode = 'memory';
      self.ready = Promise.resolve();
      return self.ready;
    }

    var opened = openDB().then(function (db) {
      self.mode = 'idb';
      return new Promise(function (resolve, reject) {
        var tx;
        try {
          tx = db.transaction(DB_STORE, 'readonly');
        } catch (err) {
          reject(err);
          return;
        }
        var req = tx.objectStore(DB_STORE).openCursor();
        req.onsuccess = function () {
          var cursor = req.result;
          if (cursor) {
            if (cursor.value) self.data[cursor.key] = cursor.value;
            cursor.continue();
          } else {
            resolve();
          }
        };
        req.onerror = function () { reject(req.error); };
      });
    });
    /* 某些容器里 IndexedDB 可能一直挂起，超时后走本地存储兜底 */
    var timeout = new Promise(function (resolve, reject) {
      setTimeout(function () { reject(new Error('idb-timeout')); }, 1500);
    });
    self.ready = Promise.race([opened, timeout]).catch(function () {
      self.mode = 'local';
      try {
        var raw = window.localStorage.getItem(PHOTO_LS);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') self.data = parsed;
        }
      } catch (err) {
        self.mode = 'memory';
      }
      return null;
    });
    return self.ready;
  };

  photos.put = function (dataUrl) {
    var id = util.uid('ph');
    this.data[id] = dataUrl;
    if (this.mode === 'xhs') {
      var api = xhsApi();
      if (api) {
        BD.storage.enqueue(function () {
          return api.setStorage({ key: PHOTO_KEY_PREFIX + id, data: JSON.stringify(dataUrl) }).then(function (res) {
            if (!res || res.errMsg !== 'setStorage:ok') throw new Error('photo-unconfirmed');
          });
        });
      }
    } else if (this.mode === 'idb') {
      openDB().then(function (db) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(dataUrl, id);
      }).catch(function () {
        photos.mode = 'local';
        photos.flushLocal();
      });
    } else if (this.mode === 'local') {
      this.flushLocal();
    }
    return id;
  };

  photos.remove = function (id) {
    if (!id) return;
    delete this.data[id];
    if (this.mode === 'xhs') {
      var api = xhsApi();
      if (api) {
        BD.storage.enqueue(function () {
          return api.removeStorage({ key: PHOTO_KEY_PREFIX + id });
        });
      }
    } else if (this.mode === 'idb') {
      openDB().then(function (db) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(id);
      }).catch(function () {});
    } else if (this.mode === 'local') {
      this.flushLocal();
    }
  };

  photos.flushLocal = function () {
    try {
      window.localStorage.setItem(PHOTO_LS, JSON.stringify(this.data));
    } catch (err) {
      if (BD.toast) BD.toast('图片过多，浏览器存储已满，请先导出备份');
    }
  };

  photos.importAll = function (map, done) {
    if (!map || typeof map !== 'object') { done && done(); return; }
    var self = this;
    var keys = Object.keys(map);
    for (var i = 0; i < keys.length; i += 1) self.data[keys[i]] = map[keys[i]];
    if (self.mode === 'xhs') {
      var api = xhsApi();
      if (!api) { done && done(); return; }
      var last = keys.length ? keys.length : 0;
      if (!last) { done && done(); return; }
      keys.forEach(function (k) {
        BD.storage.enqueue(function () {
          return api.setStorage({ key: PHOTO_KEY_PREFIX + k, data: JSON.stringify(map[k]) }).then(function (res) {
            if (!res || res.errMsg !== 'setStorage:ok') throw new Error('photo-unconfirmed');
          });
        });
      });
      BD.storage.queue.then(function () { done && done(); });
    } else if (self.mode === 'idb') {
      openDB().then(function (db) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        var store = tx.objectStore(DB_STORE);
        keys.forEach(function (k) { store.put(map[k], k); });
        tx.oncomplete = function () { done && done(); };
        tx.onerror = function () { done && done(); };
      }).catch(function () { done && done(); });
    } else if (self.mode === 'local') {
      self.flushLocal();
      done && done();
    } else {
      done && done();
    }
  };

  BD.photos = photos;

  /* ---------- 状态 ---------- */
  var LS_KEY = 'beidou.state.v1';

  function defaultState() {
    var now = new Date();
    function iso(offsetDays) {
      return new Date(now.getTime() - offsetDays * 86400000).toISOString();
    }
    return {
      version: 1,
      createdAt: now.toISOString(),
      meta: {},
      tarot: {},
      specimens: [
        {
          id: util.uid('sp'),
          name: '灯塔水母',
          latin: 'Turritopsis dohrnii',
          category: '海洋生物',
          group: '刺胞动物门 · 水螅纲',
          family: '棒螅水母科',
          habitat: '温带至热带的近岸海域，附着于礁石与船底',
          features: '伞径约 4–5 毫米，伞缘有细密触手。性成熟后可以退回水螅体阶段，理论上能反复循环，被称为「永生水母」。',
          note: '第一次在潮池里看到它，像一枚被海水磨亮的小灯。记录于退潮后的第二天。',
          tags: ['水母', '潮间带', '永生'],
          date: util.today(),
          source: 'https://baike.baidu.com/item/灯塔水母',
          photoId: '',
          createdAt: iso(6),
          updatedAt: iso(6)
        },
        {
          id: util.uid('sp'),
          name: '中国鲎',
          latin: 'Tachypleus tridentatus',
          category: '节肢动物',
          group: '节肢动物门 · 肢口纲',
          family: '鲎科',
          habitat: '东海、南海的沙质滩涂，幼体在潮间带育幼',
          features: '蓝绿色血液含血蓝蛋白，遇氧呈蓝色。身体分头胸甲、腹甲与剑尾，被称为「活化石」。',
          note: '只观察，不采集。夜里产卵上滩，蓝色血的书里写过很多次，真正见到时还是屏住了呼吸。',
          tags: ['活化石', '保护动物', '滩涂'],
          date: util.today(),
          source: 'https://baike.baidu.com/item/鲎',
          photoId: '',
          createdAt: iso(12),
          updatedAt: iso(12)
        },
        {
          id: util.uid('sp'),
          name: '鹦鹉螺',
          latin: 'Nautilus pompilius',
          category: '软体动物',
          group: '软体动物门 · 头足纲',
          family: '鹦鹉螺科',
          habitat: '印度洋—太平洋热带海域，白天栖息于 200–700 米深水',
          features: '外壳由气室分隔，靠调节气室中的气体与液体控制浮力。被称作「海洋中的活化石」。',
          note: '壳的螺旋像一条被压进石头里的星河。等待补拍一张自己的照片。',
          tags: ['头足类', '浮力', '贝壳'],
          date: util.today(),
          source: 'https://baike.baidu.com/item/鹦鹉螺',
          photoId: '',
          createdAt: iso(2),
          updatedAt: iso(2)
        }
      ],
      books: [
        {
          id: util.uid('bk'),
          title: '潮间带的十二时辰',
          category: '科普',
          intro: '从一次退潮写起：潮池里的生物如何在六小时里换一套生活。',
          content: '## 一、潮水的钟表\n潮间带是海洋写给陆地的信，涨落之间，每个小时都有不同的住客。\n\n- 退潮后的第 1 小时：先到的是滨螺与藤壶\n- 第 3 小时：海葵打开触手，螃蟹从石缝里出来\n- 第 5 小时：水洼开始升温，注意不要翻动石块\n\n## 二、观察时要带什么\n1. 防滑鞋与手套\n2. 透明观察盒（用完放回原处）\n3. 记录本：时间、潮位、温度、遇到的物种\n\n> 不带走活体，不留下垃圾。',
          tags: ['潮间带', '观察', '入门'],
          source: '',
          photoId: '',
          createdAt: iso(9)
        },
        {
          id: util.uid('bk'),
          title: '水彩海月：从线稿到晕染',
          category: '绘画教程',
          intro: '画一枚会发光的水母：铺色、留白、让颜料自己游动。',
          content: '## 材料\n- 300g 中粗水彩纸\n- 群青、酞菁蓝、一点点玫瑰红\n- 留白胶\n\n## 步骤\n1. 用 2B 铅笔轻轻起稿，只画伞缘和触手的走向。\n2. 湿画法铺底色：纸面刷清水，群青从伞顶向下晕开。\n3. 趁半干点入酞菁蓝，让边缘自然散开。\n4. 干透后用白颜料勾出伞缘高光。\n\n**关键**：不要反复涂抹，水母的通透感来自「让颜色停在那里」。',
          tags: ['水彩', '教程', '海洋'],
          source: '',
          photoId: '',
          createdAt: iso(3)
        }
      ],
      goods: [
        {
          id: util.uid('gd'),
          name: '北斗七星徽章',
          category: '徽章',
          spec: '黄铜镀金 · 直径 32mm · 珐琅填色 · 蝴蝶扣',
          qty: 20,
          costMaterial: 3.6,
          costLabor: 1.8,
          costPackage: 0.8,
          costOther: 0.4,
          price: 29,
          note: '星星的位置按十月下旬的夜空排，第七颗稍微偏一点才是北斗。',
          tags: ['星图', '珐琅', '小批量'],
          date: util.today(),
          photoId: '',
          createdAt: iso(5)
        },
        {
          id: util.uid('gd'),
          name: '海月亚克力立牌',
          category: '亚克力',
          spec: '5mm 透明亚克力 · 12cm 高 · 双面印刷 · 附透明底座',
          qty: 12,
          costMaterial: 8.5,
          costLabor: 3,
          costPackage: 1.2,
          costOther: 0.6,
          price: 42,
          note: '边缘做了一点磨砂，逆光时像水母的伞缘。',
          tags: ['立牌', '海洋', '周边'],
          date: util.today(),
          photoId: '',
          createdAt: iso(1)
        }
      ],
      notes: [
        {
          id: util.uid('nt'),
          text: '周五 15:20 退潮，带上观察盒与手电，去东堤看鲎。',
          color: 0,
          createdAt: iso(1)
        },
        {
          id: util.uid('nt'),
          text: '补拍：鹦鹉螺的螺旋要侧光，背景用深蓝布。',
          color: 1,
          createdAt: iso(4)
        }
      ],
      essays: [
        {
          id: util.uid('es'),
          title: '关于收集这件事',
          text: '我收集的不是标本，是某一天的光线、潮位和当时的心情。\n\n把它们放在同一个货架上，好像就能证明那些下午真的存在过。',
          createdAt: iso(7)
        }
      ],
      ui: {
        lastPage: 'home',
        coverSeen: false
      }
    };
  }

  var state = null;

  function normalizeState(input) {
    var base = defaultState();
    if (!input || typeof input !== 'object') return base;
    var next = Object.assign({}, base, input);
    ['specimens', 'books', 'goods', 'notes', 'essays'].forEach(function (key) {
      if (!Array.isArray(next[key])) next[key] = base[key];
    });
    next.ui = Object.assign({ lastPage: 'home', coverSeen: false }, next.ui || {});
    next.meta = Object.assign({}, base.meta || {}, next.meta || {});
    if (!next.tarot || typeof next.tarot !== 'object' || Array.isArray(next.tarot)) next.tarot = {};
    next.version = 1;
    return next;
  }

  /* ---------- 存储后端 ----------
   * web  ：浏览器 localStorage + IndexedDB（插件与 GitHub Pages 版）
   * xhs  ：小红书小工具容器 Storage（离线版，按容器规范不使用浏览器存储兜底）
   * memory：容器内 SDK 不可用时的临时模式，只保留在本次会话
   */
  var STATE_KEY = LS_KEY;
  var PHOTO_KEY_PREFIX = 'beidou.photo.';

  var storage = {
    mode: 'browser',
    booted: null,
    pendingState: null,
    readFailed: false,
    blockWrites: false,
    warned: false,
    hadState: false,
    queue: Promise.resolve()
  };

  function xhsApi() {
    var api = window.xhs && window.xhs.miniTool;
    if (api && typeof api.setStorage === 'function' && typeof api.getStorage === 'function') return api;
    return null;
  }

  storage.detect = function () {
    if (BD.config.storageMode === 'xhs') {
      this.mode = xhsApi() ? 'xhs' : 'memory';
    } else {
      this.mode = 'browser';
    }
    return this.mode;
  };

  storage.boot = function () {
    var self = this;
    if (self.booted) return self.booted;
    self.detect();
    if (self.mode === 'xhs') {
      var api = xhsApi();
      self.booted = api.getStorage({ key: STATE_KEY }).then(function (res) {
        var raw = res && res.data;
        if (raw !== null && raw !== undefined && raw !== '') self.pendingState = raw;
      }).catch(function () {
        self.readFailed = true;
        self.blockWrites = true;
      });
    } else if (self.mode === 'memory') {
      self.blockWrites = true;
      self.booted = Promise.resolve();
    } else {
      self.booted = Promise.resolve();
    }
    return self.booted;
  };

  storage.enqueue = function (task) {
    var self = this;
    self.queue = self.queue.then(task).catch(function () {
      self.failed = true;
      if (BD.toast && !self.warned) {
        self.warned = true;
        BD.toast('本地缓存写入失败，请先复制一份备份');
      }
    });
    return self.queue;
  };

  storage.writeState = function (json) {
    var self = this;
    if (self.blockWrites) {
      if (BD.toast && !self.warned) {
        self.warned = true;
        BD.toast('当前无法写入本地数据，编辑只在本次打开期间有效');
      }
      return false;
    }
    if (self.mode === 'xhs') {
      var api = xhsApi();
      if (!api) return false;
      self.enqueue(function () {
        return api.setStorage({ key: STATE_KEY, data: json }).then(function (res) {
          if (!res || res.errMsg !== 'setStorage:ok') throw new Error('storage-unconfirmed');
        });
      });
      return true;
    }
    if (self.mode === 'memory') return false;
    try {
      window.localStorage.setItem(STATE_KEY, json);
      return true;
    } catch (err) {
      if (BD.toast) BD.toast('存储空间不足，请先导出备份再继续添加');
      return false;
    }
  };

  storage.label = function () {
    if (this.mode === 'xhs') return '小红书容器缓存（单个 key 1MB，总计 10MB）';
    if (this.mode === 'memory') return '未连接持久存储（关闭后不保留，请先复制备份）';
    return '浏览器本地存储';
  };

  BD.storage = storage;

  function loadState() {
    if (storage.pendingState) {
      storage.hadState = true;
      try {
        return normalizeState(JSON.parse(storage.pendingState));
      } catch (err) {
        storage.readFailed = true;
        storage.blockWrites = true;
        return defaultState();
      }
    }
    if (storage.mode === 'browser') {
      try {
        var raw = window.localStorage.getItem(LS_KEY);
        if (!raw) return defaultState();
        storage.hadState = true;
        return normalizeState(JSON.parse(raw));
      } catch (err) {
        storage.readFailed = true;
        storage.blockWrites = true;
        return defaultState();
      }
    }
    return defaultState();
  }

  function saveState() {
    var json;
    try {
      json = JSON.stringify(state);
    } catch (err) {
      return false;
    }
    return storage.writeState(json);
  }

  BD.getState = function () { return state; };
  BD.loadState = loadState;
  BD.saveState = saveState;
  BD.defaultState = defaultState;
  BD.normalizeState = normalizeState;
  BD.initState = function () {
    state = loadState();
    BD.state = state;
    return state;
  };
  BD.replaceState = function (next) {
    state = normalizeState(next);
    BD.state = state;
    saveState();
    return state;
  };

  /* ---------- 图片处理 ---------- */
  function dataUrlToImage(dataUrl) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('image-decode-failed')); };
      img.src = dataUrl;
    });
  }

  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error || new Error('read-failed')); };
      reader.readAsDataURL(blob);
    });
  }

  function downscale(dataUrl, maxEdge, quality) {
    return dataUrlToImage(dataUrl).then(function (img) {
      var w = img.naturalWidth || img.width;
      var h = img.naturalHeight || img.height;
      if (!w || !h) return dataUrl;
      var scale = Math.min(1, maxEdge / Math.max(w, h));
      var cw = Math.max(1, Math.round(w * scale));
      var ch = Math.max(1, Math.round(h * scale));
      var canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      var ctx = canvas.getContext('2d');
      if (!ctx) return dataUrl;
      ctx.fillStyle = '#0b1a26';
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, cw, ch);
      var out = canvas.toDataURL('image/jpeg', quality);
      return out.length < dataUrl.length ? out : dataUrl;
    }).catch(function () { return dataUrl; });
  }

  BD.image = {
    fromFile: function (file) {
      if (!file) return Promise.reject(new Error('no-file'));
      if (!/^image\//i.test(file.type || '')) return Promise.reject(new Error('not-image'));
      return new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onload = function () {
          var raw = reader.result;
          downscale(raw, 1400, 0.84).then(function (mid) {
            if (mid.length <= 420000) return mid;
            return downscale(mid, 1100, 0.72).then(function (small) {
              if (small.length <= 900000) return small;
              return downscale(small, 900, 0.62);
            });
          }).then(resolve).catch(function () { resolve(raw); });
        };
        reader.onerror = function () { reject(reader.error || new Error('read-failed')); };
        reader.readAsDataURL(file);
      });
    },
    fromUrl: function (url) {
      if (!BD.http || !BD.http.getDataUrl) return Promise.reject(new Error('offline'));
      return BD.http.getDataUrl(url);
    },
    downscale: downscale,
    fromBlob: blobToDataUrl,
    toDataUrl: blobToDataUrl
  };

  /* 联网能力由 05-net.js 或 05-net-offline.js 提供 */
  BD.http = BD.http || null;

  /* ---------- 提示 ---------- */
  var toastTimer = null;
  BD.toast = function (message) {
    var node = BD.root && BD.root.querySelector('[data-role="toast"]');
    if (!node) return;
    node.textContent = message;
    node.className = 'bd-toast is-visible';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      node.className = 'bd-toast';
    }, 2800);
  };
})(window.Beidou = window.Beidou || {});


/* ===== 05-net.js ===== */
/* 北斗杂货铺 · 联网增强：百度百科检索、图片取回、外链与下载
 * 这个文件只进入「网页版」与「GitHub Pages 版」；离线小工具版会换成 05-net-offline.js。
 */
(function (BD) {
  'use strict';

  var U = BD.util;

  function timeoutMs() {
    var n = parseInt(BD.config.wikiTimeout, 10);
    return n > 0 ? n : 8000;
  }

  /* 带超时的 fetch：网络被阻断时不能让界面一直转圈 */
  function fetchWithTimeout(url, options, ms) {
    var wait = ms || timeoutMs();
    var opts = options || {};
    if (window.AbortController) {
      var controller = new window.AbortController();
      var timer = setTimeout(function () {
        controller.abort();
      }, wait);
      opts.signal = controller.signal;
      return fetch(url, opts).then(function (res) {
        clearTimeout(timer);
        return res;
      }, function (err) {
        clearTimeout(timer);
        throw err;
      });
    }
    return Promise.race([
      fetch(url, opts),
      new Promise(function (resolve, reject) {
        setTimeout(function () { reject(new Error('timeout')); }, wait);
      })
    ]);
  }

  /* 从网络取图并压缩成 data URL */
  BD.http = {
    fetch: fetchWithTimeout,
    get: fetchWithTimeout,
    getDataUrl: function (url) {
      var safe = U.safeUrl(url);
      if (!safe) return Promise.reject(new Error('bad-url'));
      return fetchWithTimeout(safe, { mode: 'cors', credentials: 'omit' }, 12000).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.blob();
      }).then(function (blob) {
        return BD.image.fromBlob(blob);
      }).then(function (dataUrl) {
        return BD.image.downscale(dataUrl, 1400, 0.84);
      });
    }
  };

  /* 百度百科：国内可直连；接口用 JSONP，绕开浏览器 CORS。 */
  var jsonpSeed = 0;
  var textNode = null;

  function textOf(value) {
    if (value === null || value === undefined) return '';
    if (!textNode) textNode = document.createElement('div');
    textNode.innerHTML = String(value);
    return (textNode.textContent || textNode.innerText || '').replace(/\s+/g, ' ').trim();
  }

  function httpsUrl(value) {
    var url = String(value || '').trim();
    if (!url) return '';
    if (url.indexOf('//') === 0) return 'https:' + url;
    if (/^http:\/\//i.test(url)) return 'https://' + url.slice(7);
    return url;
  }

  function jsonp(url, timeout) {
    return new Promise(function (resolve, reject) {
      jsonpSeed += 1;
      var name = '__beidou_baidu_' + jsonpSeed + '_' + Date.now();
      var script = document.createElement('script');
      var timer = setTimeout(function () {
        cleanup();
        reject(new Error('baidu-timeout'));
      }, timeout || 8000);

      function cleanup() {
        clearTimeout(timer);
        try {
          delete window[name];
        } catch (err) {
          window[name] = undefined;
        }
        if (script.parentNode) script.parentNode.removeChild(script);
      }

      window[name] = function (data) {
        cleanup();
        resolve(data);
      };
      script.onerror = function () {
        cleanup();
        reject(new Error('baidu-script-error'));
      };
      script.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'callback=' + name;
      (document.head || document.body).appendChild(script);
    });
  }

  BD.baidu = {
    search: function (query) {
      var q = String(query || '').trim();
      if (!q) return Promise.reject(new Error('empty'));
      if (!BD.config.search) return Promise.reject(new Error('offline'));
      var api = 'https://baike.baidu.com/api/openapi/BaikeLemmaCardApi' +
        '?scope=103&format=json&appid=379020&bk_length=600&bk_key=' + encodeURIComponent(q);
      return jsonp(api, BD.config.wikiTimeout || 8000).then(function (data) {
        if (!data || (data.errno && data.errno !== 0) || !data.title) return [];
        var fields = {};
        (data.card || []).forEach(function (card) {
          if (!card || !card.name) return;
          var values = card.value;
          if (Object.prototype.toString.call(values) !== '[object Array]') {
            values = values ? [values] : [];
          }
          var text = values.map(function (value) { return textOf(value); }).filter(Boolean).join('；');
          if (text) fields[card.name] = text;
        });
        var group = [fields['界'], fields['门']].filter(Boolean).join(' · ');
        if (!group) group = [fields['门'], fields['纲']].filter(Boolean).join(' · ');
        return [{
          title: textOf(data.title),
          extract: textOf(data.abstract) || textOf(data.desc),
          thumb: httpsUrl(data.image || ''),
          url: httpsUrl(data.url || ''),
          latin: fields['拉丁学名'] || fields['学名'] || '',
          group: group,
          family: fields['科'] || '',
          habitat: fields['分布区域'] || fields['栖息环境'] || fields['分布'] || '',
          source: '百度百科'
        }];
      });
    }
  };

  BD.openExternal = function (url) {
    var safe = U.safeUrl(url);
    if (!safe) { BD.toast('没有可打开的链接'); return; }
    if (BD.config.openExternal && typeof window.open === 'function') {
      window.open(safe, '_blank', 'noopener');
    } else {
      BD.toast('离线版不跳转外链，可手动记下：' + safe);
    }
  };

  BD.downloadJson = function (json, filename) {
    if (!BD.config.download) return false;
    if (typeof Blob === 'undefined' || !window.URL || !window.URL.createObjectURL) return false;
    var blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    var url = window.URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename || ('beidou-shop-' + U.today().replace(/-/g, '') + '.json');
    (BD.root || document.body).appendChild(a);
    a.click();
    if (a.parentNode) a.parentNode.removeChild(a);
    setTimeout(function () { window.URL.revokeObjectURL(url); }, 4000);
    return true;
  };

  /* 打开书房附件：线上文件直接跳转，本地文件转成 Blob 下载 */
  BD.openAttachment = function (att) {
    if (!att) return;
    var src = att.url || (att.refId && BD.photos.data[att.refId]) || '';
    if (!src) { BD.toast('文件已不在本机，刷新后再试'); return; }
    if (/^https?:\/\//i.test(src)) {
      BD.openExternal(src);
      return;
    }
    try {
      var match = /^data:([^;,]+)?;base64,([\s\S]+)$/.exec(src);
      if (!match) { BD.toast('文件格式不支持'); return; }
      var binary = window.atob(match[2]);
      var bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      var blob = new Blob([bytes], { type: match[1] || 'application/octet-stream' });
      var url = window.URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = att.name || 'file';
      a.rel = 'noopener';
      (BD.root || document.body).appendChild(a);
      a.click();
      if (a.parentNode) a.parentNode.removeChild(a);
      setTimeout(function () { window.URL.revokeObjectURL(url); }, 6000);
    } catch (err) {
      BD.toast('文件打开失败');
    }
  };

  /* 保存 / 分享 canvas 生成的图片 */
  BD.shareImage = function (dataUrl, filename, mode) {
    if (!dataUrl) return;
    var name = filename || 'beidou-share.png';
    var blob = null;
    try {
      var match = /^data:([^;,]+)?;base64,([\s\S]+)$/.exec(dataUrl);
      if (match) {
        var binary = window.atob(match[2]);
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        blob = new Blob([bytes], { type: match[1] || 'image/png' });
      }
    } catch (err) {
      blob = null;
    }
    function download() {
      var a = document.createElement('a');
      a.href = dataUrl;
      a.download = name;
      a.rel = 'noopener';
      (BD.root || document.body).appendChild(a);
      a.click();
      if (a.parentNode) a.parentNode.removeChild(a);
    }
    if (mode === 'share' && blob && navigator.share && typeof File !== 'undefined') {
      try {
        var file = new File([blob], name, { type: 'image/png' });
        var payload = { files: [file], title: '北斗杂货铺', text: '标本与塔罗 · 分享卡' };
        if (!navigator.canShare || navigator.canShare(payload)) {
          navigator.share(payload).catch(function () {});
          return;
        }
      } catch (err) {}
    }
    download();
  };
})(window.Beidou = window.Beidou || {});


/* ===== 06-cloud.js ===== */
/* 北斗杂货铺 · 线上同步（GitHub 共享图鉴）
 * 站长在自己的设备上配置仓库 + fine-grained token，发布一次提交；
 * 访客打开网页版时自动读取 data/site.json，只读浏览。
 */
(function (BD) {
  'use strict';

  var U = BD.util;
  var CONFIG_KEY = 'beidou.sync.v1';
  var DISMISS_KEY = 'beidou.sync.dismissed';
  var SITE_APP = 'beidou-shop-site';

  function readConfig() {
    try {
      var raw = window.localStorage.getItem(CONFIG_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (err) {
      return null;
    }
  }

  function writeConfig(cfg) {
    try {
      window.localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
      return true;
    } catch (err) {
      return false;
    }
  }

  function trimSlashes(value) {
    return String(value || '').replace(/^\/+|\/+$/g, '');
  }

  function ensureSlash(value) {
    var s = String(value || '');
    if (!s) return '';
    return /\/$/.test(s) ? s : s + '/';
  }

  function parseRepo(repo) {
    var m = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(String(repo || '').trim());
    return m ? { owner: m[1], name: m[2] } : null;
  }

  function deriveSiteBase(repo) {
    var parsed = parseRepo(repo);
    if (!parsed) return '';
    var owner = parsed.owner.toLowerCase();
    if (parsed.name.toLowerCase() === owner + '.github.io') {
      return 'https://' + owner + '.github.io/';
    }
    return 'https://' + owner + '.github.io/' + parsed.name + '/';
  }

  function base64Utf8(text) {
    if (window.TextEncoder) {
      var bytes = new window.TextEncoder().encode(text);
      var binary = '';
      var step = 0x8000;
      for (var i = 0; i < bytes.length; i += step) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
      }
      return window.btoa(binary);
    }
    return window.btoa(window.unescape(window.encodeURIComponent(text)));
  }

  function parseImageData(dataUrl) {
    var m = /^data:image\/([a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(String(dataUrl || ''));
    if (!m) return null;
    var type = m[1].toLowerCase();
    var ext = type === 'jpeg' ? 'jpg' : type === 'svg+xml' ? 'svg' : type;
    if (['jpg', 'png', 'webp', 'gif', 'svg'].indexOf(ext) < 0) ext = 'jpg';
    return { base64: m[2].replace(/\s+/g, ''), ext: ext };
  }

  function parseAnyData(dataUrl) {
    var m = /^data:([^;,]+)?;base64,([\s\S]+)$/.exec(String(dataUrl || ''));
    if (!m) return null;
    return { mime: m[1] || 'application/octet-stream', base64: m[2].replace(/\s+/g, '') };
  }

  function attachmentExt(att, mime) {
    if (att && att.kind === 'image') {
      if (mime === 'image/png') return 'png';
      if (mime === 'image/webp') return 'webp';
      if (mime === 'image/gif') return 'gif';
      return 'jpg';
    }
    var name = String((att && att.name) || '');
    var match = /\.([a-zA-Z0-9]{1,8})$/.exec(name);
    if (match) return match[1].toLowerCase();
    var map = {
      'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
      'application/pdf': 'pdf', 'text/plain': 'txt', 'text/markdown': 'md',
      'application/zip': 'zip', 'application/msword': 'doc',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
      'application/vnd.ms-powerpoint': 'ppt',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
      'application/vnd.ms-excel': 'xls',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx'
    };
    return map[String(mime || '').toLowerCase()] || 'bin';
  }

  var cloud = {
    enabled: true,
    config: readConfig(),
    remoteAvailable: null,
    lastError: ''
  };

  cloud.getConfig = function () {
    return this.config ? Object.assign({}, this.config) : null;
  };

  cloud.saveConfig = function (cfg) {
    var next = {
      repo: String(cfg.repo || '').trim(),
      branch: String(cfg.branch || 'main').trim() || 'main',
      token: String(cfg.token || '').trim(),
      siteBase: String(cfg.siteBase || '').trim(),
      dataPath: trimSlashes(cfg.dataPath || 'data/site.json') || 'data/site.json',
      photosDir: trimSlashes(cfg.photosDir || 'data/photos') || 'data/photos',
      filesDir: trimSlashes(cfg.filesDir || 'data/files') || 'data/files'
    };
    this.config = next;
    if (!writeConfig(next)) {
      if (BD.toast) BD.toast('同步配置保存失败，浏览器存储可能已满');
    }
    return next;
  };

  cloud.clearConfig = function () {
    this.config = null;
    this.remoteAvailable = null;
    try {
      window.localStorage.removeItem(CONFIG_KEY);
      window.localStorage.removeItem(DISMISS_KEY);
    } catch (err) {}
  };

  cloud.isPublisher = function () {
    return !!(this.config && this.config.token);
  };

  cloud.test = function () {
    var config;
    try {
      config = this.normalized();
    } catch (err) {
      return Promise.reject(err);
    }
    if (!config.token) return Promise.reject(new Error('还没有 token'));
    return gh(config, 'GET', '').then(function (repo) {
      if (repo && repo.permissions && repo.permissions.push === false) {
        var permError = new Error('token 可以读取仓库，但没有写入权限：请给 Contents: Read and write');
        permError.status = 403;
        throw permError;
      }
      return gh(config, 'GET', '/git/ref/heads/' + config.branch.split('/').map(encodeURIComponent).join('/')).then(function (ref) {
        return {
          repo: repo.full_name || config.repo,
          branch: config.branch,
          commit: ref && ref.object ? ref.object.sha : '',
          private: !!repo.private
        };
      }).catch(function (err) {
        if (err.status === 404) {
          var branchError = new Error('仓库可以访问，但分支「' + config.branch + '」不存在；请在仓库首页确认默认分支名');
          branchError.status = 404;
          throw branchError;
        }
        throw err;
      });
    }).catch(function (err) {
      if (err.status === 404) {
        var repoError = new Error('token 看不到仓库 ' + config.repo + '：检查仓库名是否正确、token 是否勾选了这个仓库、token 的 Contents 权限');
        repoError.status = 404;
        throw repoError;
      }
      throw err;
    });
  };

  cloud.normalized = function () {
    var cfg = this.config || {};
    var repo = String(cfg.repo || '').trim();
    if (!parseRepo(repo)) throw new Error('请填写正确的仓库，例如 winni/beidou-shop');
    var branch = String(cfg.branch || 'main').trim() || 'main';
    var siteBase = ensureSlash(cfg.siteBase || deriveSiteBase(repo));
    var photoBase = ensureSlash(cfg.photoBase || ('https://raw.githubusercontent.com/' + repo + '/' + branch + '/'));
    return {
      repo: repo,
      branch: branch,
      token: String(cfg.token || '').trim(),
      siteBase: siteBase,
      photoBase: photoBase,
      dataPath: trimSlashes(cfg.dataPath || 'data/site.json') || 'data/site.json',
      photosDir: trimSlashes(cfg.photosDir || 'data/photos') || 'data/photos',
      filesDir: trimSlashes(cfg.filesDir || 'data/files') || 'data/files'
    };
  };

  function gh(config, method, path, body) {
    var headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
    if (config.token) headers.Authorization = 'Bearer ' + config.token;
    var options = { method: method, headers: headers };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    return BD.http.get('https://api.github.com/repos/' + config.repo + path, options, 20000).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch (err) {
          data = { message: text };
        }
        if (!res.ok) {
          var message = data && data.message ? data.message : '请求失败';
          if (res.status === 401) message = 'token 无效或已过期';
          if (res.status === 403) message = '没有权限（token 需要 Contents: Read and write）';
          if (res.status === 404) message = '仓库或分支不存在，或 token 没有访问权限';
          var error = new Error('GitHub ' + res.status + ' · ' + message);
          error.status = res.status;
          throw error;
        }
        return data;
      });
    });
  }

  /**
   * 发布当前内容到 GitHub。
   * 所有照片一次性写成 blob，文字与索引合成一个提交。
   */
  cloud.publish = function (onProgress) {
    var self = this;
    var config;
    try {
      config = this.normalized();
    } catch (err) {
      return Promise.reject(err);
    }
    if (!config.token) return Promise.reject(new Error('发布需要 GitHub token'));
    var report = function (text) {
      if (onProgress) onProgress(text);
    };

    var state = BD.getState();
    var knownPhotos = (state.meta && state.meta.publishedPhotos) || {};
    var knownFiles = (state.meta && state.meta.publishedFiles) || {};
    var newPhotos = {};
    var newFiles = {};
    var photoIds = [];
    var attachmentList = [];
    ['specimens', 'books', 'goods'].forEach(function (key) {
      (state[key] || []).forEach(function (item) {
        if (item && item.photoId && BD.photos.data[item.photoId] && photoIds.indexOf(item.photoId) < 0) {
          photoIds.push(item.photoId);
        }
      });
    });
    (state.books || []).forEach(function (book) {
      (book.attachments || []).forEach(function (att) {
        if (att && att.id && att.refId && BD.photos.data[att.refId] && !att.url && attachmentList.indexOf(att) < 0) {
          attachmentList.push(att);
        }
      });
    });
    Object.keys(state.tarot || {}).forEach(function (id) {
      var entry = state.tarot[id];
      if (entry && entry.photoId && BD.photos.data[entry.photoId] && photoIds.indexOf(entry.photoId) < 0) {
        photoIds.push(entry.photoId);
      }
    });

    var parentSha = '';
    var baseTree = '';
    var photoUrls = {};
    var attachmentUrls = {};
    var treeEntries = [];

    report('读取仓库 ' + config.repo + '…');
    return gh(config, 'GET', '/git/ref/heads/' + config.branch.split('/').map(encodeURIComponent).join('/'))
      .then(function (ref) {
        parentSha = ref && ref.object && ref.object.sha;
        if (!parentSha) throw new Error('读不到分支最新提交');
        return gh(config, 'GET', '/git/commits/' + parentSha);
      })
      .then(function (commit) {
        baseTree = commit && commit.tree && commit.tree.sha;
        if (!baseTree) throw new Error('读不到仓库目录树');
        var chain = Promise.resolve();
        photoIds.forEach(function (id, index) {
          chain = chain.then(function () {
            if (knownPhotos[id]) {
              photoUrls[id] = config.photoBase + knownPhotos[id];
              return null;
            }
            var parsed = parseImageData(BD.photos.data[id]);
            if (!parsed) return null;
            report('上传照片 ' + (index + 1) + ' / ' + photoIds.length + '…');
            return gh(config, 'POST', '/git/blobs', { content: parsed.base64, encoding: 'base64' }).then(function (blob) {
              var path = config.photosDir + '/' + id + '.' + parsed.ext;
              treeEntries.push({ path: path, mode: '100644', type: 'blob', sha: blob.sha });
              photoUrls[id] = config.photoBase + path;
              newPhotos[id] = path;
            });
          });
        });
        attachmentList.forEach(function (att, index) {
          chain = chain.then(function () {
            if (knownFiles[att.id]) {
              attachmentUrls[att.id] = config.photoBase + knownFiles[att.id];
              return null;
            }
            var parsed = parseAnyData(BD.photos.data[att.refId]);
            if (!parsed) return null;
            report('上传附件 ' + (index + 1) + ' / ' + attachmentList.length + '…');
            return gh(config, 'POST', '/git/blobs', { content: parsed.base64, encoding: 'base64' }).then(function (blob) {
              var ext = attachmentExt(att, parsed.mime);
              var path = config.filesDir + '/' + att.id + '.' + ext;
              treeEntries.push({ path: path, mode: '100644', type: 'blob', sha: blob.sha });
              attachmentUrls[att.id] = config.photoBase + path;
              newFiles[att.id] = path;
            });
          });
        });
        return chain;
      })
      .then(function () {
        report('生成图鉴数据…');
        var publishedAt = new Date().toISOString();
        var published = JSON.parse(JSON.stringify(state));
        published.ui = { lastPage: 'home', coverSeen: false };
        published.meta = Object.assign({}, published.meta || {}, {
          publishedAt: publishedAt,
          source: 'github'
        });
        delete published.meta.publishedPhotos;
        delete published.meta.publishedFiles;
        delete published.meta.changedAt;
        ['specimens', 'books', 'goods'].forEach(function (key) {
          published[key] = (published[key] || []).map(function (item) {
            var copy = Object.assign({}, item);
            if (copy.photoId && photoUrls[copy.photoId]) copy.photoUrl = photoUrls[copy.photoId];
            delete copy.photoId;
            return copy;
          });
        });
        published.books = (published.books || []).map(function (book) {
          var copy = Object.assign({}, book);
          copy.attachments = (book.attachments || []).map(function (att) {
            var next = Object.assign({}, att);
            if (attachmentUrls[next.id]) next.url = attachmentUrls[next.id];
            delete next.refId;
            return next;
          });
          return copy;
        });
        published.tarot = {};
        Object.keys(state.tarot || {}).forEach(function (id) {
          var entry = Object.assign({}, state.tarot[id]);
          if (entry.photoId && photoUrls[entry.photoId]) entry.photoUrl = photoUrls[entry.photoId];
          delete entry.photoId;
          published.tarot[id] = entry;
        });
        var payload = {
          app: SITE_APP,
          version: 1,
          publishedAt: publishedAt,
          repo: config.repo,
          guestbook: { label: 'guestbook' },
          state: published
        };
        var json = JSON.stringify(payload);
        return gh(config, 'POST', '/git/blobs', {
          content: base64Utf8(json),
          encoding: 'base64'
        }).then(function (blob) {
          treeEntries.push({ path: config.dataPath, mode: '100644', type: 'blob', sha: blob.sha });
          report('写入提交…');
          return gh(config, 'POST', '/git/trees', { base_tree: baseTree, tree: treeEntries });
        }).then(function (tree) {
          return gh(config, 'POST', '/git/commits', {
            message: 'beidou-shop: publish ' + publishedAt,
            tree: tree.sha,
            parents: [parentSha]
          });
        }).then(function (commit) {
          return gh(config, 'PATCH', '/git/refs/heads/' + config.branch.split('/').map(encodeURIComponent).join('/'), {
            sha: commit.sha,
            force: false
          }).then(function () {
            var localMeta = Object.assign({}, BD.getState().meta || {});
            localMeta.publishedAt = publishedAt;
            localMeta.source = 'github';
            localMeta.changedAt = '';
            localMeta.publishedPhotos = Object.assign({}, knownPhotos, newPhotos);
            localMeta.publishedFiles = Object.assign({}, knownFiles, newFiles);
            BD.getState().meta = localMeta;
            BD.localChanged = false;
            BD.saveState();
            self.remoteAvailable = null;
            self.lastError = '';
            return {
              publishedAt: publishedAt,
              commit: commit.sha,
              photos: photoIds.length,
              uploaded: Object.keys(newPhotos).length,
              files: attachmentList.length,
              uploadedFiles: Object.keys(newFiles).length,
              siteBase: config.siteBase,
              dataPath: config.dataPath
            };
          });
        });
      })
      .catch(function (err) {
        self.lastError = err && err.message ? err.message : String(err);
        throw err;
      });
  };

  cloud.fetchRemote = function () {
    var cfg = this.config || {};
    var dataPath = trimSlashes(cfg.dataPath || 'data/site.json') || 'data/site.json';
    var candidates = [];
    candidates.push('./' + dataPath);
    if (cfg.siteBase) candidates.push(ensureSlash(cfg.siteBase) + dataPath);
    if (parseRepo(cfg.repo)) {
      candidates.push('https://raw.githubusercontent.com/' + cfg.repo + '/' + (cfg.branch || 'main') + '/' + dataPath);
    }
    var seen = {};
    var urls = [];
    candidates.forEach(function (url) {
      if (!url || seen[url]) return;
      seen[url] = true;
      urls.push(url);
    });

    function attempt(index) {
      if (index >= urls.length) return Promise.resolve(null);
      var url = urls[index];
      var bust = url + (url.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now();
      return BD.http.get(bust, { cache: 'no-store', credentials: 'omit' }, 12000).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      }).then(function (data) {
        if (!data || data.app !== SITE_APP || !data.state) throw new Error('格式不匹配');
        return data;
      }).catch(function () {
        return attempt(index + 1);
      });
    }
    return attempt(0);
  };

  cloud.applyRemote = function (payload) {
    if (!payload || !payload.state) return false;
    var current = BD.getState();
    var next = payload.state;
    next.meta = Object.assign({}, next.meta || {}, {
      publishedAt: payload.publishedAt || '',
      source: 'github',
      remote: true
    });
    if (current && current.meta && current.meta.publishedPhotos) {
      next.meta.publishedPhotos = current.meta.publishedPhotos;
    }
    if (current && current.meta && current.meta.publishedFiles) {
      next.meta.publishedFiles = current.meta.publishedFiles;
    }
    next.ui = Object.assign({}, next.ui || {}, {
      lastPage: 'home',
      coverSeen: current && current.ui ? !!current.ui.coverSeen : false
    });
    if (payload.repo) BD.guestbookRepo = payload.repo;
    if (BD.guestbook) {
      BD.guestbook.repo = BD.guestbookRepo;
      BD.guestbook.loadedAt = 0;
    }
    BD.replaceState(next);
    this.remoteAvailable = null;
    try {
      window.localStorage.removeItem(DISMISS_KEY);
    } catch (err) {}
    BD.refresh();
    BD.setPage('home');
    BD.localChanged = false;
    if (BD.updatePublishButton) BD.updatePublishButton();
    return true;
  };

  cloud.dismiss = function () {
    var payload = this.remoteAvailable;
    if (payload && payload.publishedAt) {
      try {
        window.localStorage.setItem(DISMISS_KEY, payload.publishedAt);
      } catch (err) {}
    }
    this.remoteAvailable = null;
    BD.refresh();
  };

  cloud.autoLoad = function () {
    var self = this;
    if (!this.enabled) return Promise.resolve();
    if (BD.storage && BD.storage.mode === 'xhs') return Promise.resolve();
    return this.fetchRemote().then(function (payload) {
      if (!payload) return;
      var local = BD.getState();
      var localAt = local && local.meta ? local.meta.publishedAt || '' : '';
      var remoteAt = payload.publishedAt || '';
      var readOnly = !!(BD.readOnly && BD.readOnly());
      var fromRemote = !!localAt;
      if (!BD.storage.hadState || (readOnly && fromRemote)) {
        self.applyRemote(payload);
        return;
      }
      if (!localAt || (remoteAt && remoteAt > localAt)) {
        var dismissed = '';
        try {
          dismissed = window.localStorage.getItem(DISMISS_KEY) || '';
        } catch (err) {}
        if (dismissed && dismissed === remoteAt) return;
        self.remoteAvailable = payload;
        BD.refresh();
      }
    }).catch(function () {});
  };

  BD.cloud = cloud;
})(window.Beidou = window.Beidou || {});


/* ===== 10-shell.js ===== */
/* 北斗杂货铺 · shell：页面骨架、导航、弹窗、帷幕 */
(function (BD) {
  'use strict';

  var U = BD.util;

  function icon(path, extra) {
    return '<svg class="bd-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + path + '</svg>';
  }

  BD.ICON = {
    search: icon('<circle cx="11" cy="11" r="6.4"/><path d="M16 16l4.2 4.2"/>'),
    gear: icon('<circle cx="12" cy="12" r="3.1"/><path d="M12 3.2v2.1M12 18.7v2.1M4.8 7.8l1.8 1M17.4 15.2l1.8 1M4.8 16.2l1.8-1M17.4 8.8l1.8-1M3.2 12h2.1M18.7 12h2.1"/>'),
    plus: icon('<path d="M12 5v14M5 12h14"/>'),
    close: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
    arrow: icon('<path d="M5 12h13M13 6l6 6-6 6"/>'),
    back: icon('<path d="M19 12H6M11 18l-6-6 6-6"/>'),
    book: icon('<path d="M4 5.5c2.6-1 5.8-1 8 .5v13c-2.2-1.5-5.4-1.5-8-.5z"/><path d="M12 6c2.2-1.5 5.4-1.5 8-.5v13c-2.6-1-5.8-1-8 .5z"/>'),
    specimen: icon('<path d="M12 21c5 0 8-3.2 8-7.5C20 8.4 16 4 12 3 8 4 4 8.4 4 13.5 4 17.8 7 21 12 21z"/><path d="M12 8.2c-1.7 1-2.8 2.6-2.8 4.6 0 2.4 1.4 4.1 2.8 5.2 1.4-1.1 2.8-2.8 2.8-5.2 0-2-1.1-3.6-2.8-4.6z"/>'),
    shelf: icon('<path d="M4 4h16M4 4v16M20 4v16M4 12h16M7 8h3M14 8h3M7 16h3M14 16h3"/>'),
    home: icon('<path d="M4 11l8-7 8 7"/><path d="M6.5 9.8V20h11V9.8"/>'),
    edit: icon('<path d="M4 20h4l10-10-4-4L4 16z"/><path d="M13.5 5.5l4 4"/>'),
    trash: icon('<path d="M4.5 7h15M9 7V4.6h6V7M6.6 7l.9 12.4h9l.9-12.4M10 11v5M14 11v5"/>'),
    camera: icon('<path d="M4 8.5h3l1.6-2.3h6.8L17 8.5h3v11H4z"/><circle cx="12" cy="13.6" r="3.2"/>'),
    upload: icon('<path d="M12 17V5M7 10l5-5 5 5"/><path d="M4 19h16"/>'),
    share: icon('<path d="M12 16V4M8 8l4-4 4 4"/><path d="M5 13v6h14v-6"/>'),
    link: icon('<path d="M10 14a4 4 0 0 0 5.6 0l2.6-2.6a4 4 0 1 0-5.7-5.7L11 7.2"/><path d="M14 10a4 4 0 0 0-5.6 0l-2.6 2.6a4 4 0 1 0 5.7 5.7l1.5-1.5"/>'),
    star: icon('<path d="M12 3.4l2.3 5.4 5.9.5-4.5 3.9 1.4 5.8-5.1-3.1-5.1 3.1 1.4-5.8L4.2 9.3l5.9-.5z"/>'),
    sun: icon('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.4v2.2M12 19.4v2.2M2.4 12h2.2M19.4 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M5.2 18.8l1.6-1.6M17.2 6.8l1.6-1.6"/>'),
    moon: icon('<path d="M20 14.4A8 8 0 0 1 9.6 4 7.2 7.2 0 1 0 20 14.4z"/>'),
    wave: icon('<path d="M3 9c2 0 3-2 5.5-2S11 9 13 9s2.5-2 5-2M3 14c2 0 3-2 5.5-2S11 14 13 14s2.5-2 5-2M3 19c2 0 3-2 5.5-2S11 19 13 19s2.5-2 5-2"/>'),
    note: icon('<path d="M5 4h14v12l-4 4H5z"/><path d="M15 20v-4h4M8.5 9h7M8.5 12.6h5"/>'),
    feather: icon('<path d="M20 4c-6.5 0-11 4.5-11 10v4l-4 2"/><path d="M20 4c0 5.5-4.5 10-10 10"/><path d="M9 14l-5-1"/>'),
    check: icon('<path d="M5 12.5l4.5 4.5L19 7"/>'),
    download: icon('<path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 19h16"/>'),
    image: icon('<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4.5 17l4.8-4.4 3.4 3 2.6-2.4 4.2 3.8"/>'),
    compass: icon('<circle cx="12" cy="12" r="8.5"/><path d="M15.2 8.8l-2 4.4-4.4 2 2-4.4z"/>'),
    tarot: icon('<rect x="6" y="3.5" width="12" height="17" rx="2"/><path d="M12 7.2l1.2 2.8 3 .3-2.2 1.9.7 3-2.7-1.7-2.7 1.7.7-3-2.2-1.9 3-.3z"/>'),
    coin: icon('<circle cx="12" cy="12" r="8"/><path d="M9 9.5h6M9 12h6M12 9.5v6"/>')
  };

  var SHELL = [
    '<div class="bd-app" data-role="app" data-page="home">',
    '  <div class="bd-sky" aria-hidden="true">',
    '    <div class="bd-sky__stars"></div>',
    '    <div class="bd-sky__moon"></div>',
    '    <div class="bd-sky__glow"></div>',
    '  </div>',
    '  <header class="bd-top">',
    '    <button class="bd-brand" data-act="page" data-page="home" title="回到主页">',
    '      <span class="bd-brand__mark" data-role="brand-mark"></span>',
    '      <span class="bd-brand__text"><b>北斗杂货铺</b><i>BEIDOU CURIO &amp; ATLAS</i></span>',
    '    </button>',
    '    <nav class="bd-nav" aria-label="板块">',
    '      <button class="bd-nav__item" data-act="page" data-page="home"><span class="bd-nav__icon">' + BD.ICON.home + '</span>主页</button>',
    '      <button class="bd-nav__item" data-act="page" data-page="specimens"><span class="bd-nav__icon">' + BD.ICON.specimen + '</span>标本馆</button>',
    '      <button class="bd-nav__item" data-act="page" data-page="study"><span class="bd-nav__icon">' + BD.ICON.book + '</span>书房</button>',
    '      <button class="bd-nav__item" data-act="page" data-page="shelf"><span class="bd-nav__icon">' + BD.ICON.shelf + '</span>货架</button>',
    '      <button class="bd-nav__item" data-act="page" data-page="design"><span class="bd-nav__icon">' + BD.ICON.tarot + '</span>设计室</button>',
    '    </nav>',
    '    <div class="bd-top__tools">',
    '      <button class="bd-iconbtn bd-publishbtn" data-act="quick-publish" data-role="publish-btn" title="发布到线上" aria-label="发布到线上" hidden>' + BD.ICON.upload + '<span class="bd-publishbtn__dot" data-role="publish-dot" hidden></span></button>',
    '      <button class="bd-iconbtn bd-theme-btn" data-act="toggle-theme" data-role="theme-btn" title="切换到日间" aria-label="切换到日间">' + BD.ICON.sun + '</button>',
    '      <button class="bd-iconbtn" data-act="open-share" title="做一张分享图" aria-label="做一张分享图">' + BD.ICON.share + '</button>',
    '      <button class="bd-iconbtn" data-act="focus-search" title="搜索" aria-label="搜索">' + BD.ICON.search + '</button>',
    '      <button class="bd-iconbtn" data-act="open-settings" title="备份与设置" aria-label="备份与设置">' + BD.ICON.gear + '</button>',
    '    </div>',
    '  </header>',
    '  <div class="bd-scroll" data-role="scroll">',
    '    <section class="bd-page" data-view="home" aria-label="主页"></section>',
    '    <section class="bd-page" data-view="specimens" aria-label="标本馆"></section>',
    '    <section class="bd-page" data-view="study" aria-label="书房"></section>',
    '    <section class="bd-page" data-view="shelf" aria-label="货架"></section>',
    '    <section class="bd-page" data-view="design" aria-label="设计室"></section>',
    '    <footer class="bd-foot">',
    '      <span class="bd-foot__line"></span>',
    '      <span>北斗杂货铺 · 记录潮汐、星图与手作</span>',
    '      <span class="bd-foot__line"></span>',
    '    </footer>',
    '  </div>',
    '  <div class="bd-modal-root" data-role="modal-root"></div>',
    '  <div class="bd-toast" data-role="toast" role="status" aria-live="polite"></div>',
    '</div>'
  ].join('\n');

  var PLANT = '<svg class="bd-window__plant-svg" viewBox="0 0 140 190" aria-hidden="true">' +
    '<path class="bd-window__stem" d="M70 158C68 120 58 92 44 64"/>' +
    '<path class="bd-window__leaf" d="M44 64C16 58 4 30 20 12 40 0 58 28 44 64Z"/>' +
    '<path class="bd-window__leaf" d="M50 96C24 96 10 76 18 56 38 48 54 68 50 96Z"/>' +
    '<path class="bd-window__leaf" d="M58 126C36 132 18 118 20 98 40 88 58 104 58 126Z"/>' +
    '<path class="bd-window__stem" d="M74 158C80 126 90 102 106 78"/>' +
    '<path class="bd-window__leaf" d="M106 78C132 70 142 44 126 26 104 16 90 44 106 78Z"/>' +
    '<path class="bd-window__leaf" d="M98 110C122 112 136 92 128 72 108 64 92 84 98 110Z"/>' +
    '<path class="bd-window__pot" d="M44 156h52l-7 30H51z"/>' +
    '<path class="bd-window__potrim" d="M38 150h64v8H38z"/>' +
    '</svg>';

  var CURTAIN = [
    '<div class="bd-curtain bd-window" data-role="curtain">',
    '  <div class="bd-window__wall" aria-hidden="true"></div>',
    '  <div class="bd-window__lamp" aria-hidden="true"></div>',
    '  <div class="bd-window__floor" aria-hidden="true"></div>',
    '  <div class="bd-window__rod" aria-hidden="true"></div>',
    '  <div class="bd-window__drape bd-window__drape--l" aria-hidden="true"></div>',
    '  <div class="bd-window__drape bd-window__drape--r" aria-hidden="true"></div>',
    '  <div class="bd-window__frame">',
    '    <div class="bd-window__glass">',
    '      <div class="bd-window__sky" aria-hidden="true"></div>',
    '      <div class="bd-window__orb" aria-hidden="true"></div>',
    '      <div class="bd-window__stars" aria-hidden="true">',
    '        <span class="bd-window__star" style="left:12%;top:18%"></span>',
    '        <span class="bd-window__star" style="left:26%;top:9%"></span>',
    '        <span class="bd-window__star" style="left:38%;top:23%"></span>',
    '        <span class="bd-window__star" style="left:72%;top:12%"></span>',
    '        <span class="bd-window__star" style="left:86%;top:26%"></span>',
    '        <span class="bd-window__star bd-window__star--big" style="left:82%;top:8%"></span>',
    '      </div>',
    '      <div class="bd-window__sea" aria-hidden="true"></div>',
    '      <div class="bd-window__sunpath" aria-hidden="true"></div>',
    '      <div class="bd-window__reflection" aria-hidden="true"></div>',
    '      <div class="bd-window__mullion bd-window__mullion--v" aria-hidden="true"></div>',
    '      <div class="bd-window__mullion bd-window__mullion--h" aria-hidden="true"></div>',
    '      <div class="bd-window__intro">',
    '        <div class="bd-curtain__constellation" data-role="constellation" aria-hidden="true"></div>',
    '        <p class="bd-curtain__kicker">EST. 2026 · A SMALL SHOP UNDER THE BIG DIPPER</p>',
    '        <h1 class="bd-curtain__title">北斗杂货铺</h1>',
    '        <p class="bd-curtain__lead">这里是北斗杂货铺，<br>和她收录的图鉴。</p>',
    '        <div class="bd-curtain__ornament" aria-hidden="true"><span></span><b>✦</b><span></span></div>',
    '        <p class="bd-curtain__sub">标本 · 科普 · 绘画 · 手作</p>',
    '        <button class="bd-btn bd-btn--gold" data-act="open-curtain">推开窗</button>',
    '        <button class="bd-curtain__skip" data-act="open-curtain">直接进屋</button>',
    '      </div>',
    '    </div>',
    '  </div>',
    '  <div class="bd-window__sill" aria-hidden="true">',
    '    <div class="bd-window__sill-objects" aria-hidden="true">',
    '      <span class="bd-window__books"></span>',
    '      <span class="bd-window__mug"></span>',
    '      <span class="bd-window__candle"></span>',
    '    </div>',
    '    <div class="bd-window__plant bd-window__plant--l">' + PLANT + '</div>',
    '    <div class="bd-window__plant bd-window__plant--r">' + PLANT + '</div>',
    '  </div>',
    '</div>'
  ].join('\n');

  var MARK_SVG = '<svg viewBox="0 0 64 64" aria-hidden="true">' +
    '<circle cx="32" cy="32" r="30" fill="#0b2431"/>' +
    '<circle cx="32" cy="32" r="30" fill="none" stroke="#d8b46a" stroke-opacity="0.55"/>' +
    '<g stroke="#d8b46a" stroke-width="1.2" fill="none" stroke-opacity="0.8">' +
    '<path d="M14 22 L24 16 L34 21 L43 14 L52 19"/></g>' +
    '<g fill="#f4e7c8">' +
    '<circle cx="14" cy="22" r="2.4"/><circle cx="24" cy="16" r="1.8"/><circle cx="34" cy="21" r="2.1"/>' +
    '<circle cx="43" cy="14" r="1.6"/><circle cx="52" cy="19" r="2.2"/></g>' +
    '<path d="M12 44 C 22 38 30 48 40 43 C 47 39.5 52 41 54 43" fill="none" stroke="#7fc7bd" stroke-width="1.4" stroke-opacity="0.8"/>' +
    '<path d="M12 49 C 22 43 30 53 40 48 C 47 44.5 52 46 54 48" fill="none" stroke="#7fc7bd" stroke-width="1.2" stroke-opacity="0.45"/>' +
    '</svg>';

  BD.markSvg = MARK_SVG;

  var CONSTELLATION = '<svg viewBox="0 0 320 96" aria-hidden="true">' +
    '<g stroke="#d8b46a" stroke-width="1" fill="none" opacity="0.75">' +
    '<path d="M18 62 L74 38 L128 54 L182 28 L238 46 L286 22"/></g>' +
    '<g fill="#f4e7c8">' +
    '<circle cx="18" cy="62" r="2.6"/><circle cx="74" cy="38" r="1.9"/><circle cx="128" cy="54" r="2.4"/>' +
    '<circle cx="182" cy="28" r="1.7"/><circle cx="238" cy="46" r="2.2"/><circle cx="286" cy="22" r="1.8"/>' +
    '</g>' +
    '<g fill="none" stroke="#9fd8cb" stroke-width="1" opacity="0.45">' +
    '<circle cx="182" cy="28" r="7"/></g>' +
    '</svg>';

  /* ---------- 动作注册 ---------- */
  BD.actions = {};

  BD.on = function (name, fn) {
    BD.actions[name] = fn;
  };

  /* ---------- 弹窗 ---------- */
  var modalState = { open: false, onClose: null };

  BD.modal = {
    open: function (opts) {
      var root = BD.modalRoot();
      if (!root) return null;
      var o = opts || {};
      var size = o.size === 'wide' ? ' bd-modal__panel--wide' : (o.size === 'small' ? ' bd-modal__panel--small' : '');
      root.innerHTML = [
        '<div class="bd-modal" data-role="modal">',
        '  <div class="bd-modal__backdrop" data-act="close-modal"></div>',
        '  <div class="bd-modal__panel' + size + '" role="dialog" aria-modal="true" aria-label="' + U.attr(o.title || '详情') + '">',
        '    <header class="bd-modal__head">',
        '      <div class="bd-modal__titles">',
        o.kicker ? '        <p class="bd-modal__kicker">' + U.esc(o.kicker) + '</p>' : '',
        '        <h2 class="bd-modal__title">' + U.esc(o.title || '') + '</h2>',
        '      </div>',
        '      <button class="bd-iconbtn bd-iconbtn--ghost" data-act="close-modal" aria-label="关闭">' + BD.ICON.close + '</button>',
        '    </header>',
        '    <div class="bd-modal__body" data-role="modal-body">' + (o.body || '') + '</div>',
        o.footer ? '    <footer class="bd-modal__foot">' + o.footer + '</footer>' : '',
        '  </div>',
        '</div>'
      ].join('\n');
      modalState.open = true;
      modalState.onClose = o.onClose || null;
      var panel = root.querySelector('.bd-modal__panel');
      if (panel) {
        var focusable = panel.querySelector('input, textarea, button:not([data-act="close-modal"])');
        if (focusable) {
          setTimeout(function () { try { focusable.focus(); } catch (e) {} }, 60);
        }
      }
      return root.querySelector('.bd-modal');
    },
    close: function () {
      if (!modalState.open) return;
      var root = BD.modalRoot();
      if (root) root.innerHTML = '';
      modalState.open = false;
      if (modalState.onClose) {
        var cb = modalState.onClose;
        modalState.onClose = null;
        try { cb(); } catch (err) {}
      }
    },
    isOpen: function () { return modalState.open; }
  };

  BD.modalRoot = function () {
    return BD.root ? BD.root.querySelector('[data-role="modal-root"]') : null;
  };

  /* ---------- 壳 ---------- */
  BD.shellHtml = SHELL;
  BD.curtainHtml = CURTAIN;

  var THEME_KEY = 'beidou.theme.v1';
  BD.getTheme = function () {
    try {
      return window.localStorage.getItem(THEME_KEY) === 'day' ? 'day' : 'night';
    } catch (err) {
      return 'night';
    }
  };
  BD.applyTheme = function (root, theme) {
    var next = theme === 'day' ? 'day' : 'night';
    if (root && root.classList) {
      root.classList.toggle('theme-day', next === 'day');
      root.classList.toggle('theme-night', next === 'night');
      root.setAttribute('data-theme', next);
    }
    var btn = root && root.querySelector('[data-role="theme-btn"]');
    if (btn) {
      btn.innerHTML = next === 'day' ? BD.ICON.moon : BD.ICON.sun;
      btn.title = next === 'day' ? '切换到夜间' : '切换到日间';
      btn.setAttribute('aria-label', btn.title);
    }
    return next;
  };
  BD.setTheme = function (theme) {
    var next = BD.applyTheme(BD.root, theme);
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch (err) {}
    return next;
  };

  BD.mountShell = function (root) {
    root.innerHTML = SHELL + CURTAIN;
    var mark = root.querySelector('[data-role="brand-mark"]');
    if (mark) mark.innerHTML = MARK_SVG;
    var constellation = root.querySelector('[data-role="constellation"]');
    if (constellation) constellation.innerHTML = CONSTELLATION;
    BD.applyTheme(root, BD.getTheme());
    BD.setPage('home', true);
  };

  BD.setPage = function (page, silent) {
    var names = ['home', 'specimens', 'study', 'shelf', 'design'];
    var next = names.indexOf(page) >= 0 ? page : 'home';
    var app = BD.root && BD.root.querySelector('[data-role="app"]');
    if (!app) return;
    app.setAttribute('data-page', next);
    U.qa(app, '.bd-nav__item').forEach(function (btn) {
      var active = btn.getAttribute('data-page') === next;
      btn.className = 'bd-nav__item' + (active ? ' is-active' : '');
      btn.setAttribute('aria-current', active ? 'page' : 'false');
    });
    U.qa(app, '.bd-page').forEach(function (section) {
      var active = section.getAttribute('data-view') === next;
      section.className = 'bd-page' + (active ? ' is-active' : '');
      if (active && !silent) {
        section.classList.remove('is-turning');
        /* 触发一次翻页动画 */
        void section.offsetWidth;
        section.classList.add('is-turning');
      }
    });
    var scroll = app.querySelector('[data-role="scroll"]');
    if (scroll) scroll.scrollTop = 0;
    BD.state.ui.lastPage = next;
    BD.saveState();
    BD.renderPage(next);
  };

  function safeRender(fn) {
    try {
      fn();
    } catch (err) {
      if (window.console && window.console.error) window.console.error('[beidou-shop] render failed', err);
      if (BD.toast) BD.toast('这一页没有画好，可以刷新后再试');
    }
  }

  BD.renderPage = function (page) {
    if (page === 'home' && BD.renderHome) safeRender(BD.renderHome);
    if (page === 'specimens' && BD.renderSpecimens) safeRender(BD.renderSpecimens);
    if (page === 'study' && BD.renderStudy) safeRender(BD.renderStudy);
    if (page === 'shelf' && BD.renderShelf) safeRender(BD.renderShelf);
    if (page === 'design' && BD.renderDesign) safeRender(BD.renderDesign);
  };

  BD.refresh = function () {
    if (BD.renderHome) safeRender(BD.renderHome);
    if (BD.renderSpecimens) safeRender(BD.renderSpecimens);
    if (BD.renderStudy) safeRender(BD.renderStudy);
    if (BD.renderShelf) safeRender(BD.renderShelf);
    if (BD.renderDesign) safeRender(BD.renderDesign);
  };

  /* ---------- 共用的小组件 ---------- */
  BD.coverHtml = function (rec, opts) {
    var o = opts || {};
    var label = rec.name || rec.title || '待收录';
    var src = BD.photoSrc(rec);
    return '<div class="bd-cover' + (o.className ? ' ' + o.className : '') + '">' +
      '<img src="' + U.attr(src) + '" alt="' + U.attr(label) + '" loading="lazy" draggable="false">' +
      (o.badge ? '<span class="bd-cover__badge">' + U.esc(o.badge) + '</span>' : '') +
      '</div>';
  };

  BD.photoSrc = function (rec) {
    if (rec && rec.photoId && BD.photos.data[rec.photoId]) return BD.photos.data[rec.photoId];
    if (rec && rec.photoUrl) return rec.photoUrl;
    return BD.util.placeholder(rec && (rec.name || rec.title) || '待收录', rec && rec.id);
  };

  BD.tagHtml = function (tags, max) {
    var list = (tags || []).slice(0, max || 6);
    return list.map(function (tag) {
      return '<span class="bd-tag">' + U.esc(tag) + '</span>';
    }).join('');
  };

  BD.iucnBadge = function (value) {
    var code = String(value || '').trim().toUpperCase();
    if (!code) return '';
    var label = BD.levelLabel(BD.IUCN_LEVELS, code);
    return '<span class="bd-badge bd-badge--iucn bd-iucn--' + U.attr(code.toLowerCase()) + '" title="IUCN 红色名录：' + U.attr(label) + '">' + U.esc(label) + '</span>';
  };

  BD.protectionBadge = function (value) {
    var key = String(value || '').trim();
    if (!key) return '';
    return '<span class="bd-badge bd-badge--protect" title="野保等级">' + U.esc(BD.levelLabel(BD.PROTECTION_LEVELS, key)) + '</span>';
  };

  /* 各个板块的分类，做成书架上的书 */
  BD.categoryShelf = function (opts) {
    var options = opts || {};
    var items = options.items || [];
    if (!items.length) return '';
    var getCategory = options.getCategory || function (item) { return item.category; };
    var counts = {};
    var order = [];
    items.forEach(function (item) {
      var cat = String(getCategory(item) || '').trim() || '未分类';
      if (!counts[cat]) {
        counts[cat] = 0;
        order.push(cat);
      }
      counts[cat] += 1;
    });
    function book(label, count, cat, tone, extra) {
      var active = (options.active || '') === cat;
      return '<button class="bd-catbook bd-catbook--' + tone + (active ? ' is-on' : '') + (extra ? ' ' + extra : '') +
        (label.length > 4 ? ' bd-catbook--long' : '') +
        '" data-act="' + U.attr(options.action) + '" data-cat="' + U.attr(cat) + '" title="' + U.attr(label) + '"' +
        ' aria-pressed="' + (active ? 'true' : 'false') + '">' +
        '<span class="bd-catbook__spine"></span>' +
        '<span class="bd-catbook__title">' + U.esc(label) + '</span>' +
        '<span class="bd-catbook__count">' + count + '</span>' +
        '</button>';
    }
    var books = [book('全部', items.length, '', 'all', 'bd-catbook--all')];
    order.forEach(function (cat, index) {
      books.push(book(cat, counts[cat], cat, 'tone' + (index % 4)));
    });
    return '<div class="bd-cat-shelf" aria-label="' + U.attr(options.label || '分类书架') + '">' +
      '<div class="bd-cat-books">' + books.join('') + '</div>' +
      '<div class="bd-cat-board" aria-hidden="true"></div>' +
      '</div>';
  };

  BD.emptyHtml = function (title, text, actionLabel, action) {
    return '<div class="bd-empty">' +
      '<div class="bd-empty__art">' + BD.ICON.wave + '</div>' +
      '<h3>' + U.esc(title) + '</h3>' +
      '<p>' + U.esc(text) + '</p>' +
      (actionLabel ? '<button class="bd-btn bd-btn--ghost" data-act="' + U.attr(action) + '">' + U.esc(actionLabel) + '</button>' : '') +
      '</div>';
  };

  BD.fieldHtml = function (label, valueHtml) {
    return '<div class="bd-field"><dt>' + U.esc(label) + '</dt><dd>' + valueHtml + '</dd></div>';
  };

  /* 光点背景，增加星空的呼吸感 */
  BD.starfieldHtml = function (count) {
    var n = count || 40;
    var parts = [];
    for (var i = 0; i < n; i += 1) {
      var left = (i * 37 + 13) % 100;
      var top = (i * 53 + 7) % 100;
      var size = i % 5 === 0 ? 2.4 : 1.4;
      var delay = ((i * 7) % 10) / 10;
      parts.push('<span class="bd-dot" style="left:' + left + '%;top:' + top + '%;width:' + size + 'px;height:' + size + 'px;animation-delay:' + delay + 's"></span>');
    }
    return parts.join('');
  };

  BD.on('close-modal', function () {
    BD.modal.close();
  });
})(window.Beidou = window.Beidou || {});


/* ===== 20-home.js ===== */
/* 北斗杂货铺 · 主页：书架、搜索、备忘录、随笔 */
(function (BD) {
  'use strict';

  var U = BD.util;

  var NOTE_COLORS = ['#f4e3bd', '#cfe8de', '#cfdff0', '#f0d9d2'];
  BD.noteColors = NOTE_COLORS;

  var BIG_DIPPER = '<svg class="bd-bigdipper" viewBox="0 0 520 260" aria-hidden="true">' +
    '<defs><radialGradient id="bd-star-glow" cx="0.5" cy="0.5" r="0.5">' +
    '<stop offset="0" stop-color="#f6eccd" stop-opacity="0.9"/><stop offset="1" stop-color="#f6eccd" stop-opacity="0"/></radialGradient></defs>' +
    '<g stroke="#d8b46a" stroke-width="1.1" fill="none" stroke-opacity="0.55">' +
    '<path d="M52 176 L142 118 L246 150 L352 92 L440 128 L482 78"/></g>' +
    '<g fill="#f6eccd">' +
    '<circle cx="52" cy="176" r="3.6"/><circle cx="142" cy="118" r="2.8"/><circle cx="246" cy="150" r="3.2"/>' +
    '<circle cx="352" cy="92" r="2.6"/><circle cx="440" cy="128" r="3.8"/><circle cx="482" cy="78" r="2.4"/>' +
    '</g>' +
    '<circle cx="482" cy="78" r="16" fill="url(#bd-star-glow)"/>' +
    '</svg>';

  var JELLY = '<svg viewBox="0 0 120 190" aria-hidden="true">' +
    '<g class="bd-jelly__tentacles" fill="none" stroke="rgba(159,216,203,0.42)" stroke-width="1.3" stroke-linecap="round">' +
    '<path d="M34 96c-6 18 4 28-2 46-3 10 2 20-2 30"/>' +
    '<path d="M48 100c-6 20 6 30 0 52-3 10 1 18-2 28"/>' +
    '<path d="M62 100c-4 22 4 34-1 56-2 10 2 16 0 26"/>' +
    '<path d="M76 100c5 18-4 30 2 50 3 10-1 18 2 26"/>' +
    '<path d="M88 96c6 18-2 30 4 46 3 10-1 18 2 28"/>' +
    '</g>' +
    '<path class="bd-jelly__bell" d="M60 18c-26 0-44 24-44 52 0 16 18 26 44 26s44-10 44-26c0-28-18-52-44-52z" fill="rgba(159,216,203,0.15)" stroke="rgba(216,180,106,0.4)" stroke-width="1.3"/>' +
    '<path d="M30 76c9-17 20-27 30-27s21 10 30 27" fill="none" stroke="rgba(244,234,210,0.16)" stroke-width="1"/>' +
    '<circle cx="49" cy="54" r="2" fill="rgba(244,234,210,0.45)"/>' +
    '<circle cx="71" cy="54" r="2" fill="rgba(244,234,210,0.45)"/>' +
    '</svg>';


  function bookCounts() {
    var st = BD.getState();
    return {
      specimens: st.specimens.length,
      books: st.books.length,
      goods: st.goods.length,
      notes: st.notes.length,
      essays: st.essays.length
    };
  }

  BD.renderHome = function () {
    var section = BD.root && BD.root.querySelector('[data-view="home"]');
    if (!section) return;
    var st = BD.getState();
    var ro = !!(BD.readOnly && BD.readOnly());
    var c = bookCounts();
    var syncBanner = '';
    if (BD.cloud && BD.cloud.remoteAvailable) {
      var incoming = BD.cloud.remoteAvailable;
      syncBanner = '<div class="bd-syncbar">' +
        '<span class="bd-syncbar__dot" aria-hidden="true"></span>' +
        '<p>线上图鉴有更新 · ' + U.esc(String(incoming.publishedAt || '').slice(0, 16).replace('T', ' ')) + '</p>' +
        '<button class="bd-btn bd-btn--small bd-btn--gold" data-act="sync-apply">载入线上</button>' +
        '<button class="bd-iconbtn bd-iconbtn--ghost bd-syncbar__close" data-act="sync-dismiss" aria-label="忽略这次更新">' + BD.ICON.close + '</button>' +
        '</div>';
    }
    var shelfCards = [
      {
        page: 'specimens', kicker: 'HERBARIUM & SPECIMENS', title: '标本馆',
        desc: '照片、物种名与一次观察的全部注脚。',
        count: c.specimens, unit: '份档案', tone: 'sea', mark: BD.ICON.specimen,
        tags: ['物种', '栖息地', '观察记录']
      },
      {
        page: 'study', kicker: 'READING ROOM', title: '书房',
        desc: '科普与绘画教程，一页一页读过去。',
        count: c.books, unit: '本册子', tone: 'dusk', mark: BD.ICON.book,
        tags: ['科普', '绘画教程']
      },
      {
        page: 'shelf', kicker: 'THE SHELF', title: '货架',
        desc: '手作周边的规格、成本与一点点利润。',
        count: c.goods, unit: '件周边', tone: 'amber', mark: BD.ICON.shelf,
        tags: ['规格', '成本', '手作']
      }
    ];

    var booksHtml = shelfCards.map(function (book) {
      return '<button class="bd-book bd-book--' + book.tone + '" data-act="page" data-page="' + book.page + '">' +
        '<span class="bd-book__spine">' +
        '<span class="bd-book__mark">' + book.mark + '</span>' +
        '<span class="bd-book__title">' + U.esc(book.title) + '</span>' +
        '<span class="bd-book__count">' + book.count + ' ' + U.esc(book.unit) + '</span>' +
        '</span>' +
        '<span class="bd-book__face">' +
        '<span class="bd-book__face-top"><span class="bd-book__face-kicker">' + U.esc(book.kicker) + '</span>' +
        '<span class="bd-book__face-title">' + U.esc(book.title) + '</span>' +
        '<span class="bd-book__face-desc">' + U.esc(book.desc) + '</span></span>' +
        '<span class="bd-book__face-foot">' + book.tags.map(function (t) { return '<i>' + U.esc(t) + '</i>'; }).join('') +
        '<b>' + BD.ICON.arrow + '</b></span>' +
        '</span>' +
        '</button>';
    }).join('');

    var notesHtml = st.notes.slice().sort(function (a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    }).map(function (note, index) {
      var color = NOTE_COLORS[typeof note.color === 'number' ? note.color % NOTE_COLORS.length : index % NOTE_COLORS.length];
      return '<article class="bd-note" style="background:' + color + '">' +
        '<div class="bd-note__pin" aria-hidden="true"></div>' +
        '<p class="bd-note__text">' + U.esc(note.text) + '</p>' +
        '<footer class="bd-note__foot"><time>' + U.esc(U.fromNow(note.createdAt)) + '</time>' +
        (ro ? '' : '<span class="bd-note__acts">' +
        '<button class="bd-mini" data-act="edit-note" data-id="' + U.attr(note.id) + '">改</button>' +
        '<button class="bd-mini" data-act="delete-note" data-id="' + U.attr(note.id) + '">撕</button>' +
        '</span>') + '</footer></article>';
    }).join('');

    var essaysHtml = st.essays.slice().sort(function (a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    }).map(function (essay) {
      return '<article class="bd-essay" data-act="open-essay" data-id="' + U.attr(essay.id) + '" tabindex="0" role="button">' +
        '<p class="bd-essay__date">' + U.esc(U.dateLabel(essay.createdAt)) + '</p>' +
        '<h3>' + U.esc(essay.title || '无题') + '</h3>' +
        '<p class="bd-essay__excerpt">' + U.esc(U.clampText(essay.text, 90)) + '</p>' +
        '<span class="bd-essay__more">读下去 ' + BD.ICON.arrow + '</span>' +
        '</article>';
    }).join('');

    section.innerHTML = [
      '<div class="bd-home">',
      '  <div class="bd-jellies" aria-hidden="true">',
      '    <span class="bd-jelly bd-jelly--1">' + JELLY + '</span>',
      '    <span class="bd-jelly bd-jelly--2">' + JELLY + '</span>',
      '    <span class="bd-jelly bd-jelly--3">' + JELLY + '</span>',
      '  </div>',
      syncBanner,
      '  <section class="bd-hero">',
      '    <div class="bd-hero__art" aria-hidden="true">' + BIG_DIPPER + '</div>',
      '    <p class="bd-kicker"><span></span>A CABINET OF CURIOSITIES BY THE SEA<span></span></p>',
      '    <h1 class="bd-hero__title">北斗杂货铺</h1>',
      '    <p class="bd-hero__lead">这里是北斗杂货铺，<br>和她收录的图鉴。</p>',
      '    <p class="bd-hero__note">把标本、书页、手作与一些夜晚，收进同一间临海的屋子。' + (ro ? ' 当前为访客浏览视图。' : '') + '</p>',
      '    <ul class="bd-hero__stats">',
      '      <li><b>' + c.specimens + '</b><span>份标本档案</span></li>',
      '      <li><b>' + c.books + '</b><span>本册子</span></li>',
      '      <li><b>' + c.goods + '</b><span>件周边</span></li>',
      '      <li><b>' + (c.notes + c.essays) + '</b><span>张便签与随笔</span></li>',
      '    </ul>',
      '  </section>',
      '  <section class="bd-index" data-role="search-block">',
      '    <div class="bd-index__head">',
      '      <h2 class="bd-h2"><span class="bd-h2__no">00</span>图鉴索引</h2>',
      '      <p>搜物种名、学名、标签，也能搜到书房里的句子和货架上的记录。</p>',
      '    </div>',
      '    <div class="bd-searchbox">',
      '      <span class="bd-searchbox__icon">' + BD.ICON.search + '</span>',
      '      <input type="search" data-role="home-search" placeholder="例如：水母 / Turritopsis / 珐琅 / 潮间带" autocomplete="off" aria-label="搜索本站内容">',
      '      <button class="bd-searchbox__clear" data-act="clear-search" aria-label="清除搜索">' + BD.ICON.close + '</button>',
      '    </div>',
      '    <div class="bd-results" data-role="home-results">',
      '      <p class="bd-results__hint">输入关键词开始检索；也可以直接翻开下面书架上的书。</p>',
      '    </div>',
      '  </section>',
      '  <section class="bd-shelf-block">',
      '    <div class="bd-shelf-block__head">',
      '      <h2 class="bd-h2"><span class="bd-h2__no">01</span>书架</h2>',
      '      <p>三个板块，像三本书立在架子上。点击封面，翻开它。</p>',
      '    </div>',
      '    <div class="bd-shelfrail">',
      '      <div class="bd-books">' + booksHtml,
      '        <button class="bd-book bd-book--slim bd-book--index" data-act="focus-search">',
      '          <span class="bd-book__spine"><span class="bd-book__mark">' + BD.ICON.compass + '</span>' +
      '<span class="bd-book__title">索引</span><span class="bd-book__count">SEARCH</span></span>',
      '        </button>',
      '      </div>',
      '      <div class="bd-shelfrail__board" aria-hidden="true"></div>',
      '    </div>',
      '  </section>',
      '  <div class="bd-duo">',
      '    <section class="bd-panel bd-panel--notes">',
      '      <div class="bd-panel__head">',
      '        <h2 class="bd-h2"><span class="bd-h2__no">02</span>备忘录</h2>',
      '        ' + (ro ? '' : '<button class="bd-btn bd-btn--small bd-btn--ghost" data-act="new-note">' + BD.ICON.plus + '贴一张</button>'),
      '      </div>',
      '      <div class="bd-notes">' + (notesHtml || '<p class="bd-placeholder-text">还没有便签。写下要去的地方、要补拍的照片。</p>') + '</div>',
      '    </section>',
      '    <section class="bd-panel bd-panel--essays">',
      '      <div class="bd-panel__head">',
      '        <h2 class="bd-h2"><span class="bd-h2__no">03</span>随笔</h2>',
      '        ' + (ro ? '' : '<button class="bd-btn bd-btn--small bd-btn--ghost" data-act="new-essay">' + BD.ICON.feather + '写一篇</button>'),
      '      </div>',
      '      <div class="bd-essays">' + (essaysHtml || '<p class="bd-placeholder-text">这里的纸还是空的，写一段关于收集、潮汐或某个下午的话。</p>') + '</div>',
      '    </section>',
      '  </div>',
      (BD.guestbook ? BD.guestbook.panelHtml() : ''),
      '</div>'
    ].join('\n');

    if (BD.guestbook) BD.guestbook.autoRefresh();
  };

  /* ---------- 搜索 ---------- */
  function snippet(text, query) {
    var s = String(text || '').replace(/\s+/g, ' ').trim();
    var idx = s.toLowerCase().indexOf(query.toLowerCase());
    if (idx < 0) return U.clampText(s, 72);
    var start = Math.max(0, idx - 26);
    var end = Math.min(s.length, idx + query.length + 42);
    return (start > 0 ? '…' : '') + s.slice(start, end) + (end < s.length ? '…' : '');
  }

  BD.searchAll = function (raw) {
    var query = String(raw || '').trim();
    if (!query) return [];
    var q = query.toLowerCase();
    var st = BD.getState();
    var results = [];

    function hit() {
      for (var i = 0; i < arguments.length; i += 1) {
        var value = arguments[i];
        if (Array.isArray(value)) {
          if (value.join(' ').toLowerCase().indexOf(q) >= 0) return true;
        } else if (String(value || '').toLowerCase().indexOf(q) >= 0) {
          return true;
        }
      }
      return false;
    }

    st.specimens.forEach(function (item) {
      if (!hit(item.name, item.latin, item.category, item.iucn, item.protection, item.group, item.family, item.habitat, item.features, item.note, item.tags)) return;
      results.push({
        kind: 'specimen', id: item.id, label: '标本',
        title: item.name || '未命名标本',
        sub: [item.latin, item.group].filter(Boolean).join(' · '),
        snippet: snippet([item.features, item.note, item.habitat].join(' '), query),
        thumb: BD.photoSrc(item)
      });
    });

    st.books.forEach(function (item) {
      if (!hit(item.title, item.category, item.intro, item.content, item.tags)) return;
      results.push({
        kind: 'book', id: item.id, label: item.category || '书房',
        title: item.title || '无题',
        sub: [item.category, (item.tags || []).join(' / ')].filter(Boolean).join(' · '),
        snippet: snippet([item.intro, item.content].join(' '), query),
        thumb: BD.photoSrc(item)
      });
    });

    st.goods.forEach(function (item) {
      if (!hit(item.name, item.category, item.spec, item.note, item.tags)) return;
      results.push({
        kind: 'good', id: item.id, label: '货架',
        title: item.name || '未命名周边',
        sub: [item.category, item.spec].filter(Boolean).join(' · '),
        snippet: snippet([item.spec, item.note].join(' '), query),
        thumb: BD.photoSrc(item)
      });
    });

    st.notes.forEach(function (item) {
      if (!hit(item.text)) return;
      results.push({
        kind: 'note', id: item.id, label: '便签',
        title: U.clampText(item.text, 22),
        sub: U.fromNow(item.createdAt),
        snippet: snippet(item.text, query),
        thumb: ''
      });
    });

    st.essays.forEach(function (item) {
      if (!hit(item.title, item.text)) return;
      results.push({
        kind: 'essay', id: item.id, label: '随笔',
        title: item.title || '无题',
        sub: U.dateLabel(item.createdAt),
        snippet: snippet(item.text, query),
        thumb: ''
      });
    });

    return results;
  };

  BD.renderSearchResults = function (query) {
    var box = BD.root && BD.root.querySelector('[data-role="home-results"]');
    if (!box) return;
    var q = String(query || '').trim();
    if (!q) {
      box.innerHTML = '<p class="bd-results__hint">输入关键词开始检索；也可以直接翻开下面书架上的书。</p>';
      return;
    }
    var results = BD.searchAll(q);
    if (!results.length) {
      box.innerHTML = '<p class="bd-results__hint">没有找到「' + U.esc(q) + '」。试试物种的学名，或换一个更短的关键词。</p>';
      return;
    }
    var groups = {};
    results.forEach(function (item) {
      if (!groups[item.kind]) groups[item.kind] = [];
      groups[item.kind].push(item);
    });
    var order = ['specimen', 'book', 'good', 'note', 'essay'];
    var html = ['<p class="bd-results__count">找到 <b>' + results.length + '</b> 条与「' + U.esc(q) + '」有关的记录</p>'];
    order.forEach(function (kind) {
      var list = groups[kind];
      if (!list) return;
      html.push('<div class="bd-results__group"><h4>' + U.esc(list[0].label) + '<span>' + list.length + '</span></h4><ul>');
      list.forEach(function (item) {
        html.push('<li><button class="bd-result" data-act="open-result" data-kind="' + item.kind + '" data-id="' + U.attr(item.id) + '">' +
          (item.thumb ? '<span class="bd-result__thumb"><img src="' + U.attr(item.thumb) + '" alt="" loading="lazy"></span>' : '<span class="bd-result__thumb bd-result__thumb--text">' + (item.kind === 'note' ? BD.ICON.note : BD.ICON.feather) + '</span>') +
          '<span class="bd-result__main"><b>' + U.esc(item.title) + '</b><i>' + U.esc(item.snippet) + '</i></span>' +
          '<span class="bd-result__kind">' + U.esc(item.label) + '</span>' +
          '</button></li>');
      });
      html.push('</ul></div>');
    });
    box.innerHTML = html.join('');
  };

  /* ---------- 便签 ---------- */
  function openNoteModal(note) {
    var baseColor = note && typeof note.color === 'number' ? note.color : BD.getState().notes.length;
    var editing = note || { id: '', text: '', color: baseColor };
    var swatches = NOTE_COLORS.map(function (color, index) {
      return '<button type="button" class="bd-swatch' + (index === baseColor % NOTE_COLORS.length ? ' is-on' : '') + '" data-act="note-color" data-color="' + index + '" style="background:' + color + '" aria-label="第 ' + (index + 1) + ' 种颜色"></button>';
    }).join('');
    BD.modal.open({
      title: note ? '改一张便签' : '贴一张便签',
      kicker: 'MEMO',
      size: 'small',
      body: [
        '<label class="bd-label">写点什么</label>',
        '<textarea class="bd-input bd-textarea" rows="6" data-field="note-text" placeholder="要补拍的、要去的、要记得的…">' + U.esc(editing.text) + '</textarea>',
        '<div class="bd-swatches" data-role="note-swatches">' + swatches + '</div>'
      ].join(''),
      footer: '<button class="bd-btn bd-btn--ghost" data-act="close-modal">取消</button>' +
        '<button class="bd-btn bd-btn--gold" data-act="save-note" data-id="' + U.attr(editing.id) + '">贴上去</button>'
    });
  }

  BD.on('new-note', function () { openNoteModal(null); });
  BD.on('edit-note', function (el) {
    var id = el.getAttribute('data-id');
    var note = BD.getState().notes.filter(function (n) { return n.id === id; })[0];
    if (note) openNoteModal(note);
  });
  BD.on('note-color', function (el) {
    var root = BD.modalRoot();
    if (!root) return;
    U.qa(root, '.bd-swatch').forEach(function (s) { s.className = 'bd-swatch'; });
    el.className = 'bd-swatch is-on';
  });
  BD.on('save-note', function (el) {
    var root = BD.modalRoot();
    if (!root) return;
    var text = root.querySelector('[data-field="note-text"]').value.trim();
    if (!text) { BD.toast('便签还是空的'); return; }
    var swatch = root.querySelector('.bd-swatch.is-on');
    var color = swatch ? parseInt(swatch.getAttribute('data-color'), 10) : 0;
    var st = BD.getState();
    var id = el.getAttribute('data-id');
    if (id) {
      st.notes = st.notes.map(function (n) {
        return n.id === id ? Object.assign({}, n, { text: text, color: color }) : n;
      });
    } else {
      st.notes.unshift({ id: U.uid('nt'), text: text, color: color, createdAt: new Date().toISOString() });
    }
    BD.markChanged();
    BD.saveState();
    BD.modal.close();
    BD.renderHome();
    BD.toast('便签贴好了');
  });
  BD.on('delete-note', function (el) {
    var id = el.getAttribute('data-id');
    var st = BD.getState();
    st.notes = st.notes.filter(function (n) { return n.id !== id; });
    BD.markChanged();
    BD.saveState();
    BD.renderHome();
    BD.toast('便签已撕下');
  });

  /* ---------- 随笔 ---------- */
  function openEssayModal(essay, readonly) {
    if (readonly) {
      var canEdit = !(BD.readOnly && BD.readOnly());
      BD.modal.open({
        title: essay.title || '无题',
        kicker: U.dateLabel(essay.createdAt) + ' · ESSAY',
        body: '<article class="bd-essay-full">' + (U.richText(essay.text) || '<p class="bd-placeholder-text">（空白的一页）</p>') + '</article>',
        footer: (canEdit ? '<button class="bd-btn bd-btn--danger-ghost" data-act="delete-essay" data-id="' + U.attr(essay.id) + '">' + BD.ICON.trash + '删除</button>' +
          '<span class="bd-spacer"></span>' : '') +
          (canEdit ? '<button class="bd-btn bd-btn--ghost" data-act="edit-essay" data-id="' + U.attr(essay.id) + '">编辑</button>' : '') +
          '<button class="bd-btn bd-btn--gold" data-act="close-modal">合上</button>'
      });
      return;
    }
    var editing = essay || { id: '', title: '', text: '' };
    BD.modal.open({
      title: essay ? '编辑随笔' : '写一篇随笔',
      kicker: 'ESSAY',
      size: 'wide',
      body: [
        '<div class="bd-form">',
        '<label class="bd-field-label">标题<input class="bd-input" data-field="essay-title" value="' + U.attr(editing.title) + '" placeholder="给这段时间起个名字"></label>',
        '<label class="bd-field-label">正文<textarea class="bd-input bd-textarea" rows="12" data-field="essay-text" placeholder="支持简单的 Markdown：## 小标题、- 列表、**粗体**">' + U.esc(editing.text) + '</textarea></label>',
        '</div>'
      ].join(''),
      footer: '<button class="bd-btn bd-btn--ghost" data-act="close-modal">取消</button>' +
        '<button class="bd-btn bd-btn--gold" data-act="save-essay" data-id="' + U.attr(editing.id) + '">收进抽屉</button>'
    });
  }

  BD.on('new-essay', function () { openEssayModal(null); });
  BD.on('open-essay', function (el) {
    var id = el.getAttribute('data-id');
    var essay = BD.getState().essays.filter(function (x) { return x.id === id; })[0];
    if (essay) openEssayModal(essay, true);
  });
  BD.on('edit-essay', function (el) {
    var id = el.getAttribute('data-id');
    var essay = BD.getState().essays.filter(function (x) { return x.id === id; })[0];
    if (essay) openEssayModal(essay, false);
  });
  BD.on('delete-essay', function (el) {
    var id = el.getAttribute('data-id');
    var st = BD.getState();
    var essay = st.essays.filter(function (x) { return x.id === id; })[0];
    if (!essay) return;
    if (!window.confirm('删除随笔「' + (essay.title || '无题') + '」？删除后不能恢复。')) return;
    st.essays = st.essays.filter(function (x) { return x.id !== id; });
    BD.markChanged();
    BD.saveState();
    BD.modal.close();
    BD.renderHome();
    BD.toast('随笔已删除');
  });
  BD.on('save-essay', function (el) {
    var root = BD.modalRoot();
    if (!root) return;
    var title = root.querySelector('[data-field="essay-title"]').value.trim();
    var text = root.querySelector('[data-field="essay-text"]').value.trim();
    if (!title && !text) { BD.toast('还没有写下内容'); return; }
    var st = BD.getState();
    var id = el.getAttribute('data-id');
    if (id) {
      st.essays = st.essays.map(function (x) {
        return x.id === id ? Object.assign({}, x, { title: title, text: text }) : x;
      });
    } else {
      st.essays.unshift({ id: U.uid('es'), title: title || '无题', text: text, createdAt: new Date().toISOString() });
    }
    BD.markChanged();
    BD.saveState();
    BD.modal.close();
    BD.renderHome();
    BD.toast('收进抽屉了');
  });

  /* ---------- 首页交互 ---------- */
  BD.on('focus-search', function () {
    if (BD.state.ui.lastPage !== 'home') BD.setPage('home');
    var input = BD.root.querySelector('[data-role="home-search"]');
    if (!input) return;
    input.focus();
    input.select && input.select();
    var block = BD.root.querySelector('[data-role="search-block"]');
    if (block && block.scrollIntoView) block.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  BD.on('clear-search', function () {
    var input = BD.root.querySelector('[data-role="home-search"]');
    if (input) { input.value = ''; input.focus(); }
    BD.renderSearchResults('');
  });

  BD.on('open-result', function (el) {
    var kind = el.getAttribute('data-kind');
    var id = el.getAttribute('data-id');
    if (kind === 'specimen' && BD.openSpecimenDetail) BD.openSpecimenDetail(id);
    if (kind === 'book' && BD.openBookDetail) BD.openBookDetail(id);
    if (kind === 'good' && BD.openGoodDetail) BD.openGoodDetail(id);
    if (kind === 'note') {
      var note = BD.getState().notes.filter(function (n) { return n.id === id; })[0];
      if (note) openNoteModal(note);
    }
    if (kind === 'essay') {
      var essay = BD.getState().essays.filter(function (n) { return n.id === id; })[0];
      if (essay) openEssayModal(essay, true);
    }
  });

  BD.on('page', function (el) {
    var page = el.getAttribute('data-page') || 'home';
    BD.setPage(page);
  });

  BD.homeSearch = function (value) {
    BD.renderSearchResults(value);
  };
})(window.Beidou = window.Beidou || {});


/* ===== 25-editor-kit.js ===== */
/* 北斗杂货铺 · 编辑器工具箱：照片面板、联网检索、打开外链 */
(function (BD) {
  'use strict';

  var U = BD.util;
  var kit = {};

  kit.field = function (label, inner, cls) {
    return '<label class="bd-field-label' + (cls ? ' ' + cls : '') + '">' + U.esc(label) + inner + '</label>';
  };

  kit.input = function (name, value, placeholder) {
    return '<input class="bd-input" data-field="' + name + '" value="' + U.attr(value) + '" placeholder="' + U.attr(placeholder || '') + '">';
  };

  kit.textarea = function (name, value, rows, placeholder) {
    return '<textarea class="bd-input bd-textarea" rows="' + (rows || 4) + '" data-field="' + name + '" placeholder="' + U.attr(placeholder || '') + '">' + U.esc(value) + '</textarea>';
  };

  kit.photoPanelHtml = function (rec, hint) {
    var src = BD.photoSrc(rec);
    return [
      '<div class="bd-photo">',
      '  <div class="bd-photo__frame" data-role="photo-preview">',
      '    <img src="' + U.attr(src) + '" alt="档案配图">',
      '    <span class="bd-photo__corner"></span>',
      '  </div>',
      '  <div class="bd-photo__acts">',
      '    <label class="bd-btn bd-btn--small bd-btn--ghost bd-btn--file">' + BD.ICON.camera + '选择照片<input class="bd-fileinput" type="file" accept="image/*" data-role="photo-input"></label>',
      '    <button type="button" class="bd-btn bd-btn--small bd-btn--ghost" data-act="photo-pending">' + BD.ICON.star + '待收录配图</button>',
      '  </div>',
      '  <p class="bd-hint">' + U.esc(hint || '没有照片也可以先建档，系统会为它配一张「待收录」星图；有照片时点击上方按钮替换。') + '</p>',
      '</div>'
    ].join('');
  };

  /**
   * 绑定照片面板。
   * state: { photoId, photoUrl, newPhoto }
   */
  kit.bindPhoto = function (root, state, onChange) {
    var input = root.querySelector('[data-role="photo-input"]');
    var frame = root.querySelector('[data-role="photo-preview"]');
    var pending = root.querySelector('[data-act="photo-pending"]');

    function preview() {
      if (!frame) return;
      var rec = { photoId: state.photoId, photoUrl: state.photoUrl };
      var src = state.newPhoto || BD.photoSrc(rec);
      frame.innerHTML = '<img src="' + U.attr(src) + '" alt="档案配图"><span class="bd-photo__corner"></span>';
    }

    if (input) {
      input.addEventListener('change', function () {
        var file = input.files && input.files[0];
        if (!file) return;
        var label = frame && frame.querySelector('img');
        if (label) label.style.opacity = '0.4';
        BD.image.fromFile(file).then(function (dataUrl) {
          state.newPhoto = dataUrl;
          state.photoUrl = '';
          state.cleared = false;
          preview();
          if (onChange) onChange(state);
        }).catch(function () {
          if (label) label.style.opacity = '1';
          BD.toast('这张图片读不出来，换一张试试');
        });
        input.value = '';
      });
    }

    if (pending) {
      pending.addEventListener('click', function () {
        state.newPhoto = null;
        state.photoId = '';
        state.photoUrl = '';
        state.cleared = true;
        preview();
      });
    }

    preview();
  };

  kit.wikiPanelHtml = function (placeholder) {
    if (!BD.config.search) {
      return [
        '<section class="bd-wiki bd-wiki--offline">',
        '  <div class="bd-wiki__head"><h3>' + BD.ICON.star + '资料检索</h3><span class="bd-wiki__src">OFFLINE</span></div>',
        '  <p class="bd-hint">当前是离线版本，联网检索不可用。可以在桌面版检索后，把资料复制进来；或直接手写这一段。</p>',
        '</section>'
      ].join('');
    }
    return [
      '<section class="bd-wiki">',
      '  <div class="bd-wiki__head"><h3>' + BD.ICON.star + '联网检索资料</h3><span class="bd-wiki__src">百度百科</span></div>',
      '  <p class="bd-hint">查一下物种或主题，读到合适的段落就一键填进档案里。百度百科在国内可直连；资料仅供参考，写入前请核对。</p>',
      '  <div class="bd-wiki__bar">',
      '    <input class="bd-input" data-role="wiki-q" placeholder="' + U.attr(placeholder || '输入物种名 / 学名 / 关键词') + '" autocomplete="off">',
      '    <button type="button" class="bd-btn bd-btn--small bd-btn--gold" data-act="wiki-search">检索</button>',
      '  </div>',
      '  <div class="bd-wiki__results" data-role="wiki-results"></div>',
      '</section>'
    ].join('');
  };

  kit._wikiResults = [];

  /**
   * hooks: { fill: function(result), image: function(result) }
   */
  kit.bindWiki = function (root, hooks) {
    if (!BD.config.search) return;
    var input = root.querySelector('[data-role="wiki-q"]');
    var results = root.querySelector('[data-role="wiki-results"]');
    if (!input || !results) return;

    function renderLoading() {
      results.innerHTML = '<p class="bd-wiki__loading"><span class="bd-spinner"></span>正在检索…</p>';
    }

    function renderError(message) {
      results.innerHTML = '<p class="bd-wiki__error">' + U.esc(message) + '</p>';
    }

    function renderList(list) {
      if (!list.length) {
        results.innerHTML = '<p class="bd-wiki__error">百度百科没有收录这个词条。可以换一个更通用的名字，或到百度网页里搜。</p>' +
          '<button type="button" class="bd-mini bd-mini--strong" data-act="wiki-web">去百度搜索</button>';
        return;
      }
      kit._wikiResults = list;
      results.innerHTML = '<ul class="bd-wiki__list">' + list.map(function (item, index) {
        return '<li class="bd-wiki__item">' +
          (item.thumb ? '<span class="bd-wiki__thumb"><img src="' + U.attr(item.thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer"></span>' : '') +
          '<span class="bd-wiki__body">' +
          '<b>' + U.esc(item.title) + '</b>' +
          (item.latin ? '<em>' + U.esc(item.latin) + '</em>' : '') +
          '<i>' + U.esc(U.clampText(item.extract, 180)) + '</i>' +
          '<span class="bd-wiki__acts">' +
          '<button type="button" class="bd-mini bd-mini--strong" data-act="wiki-use" data-index="' + index + '">填入档案</button>' +
          (item.thumb ? '<button type="button" class="bd-mini" data-act="wiki-image" data-index="' + index + '">用作配图</button>' : '') +
          '<button type="button" class="bd-mini" data-act="wiki-source" data-index="' + index + '">来源</button>' +
          '</span></span></li>';
      }).join('') + '</ul>';
    }

    function run() {
      var query = input.value.trim();
      if (!query) { input.focus(); return; }
      kit._lastQuery = query;
      renderLoading();
      var engine = BD.baidu || BD.wiki;
      engine.search(query).then(function (list) {
        renderList(list);
      }).catch(function (err) {
        if (err && err.message === 'offline') {
          renderError('离线版本不能联网检索。');
        } else if (err && (err.message === 'baidu-timeout' || err.name === 'AbortError' || err.message === 'timeout')) {
          renderError('百度百科请求超时。可以换网络再试，或直接手写资料。');
        } else {
          renderError('检索失败：网络或浏览器拦截了百度百科。可以先手写，之后再补。');
        }
      });
    }

    var button = root.querySelector('[data-act="wiki-search"]');
    if (button) button.addEventListener('click', run);
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); run(); }
    });

    results.addEventListener('click', function (event) {
      var target = event.target.closest('[data-act]');
      if (!target) return;
      var act = target.getAttribute('data-act');
      if (act === 'wiki-web') {
        BD.openExternal('https://www.baidu.com/s?wd=' + encodeURIComponent(kit._lastQuery || ''));
        return;
      }
      var item = kit._wikiResults[parseInt(target.getAttribute('data-index'), 10)];
      if (!item) return;
      if (act === 'wiki-use') {
        if (hooks.fill) hooks.fill(item);
      } else if (act === 'wiki-image') {
        if (hooks.image) hooks.image(item);
      } else if (act === 'wiki-source') {
        BD.openExternal(item.url);
      }
    });
  };

  kit.fillPhotoFromWiki = function (root, state, item) {
    BD.image.fromUrl(item.thumb).then(function (dataUrl) {
      state.newPhoto = dataUrl;
      state.photoUrl = '';
      state.cleared = false;
      var frame = root.querySelector('[data-role="photo-preview"]');
      if (frame) frame.innerHTML = '<img src="' + U.attr(dataUrl) + '" alt="档案配图"><span class="bd-photo__corner"></span>';
      BD.toast('图片来源已存入档案');
    }).catch(function () {
      state.photoUrl = item.thumb;
      state.newPhoto = null;
      state.cleared = false;
      var frame = root.querySelector('[data-role="photo-preview"]');
      if (frame) frame.innerHTML = '<img src="' + U.attr(item.thumb) + '" alt="档案配图" referrerpolicy="no-referrer"><span class="bd-photo__corner"></span>';
      BD.toast('图片已引用为外链，联网时显示');
    });
  };

  BD.openExternal = BD.openExternal || function (url) {
    var safe = U.safeUrl(url);
    if (!safe) { BD.toast('没有可打开的链接'); return; }
    BD.toast('可手动记下链接：' + safe);
  };

  kit.read = function (root, name) {
    var node = root.querySelector('[data-field="' + name + '"]');
    return node ? node.value.trim() : '';
  };

  BD.kit = kit;
})(window.Beidou = window.Beidou || {});


/* ===== 30-specimen.js ===== */
/* 北斗杂货铺 · 标本馆 */
(function (BD) {
  'use strict';

  var U = BD.util;
  var kit = BD.kit;
  var filterState = { q: '', tag: '', category: '' };

  function allTags(list) {
    var seen = {};
    var out = [];
    list.forEach(function (item) {
      (item.tags || []).forEach(function (tag) {
        var key = String(tag).trim();
        if (!key || seen[key]) return;
        seen[key] = true;
        out.push(key);
      });
    });
    return out;
  }

  function matches(item, q, tag, category) {
    if (tag && (item.tags || []).indexOf(tag) < 0) return false;
    if (category && (String(item.category || '').trim() || '未分类') !== category) return false;
    if (!q) return true;
    var haystack = [item.name, item.latin, item.category, item.iucn, item.protection, item.group, item.family, item.habitat, item.features, item.note, (item.tags || []).join(' ')].join(' ').toLowerCase();
    return haystack.indexOf(q.toLowerCase()) >= 0;
  }

  function levelSelect(field, levels, value) {
    var current = String(value || '');
    return '<select class="bd-input" data-field="' + field + '">' +
      levels.map(function (level) {
        return '<option value="' + U.attr(level.value) + '"' + (level.value === current ? ' selected' : '') + '>' + U.esc(level.label) + '</option>';
      }).join('') + '</select>';
  }

  BD.renderSpecimens = function () {
    var section = BD.root && BD.root.querySelector('[data-view="specimens"]');
    if (!section) return;
    var st = BD.getState();
    var ro = !!(BD.readOnly && BD.readOnly());
    var list = st.specimens.slice().sort(function (a, b) {
      return String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt));
    });
    var tags = allTags(list);
    var shown = list.filter(function (item) { return matches(item, filterState.q, filterState.tag, filterState.category); });
    var categoryShelf = BD.categoryShelf({
      items: list,
      active: filterState.category,
      action: 'specimen-cat',
      label: '标本分类'
    });

    var chips = ['<button class="bd-chip' + (filterState.tag ? '' : ' is-on') + '" data-act="specimen-tag" data-tag="">全部<span>' + list.length + '</span></button>'];
    tags.slice(0, 12).forEach(function (tag) {
      chips.push('<button class="bd-chip' + (filterState.tag === tag ? ' is-on' : '') + '" data-act="specimen-tag" data-tag="' + U.attr(tag) + '">' + U.esc(tag) + '</button>');
    });

    var cards = shown.map(function (item, index) {
      var rarity = BD.rarityOfSpecimen ? BD.rarityOfSpecimen(item) : 'common';
      var rarityLabel = BD.rarityLabel ? BD.rarityLabel(rarity) : '';
      var serial = BD.specimenSerial ? BD.specimenSerial(item) : '';
      return '<article class="bd-card bd-card--collectible bd-rarity--' + rarity + '" data-act="open-specimen" data-id="' + U.attr(item.id) + '" tabindex="0" role="button" aria-label="打开 ' + U.attr(item.name) + ' 的档案">' +
        (serial ? '<span class="bd-card__serial">NO.' + U.esc(serial) + '</span>' : '') +
        (rarityLabel ? '<span class="bd-card__rarity">' + U.esc(rarityLabel) + '</span>' : '') +
        BD.coverHtml(item, { badge: item.group ? item.group.split('·')[0].trim() : '' }) +
        '<div class="bd-card__body">' +
        '<h3 class="bd-card__title">' + U.esc(item.name || '未命名标本') + '</h3>' +
        (item.latin ? '<p class="bd-card__latin">' + U.esc(item.latin) + '</p>' : '') +
        '<p class="bd-card__snippet">' + U.esc(U.clampText(item.features || item.note || '还没有写下它的故事。', 62)) + '</p>' +
        '<div class="bd-card__tags">' + BD.iucnBadge(item.iucn) + BD.protectionBadge(item.protection) + BD.tagHtml(item.tags, 3) + '</div>' +
        '<p class="bd-card__meta"><time>' + U.esc(U.dateLabel(item.date || item.createdAt)) + '</time><span>' + U.esc(U.fromNow(item.updatedAt || item.createdAt)) + '</span></p>' +
        '</div></article>';
    }).join('');

    section.innerHTML = [
      '<div class="bd-section">',
      '  <header class="bd-section__head">',
      '    <div class="bd-section__intro">',
      '      <p class="bd-kicker"><span></span>HERBARIUM &amp; SPECIMENS<span></span></p>',
      '      <h1 class="bd-page-title">标本馆<span class="bd-page-title__count">' + list.length + '</span></h1>',
      '      <p class="bd-page-desc">照片、名字、栖身之处，和一次观察的全部注脚。没有照片的档案，先给它一张「待收录」的星图。</p>',
      '    </div>',
      '    <div class="bd-head-actions">',
      ro ? '' : '      <button class="bd-btn bd-btn--gold" data-act="new-specimen">' + BD.ICON.plus + '收录一份标本</button>',
      '      <button class="bd-btn bd-btn--ghost" data-act="open-pack">' + BD.ICON.star + '拆卡包</button>',
      '    </div>',
      '  </header>',
      categoryShelf,
      '  <div class="bd-toolbar">',
      '    <div class="bd-search-inline">',
      '      <span class="bd-searchbox__icon">' + BD.ICON.search + '</span>',
      '      <input class="bd-input" data-role="specimen-filter" value="' + U.attr(filterState.q) + '" placeholder="按名字、学名、栖息地查找…" aria-label="筛选标本">',
      '    </div>',
      '    <div class="bd-chips">' + chips.join('') + '</div>',
      '  </div>',
      '  <div class="bd-grid" data-role="specimen-grid">',
      cards || BD.emptyHtml('还没有标本', ro ? '站长还没有收录标本。' : '从一张照片、一个名字开始，收下第一次遇见。', ro ? '' : '收录第一份标本', 'new-specimen'),
      '  </div>',
      '</div>'
    ].join('\n');
  };

  BD.on('specimen-tag', function (el) {
    filterState.tag = el.getAttribute('data-tag') || '';
    BD.renderSpecimens();
  });

  BD.on('specimen-cat', function (el) {
    filterState.category = el.getAttribute('data-cat') || '';
    BD.renderSpecimens();
  });

  BD.on('lightbox-specimen', function (el) {
    var id = el.getAttribute('data-id');
    var item = BD.getState().specimens.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    var caption = item.name || '标本';
    if (item.latin) caption += ' · ' + item.latin;
    BD.openImageLightbox(BD.photoSrc(item), caption, true);
  });

  BD.filterSpecimens = function (value) {
    filterState.q = String(value || '');
    BD.renderSpecimens();
    var input = BD.root.querySelector('[data-role="specimen-filter"]');
    if (input && input.value !== filterState.q) input.value = filterState.q;
  };

  /* ---------- 详情 ---------- */
  BD.openSpecimenDetail = function (id) {
    var item = BD.getState().specimens.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    var fields = [
      BD.fieldHtml('分类', item.category ? U.esc(item.category) : '<span class="bd-muted">未分类</span>'),
      BD.fieldHtml('IUCN 等级', item.iucn ? BD.iucnBadge(item.iucn) : '<span class="bd-muted">未评估</span>'),
      BD.fieldHtml('野保等级', item.protection ? BD.protectionBadge(item.protection) : '<span class="bd-muted">未标注</span>'),
      BD.fieldHtml('学名', item.latin ? '<em class="bd-latin">' + U.esc(item.latin) + '</em>' : '<span class="bd-muted">待补</span>'),
      BD.fieldHtml('类群', item.group ? U.esc(item.group) : '<span class="bd-muted">待补</span>'),
      BD.fieldHtml('科', item.family ? U.esc(item.family) : '<span class="bd-muted">待补</span>'),
      BD.fieldHtml('栖息地', item.habitat ? U.esc(item.habitat) : '<span class="bd-muted">待补</span>'),
      BD.fieldHtml('形态与特征', item.features ? U.esc(item.features) : '<span class="bd-muted">待补</span>'),
      BD.fieldHtml('观察记录', item.note ? U.esc(item.note) : '<span class="bd-muted">待补</span>'),
      BD.fieldHtml('收录日期', U.esc(U.dateLabel(item.date || item.createdAt))),
      item.tags && item.tags.length ? BD.fieldHtml('标签', BD.tagHtml(item.tags, 20)) : ''
    ].join('');

    var source = U.safeUrl(item.source);
    var sourceHtml = source
      ? '<p class="bd-source">资料来源：<button class="bd-link" data-act="open-link" data-url="' + U.attr(source) + '">' + U.esc(source.replace(/^https?:\/\//, '')) + '</button></p>'
      : '';

    BD.modal.open({
      title: item.name || '未命名标本',
      kicker: 'SPECIMEN · 标本档案',
      size: 'wide',
      body: [
        '<div class="bd-detail">',
        '  <div class="bd-detail__media">',
        '    <button class="bd-detail__zoom" data-act="lightbox-specimen" data-id="' + U.attr(item.id) + '" aria-label="放大查看并加水印">' +
        BD.coverHtml(item) +
        '<span class="bd-detail__zoom-hint">' + BD.ICON.search + '点击放大 · bigdipper 水印</span>' +
        '</button>',
        '    <p class="bd-detail__caption">' + U.esc(item.latin || '等待补上它的学名') + '</p>',
        '  </div>',
        '  <div class="bd-detail__info">',
        '    <h3 class="bd-detail__name">' + U.esc(item.name || '未命名标本') + '</h3>',
        '    <p class="bd-detail__sub">' + U.esc([item.group, item.family].filter(Boolean).join(' · ') || '类群待补') + '</p>',
        '    <dl class="bd-fields">' + fields + '</dl>',
        sourceHtml,
        '  </div>',
        '</div>'
      ].join(''),
      footer: (BD.readOnly && BD.readOnly()
        ? '<button class="bd-btn bd-btn--gold" data-act="close-modal">合上</button>'
        : '<button class="bd-btn bd-btn--danger-ghost" data-act="delete-specimen" data-id="' + U.attr(item.id) + '">' + BD.ICON.trash + '移出档案</button>' +
          '<span class="bd-spacer"></span>' +
          '<button class="bd-btn bd-btn--ghost" data-act="close-modal">合上</button>' +
          '<button class="bd-btn bd-btn--gold" data-act="edit-specimen" data-id="' + U.attr(item.id) + '">' + BD.ICON.edit + '编辑档案</button>')
    });
  };

  /* ---------- 编辑 ---------- */
  function openSpecimenEditor(item) {
    var editing = item || {
      id: '', name: '', latin: '', category: '', group: '', family: '', habitat: '', features: '', note: '',
      iucn: '', protection: '', tags: [], date: U.today(), source: '', photoId: ''
    };
    var photoState = { photoId: editing.photoId || '', photoUrl: editing.photoUrl || '', newPhoto: null, cleared: false };
    var catOptions = ['昆虫', '海洋生物', '鸟类', '植物', '真菌', '化石', '其他'];
    BD.getState().specimens.forEach(function (spec) {
      var cat = String(spec.category || '').trim();
      if (cat && catOptions.indexOf(cat) < 0) catOptions.push(cat);
    });

    BD.modal.open({
      title: item ? '编辑标本档案' : '收录一份标本',
      kicker: 'NEW SPECIMEN',
      size: 'wide',
      body: [
        '<div class="bd-editor">',
        '  <div class="bd-editor__media">',
        kit.photoPanelHtml(editing),
        kit.wikiPanelHtml('例如：灯塔水母 / Turritopsis dohrnii'),
        '  </div>',
        '  <div class="bd-editor__fields">',
        '    <div class="bd-form bd-form--two">',
        kit.field('物种名 *', kit.input('name', editing.name, '中文名或常用名')),
        kit.field('学名', kit.input('latin', editing.latin, 'Turritopsis dohrnii')),
        kit.field('分类（书架）', '<input class="bd-input" data-field="category" list="bd-spec-cats" value="' + U.attr(editing.category || '') + '" placeholder="昆虫 / 海洋生物 / 植物…">' +
          '<datalist id="bd-spec-cats">' + catOptions.map(function (c) { return '<option value="' + U.attr(c) + '"></option>'; }).join('') + '</datalist>'),
        kit.field('类群（界门纲）', kit.input('group', editing.group, '刺胞动物门 · 水螅纲')),
        kit.field('科', kit.input('family', editing.family, '棒螅水母科')),
        '    </div>',
        '    <div class="bd-form bd-form--two">',
        kit.field('IUCN 红色名录', levelSelect('iucn', BD.IUCN_LEVELS, editing.iucn)),
        kit.field('野保等级', levelSelect('protection', BD.PROTECTION_LEVELS, editing.protection)),
        '    </div>',
        kit.field('栖息地', kit.textarea('habitat', editing.habitat, 2, '在哪里遇见它？潮间带、浅海、林下……')),
        kit.field('形态与特征', kit.textarea('features', editing.features, 4, '外形、颜色、习性，任何你注意到的细节')),
        kit.field('观察记录 / 备注', kit.textarea('note', editing.note, 3, '当时的天气、潮位、心情，或一句想记住的话')),
        '    <div class="bd-form bd-form--two">',
        kit.field('标签', kit.input('tags', (editing.tags || []).join('，'), '用逗号分隔，如：潮间带，水母')),
        kit.field('收录日期', '<input class="bd-input" type="date" data-field="date" value="' + U.attr(editing.date || U.today()) + '">'),
        '    </div>',
        kit.field('来源链接', kit.input('source', editing.source, 'https://…（可选）')),
        '  </div>',
        '</div>'
      ].join(''),
      footer: '<button class="bd-btn bd-btn--ghost" data-act="close-modal">先不记了</button>' +
        '<button class="bd-btn bd-btn--gold" data-act="save-specimen" data-id="' + U.attr(editing.id) + '">' + BD.ICON.check + '存入标本馆</button>'
    });

    var root = BD.modalRoot();
    root.__photoState = photoState;
    kit.bindPhoto(root, photoState);

    kit.bindWiki(root, {
      fill: function (result) {
        var nameField = root.querySelector('[data-field="name"]');
        var latinField = root.querySelector('[data-field="latin"]');
        var groupField = root.querySelector('[data-field="group"]');
        var familyField = root.querySelector('[data-field="family"]');
        var habitatField = root.querySelector('[data-field="habitat"]');
        var features = root.querySelector('[data-field="features"]');
        var source = root.querySelector('[data-field="source"]');
        if (nameField) nameField.value = result.title.replace(/\s*\(.*?\)\s*$/, '');
        if (latinField && !latinField.value.trim() && result.latin) latinField.value = result.latin;
        if (groupField && !groupField.value.trim() && result.group) groupField.value = result.group;
        if (familyField && !familyField.value.trim() && result.family) familyField.value = result.family;
        if (habitatField && !habitatField.value.trim() && result.habitat) habitatField.value = result.habitat;
        if (features) features.value = (features.value ? features.value + '\n' : '') + result.extract;
        if (source && !source.value.trim()) source.value = result.url;
        BD.toast('百度百科资料已填入，记得核对');
      },
      image: function (result) {
        if (!result.thumb) return;
        kit.fillPhotoFromWiki(root, photoState, result);
      }
    });

    var wikiInput = root.querySelector('[data-role="wiki-q"]');
    if (wikiInput) wikiInput.value = editing.latin || editing.name || '';
  }

  BD.on('new-specimen', function () { openSpecimenEditor(null); });
  BD.on('open-specimen', function (el) {
    BD.openSpecimenDetail(el.getAttribute('data-id'));
  });
  BD.on('edit-specimen', function (el) {
    var id = el.getAttribute('data-id');
    var item = BD.getState().specimens.filter(function (x) { return x.id === id; })[0];
    if (item) openSpecimenEditor(item);
  });

  BD.on('save-specimen', function (el) {
    var root = BD.modalRoot();
    if (!root) return;
    var name = kit.read(root, 'name');
    if (!name) { BD.toast('至少需要一个物种名'); return; }
    var st = BD.getState();
    var id = el.getAttribute('data-id');
    var existing = id ? st.specimens.filter(function (x) { return x.id === id; })[0] : null;

    var photoState = root.__photoState || { photoId: existing ? existing.photoId : '', photoUrl: existing ? existing.photoUrl : '', newPhoto: null, cleared: false };
    var photoId = existing ? (existing.photoId || '') : '';
    var photoUrl = existing ? (existing.photoUrl || '') : '';

    if (photoState.newPhoto) {
      if (photoId) BD.photos.remove(photoId);
      photoId = BD.photos.put(photoState.newPhoto);
      photoUrl = '';
    } else if (photoState.cleared) {
      if (photoId) BD.photos.remove(photoId);
      photoId = '';
      photoUrl = '';
    } else if (photoState.photoUrl && photoState.photoUrl !== photoUrl) {
      if (photoId) BD.photos.remove(photoId);
      photoId = '';
      photoUrl = photoState.photoUrl;
    }

    var record = {
      id: id || U.uid('sp'),
      name: name,
      latin: kit.read(root, 'latin'),
      category: kit.read(root, 'category'),
      iucn: kit.read(root, 'iucn'),
      protection: kit.read(root, 'protection'),
      group: kit.read(root, 'group'),
      family: kit.read(root, 'family'),
      habitat: kit.read(root, 'habitat'),
      features: kit.read(root, 'features'),
      note: kit.read(root, 'note'),
      tags: U.tags(kit.read(root, 'tags')),
      date: kit.read(root, 'date') || U.today(),
      source: kit.read(root, 'source'),
      photoId: photoId,
      photoUrl: photoUrl,
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (existing) {
      st.specimens = st.specimens.map(function (x) { return x.id === id ? record : x; });
    } else {
      st.specimens.unshift(record);
    }
    BD.markChanged();
    BD.saveState();
    BD.modal.close();
    BD.renderSpecimens();
    BD.renderHome();
    BD.toast(existing ? '档案已更新' : '标本已收录');
  });

  BD.on('delete-specimen', function (el) {
    var id = el.getAttribute('data-id');
    var st = BD.getState();
    var item = st.specimens.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    if (!window.confirm('把「' + (item.name || '这份标本') + '」移出档案？照片也会一起删除。')) return;
    if (item.photoId) BD.photos.remove(item.photoId);
    st.specimens = st.specimens.filter(function (x) { return x.id !== id; });
    BD.markChanged();
    BD.saveState();
    BD.modal.close();
    BD.renderSpecimens();
    BD.renderHome();
    BD.toast('已移出档案');
  });

  BD.on('open-link', function (el) {
    BD.openExternal(el.getAttribute('data-url'));
  });
})(window.Beidou = window.Beidou || {});


/* ===== 35-gacha.js ===== */
/* 北斗杂货铺 · 标本卡包：从现存标本里拆出 1–3 张收藏卡 */
(function (BD) {
  'use strict';

  var U = BD.util;
  var RARITY = { legend: '传说', rare: '稀有', common: '普通' };

  function pad(number) {
    var text = String(number);
    while (text.length < 3) text = '0' + text;
    return text;
  }

  function rarityOf(item) {
    if (!item) return 'common';
    var code = String(item.iucn || '').trim().toUpperCase();
    var protect = String(item.protection || '').trim();
    if (code === 'EX' || code === 'EW' || code === 'CR' || protect === '国家一级' || protect === 'CITES I') return 'legend';
    if (code === 'EN' || code === 'VU' || protect === '国家二级' || protect === 'CITES II' || protect === '三有') return 'rare';
    return 'common';
  }

  BD.rarityOfSpecimen = rarityOf;
  BD.rarityLabel = function (rarity) {
    return RARITY[rarity] || RARITY.common;
  };
  BD.specimenSerial = function (item) {
    var list = BD.getState().specimens || [];
    var index = list.indexOf(item);
    return index >= 0 ? pad(index + 1) : '—';
  };

  function packCount() {
    var roll = Math.random();
    if (roll < 0.5) return 1;
    if (roll < 0.82) return 2;
    return 3;
  }

  function pickSpecimens(count) {
    var pool = (BD.getState().specimens || []).slice();
    var picked = [];
    while (pool.length && picked.length < count) {
      picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    return picked;
  }

  function cardHtml(item) {
    var rarity = rarityOf(item);
    var serial = BD.specimenSerial(item);
    var label = BD.rarityLabel(rarity);
    return '<article class="bd-gacha-card bd-rarity--' + rarity + '" data-act="pack-view" data-id="' + U.attr(item.id) + '" tabindex="0" role="button" aria-label="查看 ' + U.attr(item.name || '标本') + '">' +
      '<div class="bd-gacha-card__photo">' +
      '<img src="' + U.attr(BD.photoSrc(item)) + '" alt="' + U.attr(item.name || '标本') + '">' +
      '<span class="bd-gacha-card__serial">NO.' + U.esc(serial) + '</span>' +
      '<span class="bd-gacha-card__rarity">' + U.esc(label) + '</span>' +
      '</div>' +
      '<div class="bd-gacha-card__body">' +
      '<p class="bd-gacha-card__cat">' + U.esc(item.category || '未分类') + '</p>' +
      '<h3>' + U.esc(item.name || '未命名标本') + '</h3>' +
      (item.latin ? '<p class="bd-gacha-card__latin">' + U.esc(item.latin) + '</p>' : '') +
      '<div class="bd-gacha-card__badges">' + BD.iucnBadge(item.iucn) + BD.protectionBadge(item.protection) + '</div>' +
      '<p class="bd-gacha-card__meta">' + U.esc(U.dateLabel(item.date || item.createdAt)) + '</p>' +
      '</div>' +
      '</article>';
  }

  BD.openPack = function (auto) {
    var list = BD.getState().specimens || [];
    if (!list.length) {
      BD.toast('标本馆还没有卡片，先收录一份标本');
      return;
    }
    var count = Math.min(packCount(), list.length);
    var picked = pickSpecimens(count);
    var body = [
      '<div class="bd-pack" data-role="pack">',
      '  <div class="bd-pack__stage">',
      '    <div class="bd-pack__glow" aria-hidden="true"></div>',
      '    <div class="bd-pack__pack" aria-hidden="true">',
      '      <span class="bd-pack__brand">BEIDOU CURIO</span>',
      '      <b>标本卡包</b>',
      '      <i>1 — 3 CARDS</i>',
      '      <span class="bd-pack__star">✦</span>',
      '      <small>点击下方拆开</small>',
      '    </div>',
      '    <div class="bd-pack__result" data-role="pack-result" hidden>',
      '      <p class="bd-pack__count" data-role="pack-count">拆出 ' + count + ' 张</p>',
      '      <div class="bd-pack__cards bd-pack__cards--' + count + '">' + picked.map(cardHtml).join('') + '</div>',
      '      <p class="bd-pack__hint">点开卡片可以查看完整档案。</p>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');
    BD.modal.open({
      title: '标本卡包',
      kicker: 'SPECIMEN CARD PACK',
      size: 'wide',
      body: body,
      footer: '<button class="bd-btn bd-btn--gold" data-act="pack-open" data-role="pack-open">' + BD.ICON.star + '拆开卡包</button>' +
        '<button class="bd-btn bd-btn--ghost" data-act="close-modal">合上</button>'
    });
    var root = BD.modalRoot();
    if (!root) return;
    root.__packOpened = false;
    if (auto) {
      setTimeout(function () {
        if (root.parentNode) BD.startPack(root);
      }, 220);
    }
  };

  BD.startPack = function (root) {
    root = root || BD.modalRoot();
    if (!root || root.__packOpened || root.__packStarting) return;
    var pack = root.querySelector('[data-role="pack"]');
    var result = root.querySelector('[data-role="pack-result"]');
    var button = root.querySelector('[data-role="pack-open"]');
    if (!pack || !result) return;
    root.__packStarting = true;
    pack.classList.add('is-opening');
    if (button) {
      button.disabled = true;
      button.innerHTML = BD.ICON.star + '拆包中…';
    }
    setTimeout(function () {
      if (!root.parentNode) return;
      pack.classList.add('is-opened');
      result.removeAttribute('hidden');
      result.classList.add('is-revealed');
      var cards = result.querySelectorAll('.bd-gacha-card');
      Array.prototype.forEach.call(cards, function (el, index) {
        setTimeout(function () {
          if (root.parentNode) el.classList.add('is-revealed');
        }, index * 190);
      });
      setTimeout(function () {
        if (!root.parentNode) return;
        root.__packOpened = true;
        root.__packStarting = false;
        if (button) {
          button.disabled = false;
          button.innerHTML = BD.ICON.star + '再拆一包';
        }
      }, 850);
    }, 900);
  };

  BD.on('open-pack', function () {
    BD.openPack(false);
  });

  BD.on('pack-open', function () {
    var root = BD.modalRoot();
    if (!root) return;
    if (root.__packOpened) {
      BD.openPack(true);
      return;
    }
    BD.startPack(root);
  });

  BD.on('pack-view', function (el) {
    var id = el.getAttribute('data-id');
    BD.modal.close();
    BD.openSpecimenDetail(id);
  });
})(window.Beidou = window.Beidou || {});


/* ===== 37-share.js ===== */
/* 北斗杂货铺 · 分享图：多选标本 / 塔罗，合成一张竖版海报 */
(function (BD) {
  'use strict';

  var U = BD.util;
  var selected = {};
  var tab = 'specimens';
  var building = false;

  function keyOf(type, id) {
    return type + ':' + id;
  }

  function cardById(id) {
    var deck = BD.TAROT || [];
    for (var i = 0; i < deck.length; i += 1) {
      if (deck[i].id === id) return deck[i];
    }
    return null;
  }

  function tarotEntry(id) {
    var st = BD.getState();
    return (st.tarot || {})[id] || {};
  }

  function candidatesOf(entry) {
    if (!entry) return [];
    if (Array.isArray(entry.candidates)) {
      return entry.candidates.filter(function (cand) { return cand && (cand.species || cand.reason); });
    }
    if (entry.species || entry.reason) return [{ species: entry.species || '', reason: entry.reason || '' }];
    return [];
  }

  function tarotPhoto(entry) {
    if (!entry) return '';
    if (entry.photoId && BD.photos.data[entry.photoId]) return BD.photos.data[entry.photoId];
    return entry.photoUrl || '';
  }

  function tarotHasContent(entry) {
    return !!(candidatesOf(entry).length || tarotPhoto(entry));
  }

  function tarotCards() {
    return (BD.TAROT || []).filter(function (card) {
      return String(card.id).indexOf('major-') === 0 || tarotHasContent(tarotEntry(card.id));
    });
  }

  function selectedCount() {
    return selectedItems().length;
  }

  function selectedItems() {
    var items = [];
    Object.keys(selected).forEach(function (key) {
      if (!selected[key]) return;
      var parts = key.split(':');
      var type = parts[0];
      var id = parts.slice(1).join(':');
      if (type === 'specimen') {
        var specimen = (BD.getState().specimens || []).filter(function (x) { return x.id === id; })[0];
        if (specimen) items.push(itemFromSpecimen(specimen));
      }
      if (type === 'tarot') {
        var card = cardById(id);
        if (card) items.push(itemFromTarot(card));
      }
    });
    return items;
  }

  function itemFromSpecimen(item) {
    var badges = [];
    if (item.iucn) badges.push(BD.levelLabel(BD.IUCN_LEVELS, item.iucn));
    if (item.protection) badges.push(BD.levelLabel(BD.PROTECTION_LEVELS, item.protection));
    return {
      type: 'specimen',
      id: item.id,
      title: item.name || '未命名标本',
      subtitle: item.latin || item.category || '标本',
      image: BD.photoSrc(item),
      badge: badges.join(' · '),
      serial: BD.specimenSerial ? BD.specimenSerial(item) : ''
    };
  }

  function itemFromTarot(card) {
    var entry = tarotEntry(card.id);
    var cands = candidatesOf(entry);
    var photo = tarotPhoto(entry);
    var art = photo ? '' : ((BD.TAROT_ART && BD.TAROT_ART[card.id]) || '');
    return {
      type: 'tarot',
      id: card.id,
      title: card.name,
      subtitle: card.en,
      image: photo || (art ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art) : ''),
      badge: cands.length ? cands.length + ' 个候选' : (photo ? '已配图' : '默认牌面'),
      serial: card.numeral,
      candidates: cands.map(function (cand) {
        return { species: cand.species || '未命名', reason: cand.reason || '' };
      })
    };
  }

  function pruneSelected() {
    var valid = {};
    (BD.getState().specimens || []).forEach(function (item) { valid['specimen:' + item.id] = true; });
    (BD.TAROT || []).forEach(function (card) { valid['tarot:' + card.id] = true; });
    Object.keys(selected).forEach(function (key) {
      if (!valid[key]) delete selected[key];
    });
  }

  function updateStatus() {
    var root = BD.modalRoot();
    if (!root) return;
    var count = selectedCount();
    var countEl = root.querySelector('[data-role="share-count"]');
    if (countEl) countEl.textContent = count + ' / 9';
    var button = root.querySelector('[data-role="share-generate"]');
    if (button && !building) {
      button.disabled = count === 0;
      button.innerHTML = BD.ICON.image + '生成分享图' + (count ? '（' + count + '）' : '');
    }
  }

  function itemHtml(item, type) {
    var key = keyOf(type, item.id);
    var on = !!selected[key];
    var body = '';
    if (type === 'specimen') {
      body = '<span class="bd-share-item__pic"><img src="' + U.attr(item.image) + '" alt=""><span class="bd-share-item__check">✓</span></span>' +
        '<b>' + U.esc(item.title) + '</b>' +
        '<i>NO.' + U.esc(item.serial || '—') + ' · 标本</i>';
    } else {
      var image = item.image
        ? '<img src="' + U.attr(item.image) + '" alt="">'
        : '<span class="bd-share-item__blank">' + U.esc(item.serial) + '</span>';
      var cands = item.candidates || [];
      var candHtml = cands.length
        ? '<span class="bd-share-cands">' + cands.map(function (cand) {
          return '<span class="bd-share-cand"><em>' + U.esc(cand.species) + '</em>' +
            (cand.reason ? '<span>' + U.esc(cand.reason) + '</span>' : '') + '</span>';
        }).join('') + '</span>'
        : '<span class="bd-share-empty-cand">还没有填写候选物种</span>';
      body = '<span class="bd-share-item__pic">' + image + '<span class="bd-share-item__check">✓</span></span>' +
        '<span class="bd-share-item__info"><b>' + U.esc(item.title) + '</b>' +
        '<i>' + U.esc(item.badge) + '</i>' + candHtml + '</span>';
    }
    return '<button type="button" class="bd-share-item' + (type === 'tarot' ? ' bd-share-item--tarot' : '') + (on ? ' is-on' : '') + '" data-act="share-toggle" data-type="' + U.attr(type) + '" data-id="' + U.attr(item.id) + '">' + body + '</button>';
  }

  function renderGrid() {
    var root = BD.modalRoot();
    if (!root) return;
    var grid = root.querySelector('[data-role="share-grid"]');
    if (!grid) return;
    grid.className = 'bd-share__grid' + (tab === 'tarot' ? ' bd-share__grid--tarot' : '');
    var specimens = (BD.getState().specimens || []).slice();
    var cards = tarotCards();
    var tabs = root.querySelectorAll('[data-act="share-tab"]');
    Array.prototype.forEach.call(tabs, function (btn) {
      var active = btn.getAttribute('data-tab') === tab;
      btn.className = 'bd-share-tab' + (active ? ' is-on' : '');
    });
    var specCount = root.querySelector('[data-role="share-specimen-count"]');
    var tarotCount = root.querySelector('[data-role="share-tarot-count"]');
    if (specCount) specCount.textContent = specimens.length;
    if (tarotCount) tarotCount.textContent = cards.length;

    if (tab === 'specimens') {
      grid.innerHTML = specimens.length
        ? specimens.map(function (item) { return itemHtml(itemFromSpecimen(item), 'specimen'); }).join('')
        : '<p class="bd-hint bd-share__empty">标本馆还没有可分享的卡片。</p>';
    } else {
      grid.innerHTML = cards.length
        ? cards.map(function (card) { return itemHtml(itemFromTarot(card), 'tarot'); }).join('')
        : '<p class="bd-hint bd-share__empty">设计室还没有填写候选或配图的塔罗牌。</p>';
    }
    updateStatus();
  }

  BD.openShare = function () {
    pruneSelected();
    var body = [
      '<div class="bd-share">',
      '  <div class="bd-share__head">',
      '    <div><p class="bd-kicker">MAKE A SHARE CARD</p><h3>选几份标本或塔罗牌</h3><p class="bd-hint">最多 9 张，拼成一张竖版分享图。</p></div>',
      '    <span class="bd-share__count" data-role="share-count">0 / 9</span>',
      '  </div>',
      '  <div class="bd-share__tabs">',
      '    <button type="button" class="bd-share-tab is-on" data-act="share-tab" data-tab="specimens">标本<span data-role="share-specimen-count">0</span></button>',
      '    <button type="button" class="bd-share-tab" data-act="share-tab" data-tab="tarot">塔罗<span data-role="share-tarot-count">0</span></button>',
      '  </div>',
      '  <div class="bd-share__grid" data-role="share-grid"></div>',
      '</div>'
    ].join('');
    BD.modal.open({
      title: '分享图',
      kicker: 'SHARE CARD',
      size: 'wide',
      body: body,
      footer: '<button class="bd-btn bd-btn--gold" data-act="share-generate" data-role="share-generate" disabled>' + BD.ICON.image + '生成分享图</button>' +
        '<button class="bd-btn bd-btn--ghost" data-act="close-modal">合上</button>'
    });
    renderGrid();
  };

  BD.on('open-share', function () {
    BD.openShare();
  });

  BD.on('share-tab', function (el) {
    tab = el.getAttribute('data-tab') === 'tarot' ? 'tarot' : 'specimens';
    renderGrid();
  });

  BD.on('share-toggle', function (el) {
    var type = el.getAttribute('data-type');
    var id = el.getAttribute('data-id');
    var key = keyOf(type, id);
    if (selected[key]) {
      delete selected[key];
      el.classList.remove('is-on');
    } else {
      if (selectedCount() >= 9) {
        BD.toast('最多选 9 张');
        return;
      }
      selected[key] = true;
      el.classList.add('is-on');
    }
    updateStatus();
  });

  BD.on('share-generate', function () {
    if (building) return;
    var items = selectedItems();
    if (!items.length) return;
    var root = BD.modalRoot();
    var button = root && root.querySelector('[data-role="share-generate"]');
    building = true;
    if (button) {
      button.disabled = true;
      button.innerHTML = BD.ICON.star + '正在拼图…';
    }
    BD.buildShareImage(items, function (dataUrl) {
      building = false;
      if (!dataUrl) {
        BD.toast('图片生成失败，换一批试试');
        updateStatus();
        return;
      }
      BD.shareData = dataUrl;
      BD.shareItems = items;
      BD.openSharePreview(dataUrl, items);
    }, function () {
      building = false;
      BD.toast('图片生成失败，换一批试试');
      updateStatus();
    });
  });

  BD.openSharePreview = function (dataUrl, items) {
    var notes = (items || []).filter(function (item) {
      return item.type === 'tarot' && item.candidates && item.candidates.length;
    });
    var notesHtml = notes.length
      ? '<div class="bd-share-notes">' + notes.map(function (item) {
        return '<div class="bd-share-note"><b>' + U.esc(item.title) + '</b>' +
          item.candidates.map(function (cand) {
            return '<p><em>' + U.esc(cand.species) + '</em>' + (cand.reason ? '<span>' + U.esc(cand.reason) + '</span>' : '') + '</p>';
          }).join('') + '</div>';
      }).join('') + '</div>'
      : '';
    var body = [
      '<div class="bd-share-preview">',
      '  <img src="' + U.attr(dataUrl) + '" alt="北斗杂货铺分享图">',
      '  <p class="bd-hint">长按图片保存，或点下方按钮。' + (items ? ' 共 ' + items.length + ' 张。' : '') + '</p>',
      notesHtml,
      '</div>'
    ].join('');
    BD.modal.open({
      title: '分享图已生成',
      kicker: 'SHARE CARD',
      size: 'wide',
      body: body,
      footer: '<button class="bd-btn bd-btn--ghost" data-act="share-back">重新选择</button>' +
        '<button class="bd-btn bd-btn--ghost" data-act="share-send">' + BD.ICON.share + '分享</button>' +
        '<button class="bd-btn bd-btn--gold" data-act="share-save">' + BD.ICON.download + '保存图片</button>'
    });
  };

  BD.on('share-back', function () {
    BD.openShare();
  });

  BD.on('share-save', function () {
    if (BD.shareData && BD.shareImage) BD.shareImage(BD.shareData, 'beidou-share.png', 'save');
  });

  BD.on('share-send', function () {
    if (BD.shareData && BD.shareImage) BD.shareImage(BD.shareData, 'beidou-share.png', 'share');
  });

  /* ---------- Canvas 合成 ---------- */
  function roundRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      if (!src) { resolve(null); return; }
      var img = new Image();
      if (/^https?:\/\//i.test(src)) img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function drawCover(ctx, img, x, y, w, h) {
    if (!img || !img.width || !img.height) return;
    var scale = Math.max(w / img.width, h / img.height);
    var dw = img.width * scale;
    var dh = img.height * scale;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  function stars(ctx, width, height) {
    var seed = 20261204;
    function random() {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    }
    for (var i = 0; i < 90; i += 1) {
      var x = random() * width;
      var y = random() * height;
      var r = random() * 1.6 + 0.4;
      ctx.globalAlpha = random() * 0.55 + 0.15;
      ctx.fillStyle = '#ffe6a3';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function wrapText(ctx, text, maxWidth) {
    var chars = String(text || '').split('');
    var lines = [];
    var line = '';
    chars.forEach(function (ch) {
      if (ch === '\n') {
        lines.push(line);
        line = '';
        return;
      }
      var test = line + ch;
      if (line && ctx.measureText(test).width > maxWidth) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    });
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }

  BD.buildShareImage = function (items, done, fail) {
    var W = 1080;
    var cols = items.length === 1 ? 1 : (items.length <= 4 ? 2 : 3);
    var rows = Math.ceil(items.length / cols);
    var gap = 22;
    var cellW = cols === 1 ? 520 : (cols === 2 ? 440 : 290);
    var imageH = cols === 1 ? 620 : (cols === 2 ? 420 : 270);
    var captionH = 86;
    var cardH = imageH + captionH;
    var gridH = rows * cardH + (rows - 1) * gap;

    var notes = items.filter(function (item) {
      return item.type === 'tarot' && item.candidates && item.candidates.length;
    });
    var noteLines = [];
    if (notes.length) {
      var measure = document.createElement('canvas').getContext('2d');
      if (measure) measure.font = '15px -apple-system, "Helvetica Neue", sans-serif';
      notes.forEach(function (note) {
        noteLines.push({ kind: 'title', text: note.title + ' · ' + note.candidates.length + ' 个候选' });
        note.candidates.forEach(function (cand) {
          var text = (cand.species || '未命名') + (cand.reason ? '：' + cand.reason : '');
          wrapText(measure, text, W - 128).forEach(function (line) {
            noteLines.push({ kind: 'text', text: line });
          });
        });
      });
    }
    var notesH = notes.length ? 34 + noteLines.reduce(function (sum, line) {
      return sum + (line.kind === 'title' ? 30 : 22);
    }, 0) : 0;
    var H = Math.max(1440, 220 + gridH + (notes.length ? 60 : 0) + notesH + 100);

    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    if (!ctx) {
      if (fail) fail();
      return;
    }
    var day = BD.getTheme && BD.getTheme() === 'day';
    var base = day ? '#1b3b46' : '#040e18';
    var mid = day ? '#2b4b52' : '#061a2a';
    var accent = day ? '#f0c06a' : '#d8b46a';
    var cream = '#fff4e2';

    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, base);
    bg.addColorStop(0.55, mid);
    bg.addColorStop(1, day ? '#10262e' : '#04121e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (day) {
      var sun = ctx.createRadialGradient(860, 120, 20, 860, 120, 420);
      sun.addColorStop(0, 'rgba(255, 214, 140, 0.45)');
      sun.addColorStop(0.5, 'rgba(255, 190, 110, 0.12)');
      sun.addColorStop(1, 'rgba(255, 190, 110, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, W, 600);
    } else {
      stars(ctx, W, H);
    }

    ctx.fillStyle = cream;
    ctx.font = '600 58px "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif';
    ctx.fillText('北斗杂货铺', 64, 126);
    ctx.fillStyle = 'rgba(255, 244, 226, 0.55)';
    ctx.font = '18px -apple-system, "Helvetica Neue", sans-serif';
    ctx.fillText('标本与塔罗 · 分享卡', 66, 164);
    ctx.textAlign = 'right';
    var today = new Date();
    var dateText = today.getFullYear() + '.' + String(today.getMonth() + 1).padStart(2, '0') + '.' + String(today.getDate()).padStart(2, '0');
    ctx.fillText(dateText, W - 64, 130);
    ctx.textAlign = 'left';

    ctx.strokeStyle = 'rgba(216, 180, 106, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(64, 190);
    ctx.lineTo(W - 64, 190);
    ctx.stroke();

    var areaTop = 220;
    var areaBottom = H - 100;
    var startY = notes.length ? areaTop : areaTop + Math.max(0, (areaBottom - areaTop - gridH) / 2);
    var totalW = cols * cellW + (cols - 1) * gap;
    var startX = (W - totalW) / 2;

    Promise.all(items.map(function (item) { return loadImage(item.image); })).then(function (images) {
      items.forEach(function (item, index) {
        var col = index % cols;
        var row = Math.floor(index / cols);
        var x = startX + col * (cellW + gap);
        var y = startY + row * (cardH + gap);
        var image = images[index];

        ctx.save();
        roundRect(ctx, x, y, cellW, cardH, 16);
        ctx.clip();
        var cardBg = ctx.createLinearGradient(x, y, x, y + cardH);
        cardBg.addColorStop(0, 'rgba(14, 43, 54, 0.92)');
        cardBg.addColorStop(1, 'rgba(5, 17, 24, 0.96)');
        ctx.fillStyle = cardBg;
        ctx.fillRect(x, y, cellW, cardH);

        ctx.save();
        roundRect(ctx, x, y, cellW, imageH, 16);
        ctx.clip();
        if (image) {
          drawCover(ctx, image, x, y, cellW, imageH);
        } else {
          var fallback = ctx.createLinearGradient(x, y, x + cellW, y + imageH);
          fallback.addColorStop(0, '#12313a');
          fallback.addColorStop(1, '#07151d');
          ctx.fillStyle = fallback;
          ctx.fillRect(x, y, cellW, imageH);
          ctx.fillStyle = accent;
          ctx.font = '34px "Songti SC", "STSong", serif';
          ctx.textAlign = 'center';
          ctx.fillText(item.type === 'tarot' ? '✦' : '待收录', x + cellW / 2, y + imageH / 2);
          ctx.textAlign = 'left';
        }
        ctx.restore();

        var bottom = ctx.createLinearGradient(x, y + imageH - 90, x, y + imageH);
        bottom.addColorStop(0, 'rgba(4, 12, 18, 0)');
        bottom.addColorStop(1, 'rgba(4, 12, 18, 0.82)');
        ctx.fillStyle = bottom;
        ctx.fillRect(x, y + imageH - 90, cellW, 90);

        ctx.fillStyle = 'rgba(5, 17, 24, 0.96)';
        ctx.fillRect(x, y + imageH, cellW, captionH);
        ctx.fillStyle = cream;
        ctx.font = '600 24px "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif';
        ctx.fillText(item.title, x + 14, y + imageH + 34, cellW - 28);
        ctx.fillStyle = 'rgba(255, 244, 226, 0.5)';
        ctx.font = '12px -apple-system, "Helvetica Neue", sans-serif';
        ctx.fillText(item.subtitle || '', x + 14, y + imageH + 55, cellW - 28);
        if (item.badge) {
          ctx.fillStyle = accent;
          ctx.font = '11px -apple-system, "Helvetica Neue", sans-serif';
          ctx.fillText(item.badge, x + 14, y + imageH + 74, cellW - 28);
        }
        ctx.restore();

        ctx.strokeStyle = 'rgba(216, 180, 106, 0.45)';
        ctx.lineWidth = 1.4;
        roundRect(ctx, x + 0.7, y + 0.7, cellW - 1.4, cardH - 1.4, 16);
        ctx.stroke();
      });

      if (notes.length) {
        var noteY = 220 + gridH + 60;
        ctx.fillStyle = accent;
        ctx.font = '600 24px "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif';
        ctx.fillText('塔罗候选', 64, noteY);
        var lineY = noteY + 34;
        noteLines.forEach(function (line) {
          if (line.kind === 'title') {
            ctx.fillStyle = cream;
            ctx.font = '600 18px "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif';
            ctx.fillText(line.text, 64, lineY);
            lineY += 30;
          } else {
            ctx.fillStyle = 'rgba(255, 244, 226, 0.66)';
            ctx.font = '15px -apple-system, "Helvetica Neue", sans-serif';
            ctx.fillText(line.text, 64, lineY);
            lineY += 22;
          }
        });
      }

      ctx.fillStyle = 'rgba(255, 244, 226, 0.38)';
      ctx.font = '15px -apple-system, "Helvetica Neue", sans-serif';
      ctx.fillText('bigdipper · 北斗杂货铺', 64, H - 54);
      ctx.textAlign = 'right';
      ctx.fillText('MADE OF SPECIMENS & TAROT', W - 64, H - 54);
      ctx.textAlign = 'left';

      try {
        if (done) done(canvas.toDataURL('image/png'));
      } catch (err) {
        if (fail) fail(err);
      }
    });
  };
})(window.Beidou = window.Beidou || {});


/* ===== 40-study.js ===== */
/* 北斗杂货铺 · 书房：科普与绘画教程 */
(function (BD) {
  'use strict';

  var U = BD.util;
  var kit = BD.kit;
  var filterState = { q: '', category: '' };

  var BASE_CATEGORIES = ['科普', '绘画教程', '读书笔记'];

  function categoriesOf(list) {
    var out = BASE_CATEGORIES.slice();
    list.forEach(function (item) {
      var cat = String(item.category || '').trim();
      if (cat && out.indexOf(cat) < 0) out.push(cat);
    });
    return out;
  }

  function matches(item, q, category) {
    var cat = String(item.category || '').trim() || '未分类';
    if (category && cat !== category) return false;
    if (!q) return true;
    var haystack = [item.title, item.category, item.intro, item.content, (item.tags || []).join(' ')].join(' ').toLowerCase();
    return haystack.indexOf(q.toLowerCase()) >= 0;
  }

  function readMinutes(text) {
    var length = String(text || '').replace(/\s/g, '').length;
    return Math.max(1, Math.round(length / 320));
  }

  function attachSrc(att) {
    if (!att) return '';
    if (att.dataUrl) return att.dataUrl;
    if (att.refId && BD.photos.data[att.refId]) return BD.photos.data[att.refId];
    return att.url || '';
  }

  function attachSize(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function readAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error || new Error('read-failed')); };
      reader.readAsDataURL(file);
    });
  }

  function attachmentListHtml(list, options) {
    var opts = options || {};
    return (list || []).map(function (att, index) {
      var src = attachSrc(att);
      var thumb = att.kind === 'image' && src
        ? '<span class="bd-attach-thumb"><img src="' + U.attr(src) + '" alt=""></span>'
        : '<span class="bd-attach-thumb bd-attach-thumb--file">' + (att.kind === 'image' ? BD.ICON.image : BD.ICON.book) + '</span>';
      return '<div class="bd-attach-item" data-index="' + index + '">' +
        thumb +
        '<span class="bd-attach-meta"><b>' + U.esc(att.name || '未命名文件') + '</b>' +
        '<i>' + U.esc(att.kind === 'image' ? '图片' : '文件') + (att.size ? ' · ' + attachSize(att.size) : '') + '</i></span>' +
        (opts.remove ? '<button type="button" class="bd-mini bd-attach-remove" data-remove-index="' + index + '">移除</button>' : '') +
        (opts.open ? '<button type="button" class="bd-mini bd-attach-open" data-act="open-book-attach" data-index="' + index + '"' +
          (opts.bookId ? ' data-book="' + U.attr(opts.bookId) + '"' : '') + '>' + (att.kind === 'image' ? '放大' : '打开') + '</button>' : '') +
        '</div>';
    }).join('');
  }

  BD.renderStudy = function () {
    var section = BD.root && BD.root.querySelector('[data-view="study"]');
    if (!section) return;
    var st = BD.getState();
    var ro = !!(BD.readOnly && BD.readOnly());
    var list = st.books.slice().sort(function (a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
    var cats = categoriesOf(list);
    var shown = list.filter(function (item) { return matches(item, filterState.q, filterState.category); });
    var categoryShelf = BD.categoryShelf({
      items: list,
      active: filterState.category,
      action: 'study-cat',
      label: '书房分类'
    });

    var rows = shown.map(function (item) {
      return '<article class="bd-shelfbook" data-act="open-book" data-id="' + U.attr(item.id) + '" tabindex="0" role="button" aria-label="翻开 ' + U.attr(item.title) + '">' +
        '<div class="bd-shelfbook__cover">' + BD.coverHtml(item) + '</div>' +
        '<div class="bd-shelfbook__body">' +
        '<p class="bd-shelfbook__cat">' + U.esc(item.category || '未分类') + '</p>' +
        '<h3 class="bd-shelfbook__title">' + U.esc(item.title || '无题') + '</h3>' +
        '<p class="bd-shelfbook__intro">' + U.esc(U.clampText(item.intro || item.content, 96)) + '</p>' +
        '<div class="bd-card__tags">' + BD.tagHtml(item.tags, 3) + '</div>' +
        '<p class="bd-card__meta"><time>' + U.esc(U.dateLabel(item.createdAt)) + '</time><span>' + readMinutes(item.content) + ' 分钟阅读</span></p>' +
        '</div></article>';
    }).join('');

    section.innerHTML = [
      '<div class="bd-section">',
      '  <header class="bd-section__head">',
      '    <div class="bd-section__intro">',
      '      <p class="bd-kicker"><span></span>READING ROOM<span></span></p>',
      '      <h1 class="bd-page-title">书房<span class="bd-page-title__count">' + list.length + '</span></h1>',
      '      <p class="bd-page-desc">科普与绘画教程各占一架。可以贴封面、写步骤，也可以只留一页潦草的读书笔记。</p>',
      '    </div>',
      ro ? '' : '    <button class="bd-btn bd-btn--gold" data-act="new-book">' + BD.ICON.plus + '放一本书进来</button>',
      '  </header>',
      categoryShelf,
      '  <div class="bd-toolbar">',
      '    <div class="bd-search-inline">',
      '      <span class="bd-searchbox__icon">' + BD.ICON.search + '</span>',
      '      <input class="bd-input" data-role="study-filter" value="' + U.attr(filterState.q) + '" placeholder="按标题、分类或正文查找…" aria-label="筛选书房">',
      '    </div>',
      '  </div>',
      '  <div class="bd-shelfbooks">',
      rows || BD.emptyHtml('书房还空着', ro ? '站长还没有放上书。' : '写一篇科普，或画一张教程的分镜，把第一本册子放上架。', ro ? '' : '写第一本', 'new-book'),
      '  </div>',
      '</div>'
    ].join('\n');
  };

  BD.on('study-cat', function (el) {
    filterState.category = el.getAttribute('data-cat') || '';
    BD.renderStudy();
  });

  BD.on('open-book-attach', function (el) {
    var bookId = el.getAttribute('data-book');
    var index = parseInt(el.getAttribute('data-index'), 10);
    var book = BD.getState().books.filter(function (x) { return x.id === bookId; })[0];
    if (!book) return;
    var att = (book.attachments || [])[index];
    if (!att) return;
    var src = attachSrc(att);
    if (!src) { BD.toast('这个文件只存在线上，刷新后再试'); return; }
    if (att.kind === 'image') {
      BD.openImageLightbox(src, att.name || book.title, false);
    } else {
      BD.openAttachment(att);
    }
  });

  BD.filterStudy = function (value) {
    filterState.q = String(value || '');
    BD.renderStudy();
    var input = BD.root.querySelector('[data-role="study-filter"]');
    if (input && input.value !== filterState.q) input.value = filterState.q;
  };

  BD.openBookDetail = function (id) {
    var item = BD.getState().books.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    var source = U.safeUrl(item.source);
    BD.modal.open({
      title: item.title || '无题',
      kicker: (item.category || '书房') + ' · ' + U.dateLabel(item.createdAt),
      size: 'wide',
      body: [
        '<div class="bd-reader">',
        '  <div class="bd-reader__cover">' + BD.coverHtml(item) + '</div>',
        '  <article class="bd-reader__body">',
        item.intro ? '<p class="bd-reader__intro">' + U.esc(item.intro) + '</p>' : '',
        '<div class="bd-richtext">' + (U.richText(item.content) || '<p class="bd-placeholder-text">这一页还是空的。</p>') + '</div>',
        item.tags && item.tags.length ? '<div class="bd-card__tags">' + BD.tagHtml(item.tags, 20) + '</div>' : '',
        source ? '<p class="bd-source">参考资料：<button class="bd-link" data-act="open-link" data-url="' + U.attr(source) + '">' + U.esc(source.replace(/^https?:\/\//, '')) + '</button></p>' : '',
        item.attachments && item.attachments.length
          ? '<div class="bd-attach-view"><h4>照片与文件</h4>' + attachmentListHtml(item.attachments, { open: true, bookId: item.id }) + '</div>'
          : '',
        '  </article>',
        '</div>'
      ].join(''),
      footer: (BD.readOnly && BD.readOnly()
        ? '<button class="bd-btn bd-btn--gold" data-act="close-modal">合上</button>'
        : '<button class="bd-btn bd-btn--danger-ghost" data-act="delete-book" data-id="' + U.attr(item.id) + '">' + BD.ICON.trash + '撤下这本</button>' +
          '<span class="bd-spacer"></span>' +
          '<button class="bd-btn bd-btn--ghost" data-act="close-modal">合上</button>' +
          '<button class="bd-btn bd-btn--gold" data-act="edit-book" data-id="' + U.attr(item.id) + '">' + BD.ICON.edit + '编辑</button>')
    });
  };

  function openBookEditor(item) {
    var editing = item || {
      id: '', title: '', category: '科普', intro: '', content: '', tags: [], source: '', photoId: '', photoUrl: ''
    };
    var photoState = { photoId: editing.photoId || '', photoUrl: editing.photoUrl || '', newPhoto: null, cleared: false };
    var catOptions = categoriesOf(BD.getState().books);
    var attachments = (editing.attachments || []).map(function (att) { return Object.assign({}, att); });
    var removedRefIds = [];

    BD.modal.open({
      title: item ? '编辑册子' : '放一本书进书房',
      kicker: item ? 'EDIT' : 'NEW VOLUME',
      size: 'wide',
      body: [
        '<div class="bd-editor">',
        '  <div class="bd-editor__media">',
        kit.photoPanelHtml(editing, '封面可以是一张画、一页手稿，或者留空，让它保持「待收录」的样子。'),
        kit.wikiPanelHtml('科学名词或主题，例如：潮间带 / 水彩'),
        '  </div>',
        '  <div class="bd-editor__fields">',
        '    <div class="bd-form bd-form--two">',
        kit.field('标题 *', kit.input('title', editing.title, '给这本册子起个名字')),
        kit.field('分类', '<input class="bd-input" data-field="category" list="bd-cat-list" value="' + U.attr(editing.category) + '" placeholder="科普 / 绘画教程">' +
          '<datalist id="bd-cat-list">' + catOptions.map(function (c) { return '<option value="' + U.attr(c) + '"></option>'; }).join('') + '</datalist>'),
        '    </div>',
        kit.field('简介', kit.textarea('intro', editing.intro, 2, '一两句话，告诉未来的自己这本写了什么')),
        kit.field('正文', kit.textarea('content', editing.content, 12, '支持简单 Markdown：## 小标题、- 列表、1. 步骤、**重点**')),
        '    <div class="bd-attach-editor">',
        '      <div class="bd-attach-editor__head"><h3>照片和文件</h3>' +
        '<label class="bd-btn bd-btn--small bd-btn--ghost bd-btn--file">' + BD.ICON.upload + '添加照片/文件<input class="bd-fileinput" type="file" multiple accept="image/*,.pdf,.doc,.docx,.txt,.md,.zip,.ppt,.pptx,.xls,.xlsx" data-role="attach-input"></label></div>',
        '      <div class="bd-attach-list" data-role="attach-list"></div>',
        '      <p class="bd-hint">可以放过程照片、PDF 笔记、参考图；单个文件建议 15MB 以内。</p>',
        '    </div>',
        '    <div class="bd-form bd-form--two">',
        kit.field('标签', kit.input('tags', (editing.tags || []).join('，'), '用逗号分隔')),
        kit.field('参考资料链接', kit.input('source', editing.source, 'https://…（可选）')),
        '    </div>',
        '  </div>',
        '</div>'
      ].join(''),
      footer: '<button class="bd-btn bd-btn--ghost" data-act="close-modal">先不写</button>' +
        '<button class="bd-btn bd-btn--gold" data-act="save-book" data-id="' + U.attr(editing.id) + '">' + BD.ICON.check + '放上书架</button>'
    });

    var root = BD.modalRoot();
    root.__photoState = photoState;
    kit.bindPhoto(root, photoState);
    kit.bindWiki(root, {
      fill: function (result) {
        var intro = root.querySelector('[data-field="intro"]');
        var content = root.querySelector('[data-field="content"]');
        var source = root.querySelector('[data-field="source"]');
        if (intro && !intro.value.trim()) intro.value = U.clampText(result.extract, 120);
        if (content) content.value = (content.value ? content.value + '\n\n' : '') + '## ' + result.title + '\n' + result.extract;
        if (source && !source.value.trim()) source.value = result.url;
        BD.toast('参考资料已填入');
      },
      image: function (result) {
        if (result.thumb) kit.fillPhotoFromWiki(root, photoState, result);
      }
    });
    var wikiInput = root.querySelector('[data-role="wiki-q"]');
    if (wikiInput) wikiInput.value = editing.title || '';

    var attachList = root.querySelector('[data-role="attach-list"]');
    var attachInput = root.querySelector('[data-role="attach-input"]');
    function renderAttach() {
      if (!attachList) return;
      attachList.innerHTML = attachments.length
        ? attachmentListHtml(attachments, { remove: true })
        : '<p class="bd-hint">还没有附件，可以添加照片、PDF 或文档。</p>';
    }
    renderAttach();
    root.__attachments = attachments;
    root.__removedRefIds = removedRefIds;

    if (attachList) {
      attachList.addEventListener('click', function (event) {
        var button = event.target.closest('[data-remove-index]');
        if (!button) return;
        var index = parseInt(button.getAttribute('data-remove-index'), 10);
        var att = attachments[index];
        if (!att) return;
        if (att.refId && !att.isNew) removedRefIds.push(att.refId);
        attachments.splice(index, 1);
        renderAttach();
      });
    }

    if (attachInput) {
      attachInput.addEventListener('change', function () {
        var files = Array.prototype.slice.call(attachInput.files || []);
        attachInput.value = '';
        var chain = Promise.resolve();
        files.forEach(function (file) {
          chain = chain.then(function () {
            if (/^image\//i.test(file.type || '')) {
              return BD.image.fromFile(file).then(function (dataUrl) {
                attachments.push({
                  id: U.uid('at'), name: file.name || '照片', mime: 'image/jpeg',
                  size: file.size, kind: 'image', dataUrl: dataUrl, isNew: true
                });
              }).catch(function () {
                BD.toast('图片读不出来：' + file.name);
              });
            }
            if (file.size > 15 * 1024 * 1024) {
              BD.toast('文件超过 15MB：' + file.name);
              return;
            }
            return readAsDataUrl(file).then(function (dataUrl) {
              attachments.push({
                id: U.uid('at'), name: file.name || '文件', mime: file.type || 'application/octet-stream',
                size: file.size, kind: 'file', dataUrl: dataUrl, isNew: true
              });
            }).catch(function () {
              BD.toast('文件读取失败：' + file.name);
            });
          });
        });
        chain.then(renderAttach);
      });
    }
  }

  BD.on('new-book', function () { openBookEditor(null); });
  BD.on('open-book', function (el) {
    BD.openBookDetail(el.getAttribute('data-id'));
  });
  BD.on('edit-book', function (el) {
    var id = el.getAttribute('data-id');
    var item = BD.getState().books.filter(function (x) { return x.id === id; })[0];
    if (item) openBookEditor(item);
  });

  BD.on('save-book', function (el) {
    var root = BD.modalRoot();
    if (!root) return;
    var title = kit.read(root, 'title');
    if (!title) { BD.toast('先给它一个标题'); return; }
    var st = BD.getState();
    var id = el.getAttribute('data-id');
    var existing = id ? st.books.filter(function (x) { return x.id === id; })[0] : null;
    var photoState = root.__photoState || { newPhoto: null, cleared: false, photoUrl: '' };
    var photoId = existing ? (existing.photoId || '') : '';
    var photoUrl = existing ? (existing.photoUrl || '') : '';

    if (photoState.newPhoto) {
      if (photoId) BD.photos.remove(photoId);
      photoId = BD.photos.put(photoState.newPhoto);
      photoUrl = '';
    } else if (photoState.cleared) {
      if (photoId) BD.photos.remove(photoId);
      photoId = '';
      photoUrl = '';
    } else if (photoState.photoUrl && photoState.photoUrl !== photoUrl) {
      if (photoId) BD.photos.remove(photoId);
      photoId = '';
      photoUrl = photoState.photoUrl;
    }

    var recordAttachments = (root.__attachments || []).map(function (att) {
      if (att.isNew && att.dataUrl) {
        return {
          id: att.id, name: att.name, mime: att.mime, size: att.size, kind: att.kind,
          refId: BD.photos.put(att.dataUrl), url: ''
        };
      }
      return {
        id: att.id, name: att.name, mime: att.mime, size: att.size, kind: att.kind,
        refId: att.refId || '', url: att.url || ''
      };
    });
    (root.__removedRefIds || []).forEach(function (refId) { BD.photos.remove(refId); });

    var record = {
      id: id || U.uid('bk'),
      title: title,
      category: kit.read(root, 'category') || '科普',
      intro: kit.read(root, 'intro'),
      content: kit.read(root, 'content'),
      tags: U.tags(kit.read(root, 'tags')),
      source: kit.read(root, 'source'),
      attachments: recordAttachments,
      photoId: photoId,
      photoUrl: photoUrl,
      createdAt: existing ? existing.createdAt : new Date().toISOString()
    };

    if (existing) {
      st.books = st.books.map(function (x) { return x.id === id ? record : x; });
    } else {
      st.books.unshift(record);
    }
    BD.markChanged();
    BD.saveState();
    BD.modal.close();
    BD.renderStudy();
    BD.renderHome();
    BD.toast(existing ? '册子已更新' : '已放上书架');
  });

  BD.on('delete-book', function (el) {
    var id = el.getAttribute('data-id');
    var st = BD.getState();
    var item = st.books.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    if (!window.confirm('把「' + (item.title || '这本册子') + '」从书房撤下？')) return;
    if (item.photoId) BD.photos.remove(item.photoId);
    (item.attachments || []).forEach(function (att) {
      if (att.refId) BD.photos.remove(att.refId);
    });
    st.books = st.books.filter(function (x) { return x.id !== id; });
    BD.markChanged();
    BD.saveState();
    BD.modal.close();
    BD.renderStudy();
    BD.renderHome();
    BD.toast('已撤下');
  });
})(window.Beidou = window.Beidou || {});


/* ===== 50-shelf.js ===== */
/* 北斗杂货铺 · 货架：手作周边、规格与成本 */
(function (BD) {
  'use strict';

  var U = BD.util;
  var kit = BD.kit;
  var filterState = { q: '', category: '' };

  var BASE_CATEGORIES = ['徽章', '亚克力', '印刷品', '布艺', '贴纸', '其他'];

  function categoriesOf(list) {
    var out = BASE_CATEGORIES.slice();
    list.forEach(function (item) {
      var cat = String(item.category || '').trim();
      if (cat && out.indexOf(cat) < 0) out.push(cat);
    });
    return out;
  }

  function num(value) {
    var n = parseFloat(value);
    return isNaN(n) ? 0 : n;
  }

  function unitCost(item) {
    return num(item.costMaterial) + num(item.costLabor) + num(item.costPackage) + num(item.costOther);
  }

  function matches(item, q, category) {
    var cat = String(item.category || '').trim() || '未分类';
    if (category && cat !== category) return false;
    if (!q) return true;
    var haystack = [item.name, item.category, item.spec, item.note, (item.tags || []).join(' ')].join(' ').toLowerCase();
    return haystack.indexOf(q.toLowerCase()) >= 0;
  }

  BD.renderShelf = function () {
    var section = BD.root && BD.root.querySelector('[data-view="shelf"]');
    if (!section) return;
    var st = BD.getState();
    var ro = !!(BD.readOnly && BD.readOnly());
    var list = st.goods.slice().sort(function (a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
    var cats = categoriesOf(list);
    var shown = list.filter(function (item) { return matches(item, filterState.q, filterState.category); });

    var totalCost = 0;
    var totalRevenue = 0;
    list.forEach(function (item) {
      var qty = Math.max(0, parseInt(item.qty, 10) || 0);
      totalCost += unitCost(item) * (qty || 1);
      totalRevenue += num(item.price) * (qty || 1);
    });

    var chips = [];
    var categoryShelf = BD.categoryShelf({
      items: list,
      active: filterState.category,
      action: 'shelf-cat',
      label: '货架分类'
    });

    var cards = shown.map(function (item) {
      var qty = Math.max(0, parseInt(item.qty, 10) || 0);
      var cost = unitCost(item);
      var price = num(item.price);
      var margin = price > 0 ? ((price - cost) / price) * 100 : 0;
      return '<article class="bd-good" data-act="open-good" data-id="' + U.attr(item.id) + '" tabindex="0" role="button" aria-label="查看 ' + U.attr(item.name) + '">' +
        '<div class="bd-good__cover">' + BD.coverHtml(item) + '<span class="bd-good__cat">' + U.esc(item.category || '周边') + '</span></div>' +
        '<div class="bd-good__body">' +
        '<h3 class="bd-good__name">' + U.esc(item.name || '未命名周边') + '</h3>' +
        '<p class="bd-good__spec">' + U.esc(U.clampText(item.spec, 60) || '规格待补') + '</p>' +
        '<div class="bd-good__numbers">' +
        '<span><i>单件成本</i><b>¥' + U.money(cost) + '</b></span>' +
        '<span><i>售价</i><b>¥' + U.money(price) + '</b></span>' +
        '<span><i>数量</i><b>' + qty + ' 件</b></span>' +
        '</div>' +
        '<p class="bd-good__margin">' + (price > 0 ? '毛利率约 ' + margin.toFixed(0) + '%' : '还没有定价') + '</p>' +
        '</div></article>';
    }).join('');

    section.innerHTML = [
      '<div class="bd-section">',
      '  <header class="bd-section__head">',
      '    <div class="bd-section__intro">',
      '      <p class="bd-kicker"><span></span>THE SHELF · SMALL BATCH<span></span></p>',
      '      <h1 class="bd-page-title">货架<span class="bd-page-title__count">' + list.length + '</span></h1>',
      '      <p class="bd-page-desc">自己做的周边：规格、材料、人工与包装都记在这里，成本一目了然，定价就不再凭感觉。</p>',
      '    </div>',
      ro ? '' : '    <button class="bd-btn bd-btn--gold" data-act="new-good">' + BD.ICON.plus + '记一件周边</button>',
      '  </header>',
      '  <div class="bd-ledger">',
      '    <div class="bd-ledger__cell"><span>在架</span><b>' + list.length + '</b><i>种周边</i></div>',
      '    <div class="bd-ledger__cell"><span>总成本</span><b>¥' + U.money(totalCost) + '</b><i>按数量合计</i></div>',
      '    <div class="bd-ledger__cell"><span>预计售价</span><b>¥' + U.money(totalRevenue) + '</b><i>若全部售出</i></div>',
      '    <div class="bd-ledger__cell bd-ledger__cell--accent"><span>预计毛利</span><b>¥' + U.money(totalRevenue - totalCost) + '</b><i>售价 − 成本</i></div>',
      '  </div>',
      categoryShelf,
      '  <div class="bd-toolbar">',
      '    <div class="bd-search-inline">',
      '      <span class="bd-searchbox__icon">' + BD.ICON.search + '</span>',
      '      <input class="bd-input" data-role="shelf-filter" value="' + U.attr(filterState.q) + '" placeholder="按名称、工艺或备注查找…" aria-label="筛选货架">',
      '    </div>',
      '  </div>',
      '  <div class="bd-goods">',
      cards || BD.emptyHtml('货架上还没有东西', ro ? '站长还没有上架周边。' : '做过的徽章、立牌、贴纸，记下它们的规格与成本，慢慢就成了一本小账。', ro ? '' : '记第一件周边', 'new-good'),
      '  </div>',
      '</div>'
    ].join('\n');
  };

  BD.on('shelf-cat', function (el) {
    filterState.category = el.getAttribute('data-cat') || '';
    BD.renderShelf();
  });

  BD.filterShelf = function (value) {
    filterState.q = String(value || '');
    BD.renderShelf();
    var input = BD.root.querySelector('[data-role="shelf-filter"]');
    if (input && input.value !== filterState.q) input.value = filterState.q;
  };

  BD.openGoodDetail = function (id) {
    var item = BD.getState().goods.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    var qty = Math.max(0, parseInt(item.qty, 10) || 0);
    var cost = unitCost(item);
    var price = num(item.price);
    var rows = [
      ['材料', num(item.costMaterial)],
      ['人工', num(item.costLabor)],
      ['包装', num(item.costPackage)],
      ['其他', num(item.costOther)]
    ].map(function (row) {
      return '<tr><th>' + row[0] + '</th><td>¥' + U.money(row[1]) + '</td></tr>';
    }).join('');

    BD.modal.open({
      title: item.name || '未命名周边',
      kicker: 'HANDMADE · ' + (item.category || '周边'),
      size: 'wide',
      body: [
        '<div class="bd-detail">',
        '  <div class="bd-detail__media">' + BD.coverHtml(item) + '<p class="bd-detail__caption">' + U.esc(item.spec || '规格待补') + '</p></div>',
        '  <div class="bd-detail__info">',
        '    <dl class="bd-fields">',
        BD.fieldHtml('规格', item.spec ? U.esc(item.spec) : '<span class="bd-muted">待补</span>'),
        BD.fieldHtml('数量', qty + ' 件'),
        BD.fieldHtml('制作日期', U.esc(U.dateLabel(item.date || item.createdAt))),
        BD.fieldHtml('备注', item.note ? U.esc(item.note) : '<span class="bd-muted">—</span>'),
        item.tags && item.tags.length ? BD.fieldHtml('标签', BD.tagHtml(item.tags, 20)) : '',
        '    </dl>',
        '    <div class="bd-cost">',
        '      <table class="bd-cost__table"><tbody>' + rows +
        '<tr class="bd-cost__sum"><th>单件成本</th><td>¥' + U.money(cost) + '</td></tr></tbody></table>',
        '      <div class="bd-cost__result">',
        '        <p><span>售价</span><b>¥' + U.money(price) + '</b></p>',
        '        <p><span>单件毛利</span><b>¥' + U.money(price - cost) + '</b></p>',
        '        <p><span>整批成本</span><b>¥' + U.money(cost * (qty || 1)) + '</b></p>',
        '        <p><span>整批毛利</span><b>¥' + U.money((price - cost) * (qty || 1)) + '</b></p>',
        '      </div>',
        '    </div>',
        '  </div>',
        '</div>'
      ].join(''),
      footer: (BD.readOnly && BD.readOnly()
        ? '<button class="bd-btn bd-btn--gold" data-act="close-modal">合上</button>'
        : '<button class="bd-btn bd-btn--danger-ghost" data-act="delete-good" data-id="' + U.attr(item.id) + '">' + BD.ICON.trash + '下架</button>' +
          '<span class="bd-spacer"></span>' +
          '<button class="bd-btn bd-btn--ghost" data-act="close-modal">合上</button>' +
          '<button class="bd-btn bd-btn--gold" data-act="edit-good" data-id="' + U.attr(item.id) + '">' + BD.ICON.edit + '编辑</button>')
    });
  };

  function costSpans(item) {
    var cost = unitCost(item);
    return '<span>单件成本 <b>¥' + U.money(cost) + '</b></span>' +
      '<span>整批成本 <b>¥' + U.money(cost * (parseInt(item.qty, 10) || 1)) + '</b></span>' +
      '<span>单件毛利 <b>¥' + U.money(num(item.price) - cost) + '</b></span>';
  }

  function costPreviewHtml(item) {
    return '<div class="bd-cost-preview" data-role="cost-preview">' + costSpans(item) + '</div>';
  }

  function openGoodEditor(item) {
    var editing = item || {
      id: '', name: '', category: '徽章', spec: '', qty: 10,
      costMaterial: 0, costLabor: 0, costPackage: 0, costOther: 0, price: 0,
      note: '', tags: [], date: U.today(), photoId: '', photoUrl: ''
    };
    var photoState = { photoId: editing.photoId || '', photoUrl: editing.photoUrl || '', newPhoto: null, cleared: false };
    var cats = categoriesOf(BD.getState().goods);

    BD.modal.open({
      title: item ? '编辑周边记录' : '记一件周边',
      kicker: item ? 'EDIT' : 'NEW ITEM',
      size: 'wide',
      body: [
        '<div class="bd-editor">',
        '  <div class="bd-editor__media">',
        kit.photoPanelHtml(editing, '拍一张成品照；没有的话，会先配一张「待收录」的图。'),
        '    <div class="bd-cost-help">',
        '      <h3>成本怎么记</h3>',
        '      <p>材料、人工、包装、其他四项相加得到单件成本；整批成本再乘以数量。定价前先看看毛利，别把手作卖成亏本。</p>',
        '    </div>',
        '  </div>',
        '  <div class="bd-editor__fields">',
        '    <div class="bd-form bd-form--two">',
        kit.field('名称 *', kit.input('name', editing.name, '例如：北斗七星徽章')),
        kit.field('类别', '<input class="bd-input" data-field="category" list="bd-good-cats" value="' + U.attr(editing.category) + '">' +
          '<datalist id="bd-good-cats">' + cats.map(function (c) { return '<option value="' + U.attr(c) + '"></option>'; }).join('') + '</datalist>'),
        '    </div>',
        kit.field('规格（尺寸 / 材质 / 工艺）', kit.textarea('spec', editing.spec, 2, '黄铜镀金 · 直径 32mm · 珐琅填色')),
        '    <div class="bd-form bd-form--three">',
        kit.field('数量', '<input class="bd-input" type="number" min="0" step="1" data-field="qty" value="' + U.attr(editing.qty) + '">'),
        kit.field('材料成本', '<input class="bd-input" type="number" min="0" step="0.01" data-cost="costMaterial" data-field="costMaterial" value="' + U.attr(editing.costMaterial) + '">'),
        kit.field('人工成本', '<input class="bd-input" type="number" min="0" step="0.01" data-cost="costLabor" data-field="costLabor" value="' + U.attr(editing.costLabor) + '">'),
        kit.field('包装成本', '<input class="bd-input" type="number" min="0" step="0.01" data-cost="costPackage" data-field="costPackage" value="' + U.attr(editing.costPackage) + '">'),
        kit.field('其他成本', '<input class="bd-input" type="number" min="0" step="0.01" data-cost="costOther" data-field="costOther" value="' + U.attr(editing.costOther) + '">'),
        kit.field('单件售价', '<input class="bd-input" type="number" min="0" step="0.01" data-cost="price" data-field="price" value="' + U.attr(editing.price) + '">'),
        '    </div>',
        costPreviewHtml(editing),
        kit.field('备注 / 制作心得', kit.textarea('note', editing.note, 3, '哪一批的颜色最好？哪里翻车了？')),
        '    <div class="bd-form bd-form--two">',
        kit.field('标签', kit.input('tags', (editing.tags || []).join('，'), '用逗号分隔')),
        kit.field('制作日期', '<input class="bd-input" type="date" data-field="date" value="' + U.attr(editing.date || U.today()) + '">'),
        '    </div>',
        '  </div>',
        '</div>'
      ].join(''),
      footer: '<button class="bd-btn bd-btn--ghost" data-act="close-modal">先不记</button>' +
        '<button class="bd-btn bd-btn--gold" data-act="save-good" data-id="' + U.attr(editing.id) + '">' + BD.ICON.check + '放上货架</button>'
    });

    var root = BD.modalRoot();
    root.__photoState = photoState;
    kit.bindPhoto(root, photoState);

    var preview = root.querySelector('[data-role="cost-preview"]');
    root.addEventListener('input', function (event) {
      var target = event.target;
      if (!target || !target.hasAttribute || !target.hasAttribute('data-cost')) return;
      if (!target.hasAttribute('data-field')) return;
      var draft = {
        qty: kit.read(root, 'qty'),
        costMaterial: kit.read(root, 'costMaterial'),
        costLabor: kit.read(root, 'costLabor'),
        costPackage: kit.read(root, 'costPackage'),
        costOther: kit.read(root, 'costOther'),
        price: kit.read(root, 'price')
      };
      if (preview) preview.innerHTML = costSpans(draft);
    });
  }

  BD.on('new-good', function () { openGoodEditor(null); });
  BD.on('open-good', function (el) {
    BD.openGoodDetail(el.getAttribute('data-id'));
  });
  BD.on('edit-good', function (el) {
    var id = el.getAttribute('data-id');
    var item = BD.getState().goods.filter(function (x) { return x.id === id; })[0];
    if (item) openGoodEditor(item);
  });

  BD.on('save-good', function (el) {
    var root = BD.modalRoot();
    if (!root) return;
    var name = kit.read(root, 'name');
    if (!name) { BD.toast('先写个名字吧'); return; }
    var st = BD.getState();
    var id = el.getAttribute('data-id');
    var existing = id ? st.goods.filter(function (x) { return x.id === id; })[0] : null;
    var photoState = root.__photoState || { newPhoto: null, cleared: false, photoUrl: '' };
    var photoId = existing ? (existing.photoId || '') : '';
    var photoUrl = existing ? (existing.photoUrl || '') : '';

    if (photoState.newPhoto) {
      if (photoId) BD.photos.remove(photoId);
      photoId = BD.photos.put(photoState.newPhoto);
      photoUrl = '';
    } else if (photoState.cleared) {
      if (photoId) BD.photos.remove(photoId);
      photoId = '';
      photoUrl = '';
    } else if (photoState.photoUrl && photoState.photoUrl !== photoUrl) {
      if (photoId) BD.photos.remove(photoId);
      photoId = '';
      photoUrl = photoState.photoUrl;
    }

    var record = {
      id: id || U.uid('gd'),
      name: name,
      category: kit.read(root, 'category') || '周边',
      spec: kit.read(root, 'spec'),
      qty: Math.max(0, parseInt(kit.read(root, 'qty'), 10) || 0),
      costMaterial: num(kit.read(root, 'costMaterial')),
      costLabor: num(kit.read(root, 'costLabor')),
      costPackage: num(kit.read(root, 'costPackage')),
      costOther: num(kit.read(root, 'costOther')),
      price: num(kit.read(root, 'price')),
      note: kit.read(root, 'note'),
      tags: U.tags(kit.read(root, 'tags')),
      date: kit.read(root, 'date') || U.today(),
      photoId: photoId,
      photoUrl: photoUrl,
      createdAt: existing ? existing.createdAt : new Date().toISOString()
    };

    if (existing) {
      st.goods = st.goods.map(function (x) { return x.id === id ? record : x; });
    } else {
      st.goods.unshift(record);
    }
    BD.markChanged();
    BD.saveState();
    BD.modal.close();
    BD.renderShelf();
    BD.renderHome();
    BD.toast(existing ? '记录已更新' : '已放上货架');
  });

  BD.on('delete-good', function (el) {
    var id = el.getAttribute('data-id');
    var st = BD.getState();
    var item = st.goods.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    if (!window.confirm('把「' + (item.name || '这件周边') + '」从货架下架？')) return;
    if (item.photoId) BD.photos.remove(item.photoId);
    st.goods = st.goods.filter(function (x) { return x.id !== id; });
    BD.markChanged();
    BD.saveState();
    BD.modal.close();
    BD.renderShelf();
    BD.renderHome();
    BD.toast('已下架');
  });
})(window.Beidou = window.Beidou || {});


/* ===== 45-tarot-data.js ===== */
/* 北斗杂货铺 · 设计室：78 张塔罗牌与正逆位含义
 * 含义偏「设计 / 选物种 / 做周边」的用法，不是占卜预测。
 */
(function (BD) {
  'use strict';

  var majors = [
    ['愚者', 'The Fool', '新的开始、好奇心、轻装出发。适合选一个还没被系列定义的物种做开篇，先做第一版再修正。', '鲁莽、准备不足、逃避责任。提醒先补足资料、确认栖息地与保护级别，再定稿。'],
    ['魔术师', 'The Magician', '资源齐备、把想法变成作品、沟通与技巧。适合把已有的照片、笔记和材料重新组合成一件新东西。', '空谈、工具用错、夸大其词。小心「概念很响、落地很弱」，先做小样验证。'],
    ['女祭司', 'The High Priestess', '直觉、隐秘知识、耐心观察。适合从夜间、月光、深海的物种里找安静的灵感。', '忽略直觉、信息不透明、闭门造车。需要回到资料与现场，不要只凭想象。'],
    ['皇后', 'The Empress', '丰盛、滋养、自然之美、母性。适合做有触感、有繁殖与照料意象的物种或周边。', '过度保护、依赖、创造力枯竭。先照顾自己，再谈系列扩张。'],
    ['皇帝', 'The Emperor', '秩序、权威、规则、保护。适合做有结构感的系列：分类、编号、图鉴式排版。', '僵化、控制欲、权力滥用。警惕把「保护」做成「占有」。'],
    ['教皇', 'The Hierophant', '传统、师承、知识体系、仪式感。适合做科普向、博物馆感、带注释的档案。', '教条、盲从、打破常规。可以质疑旧分类，但要给出依据。'],
    ['恋人', 'The Lovers', '选择、联结、价值观一致、共生。适合做一对共生物种，或「物种 × 材料」的组合。', '犹豫、错配、关系失衡。不要为了凑对而硬配。'],
    ['战车', 'The Chariot', '意志、推进、克服阻力、方向明确。适合做一个有速度感、迁徙感或机械感的系列。', '失控、内耗、目标分散。一次只推一个方向。'],
    ['力量', 'The Strength', '温柔的勇气、耐心驯服、内在力量。适合做「看起来危险、其实温和」的物种，反差是重点。', '自我怀疑、压抑、用力过猛。不要把力量做成攻击性。'],
    ['隐士', 'The Hermit', '独处、内省、寻找真相、慢工。适合做少见、夜行、穴居或深海的物种。', '孤立、固执、逃避人群。资料要交叉验证，别困在单一来源。'],
    ['命运之轮', 'Wheel of Fortune', '周期、转机、顺势而为。适合做潮汐、迁徙、季节、生命周期主题。', '停滞、重复旧模式、时机未到。先把旧系列收尾。'],
    ['正义', 'The Justice', '公平、权衡、因果、清晰的判断。适合做保护级别、贸易管制、伦理议题的科普。', '偏见、失衡、逃避责任。标注来源，别把观点写成事实。'],
    ['倒吊人', 'The Hanged Man', '暂停、换视角、牺牲与等待。适合做倒挂、倒立、反常识姿态的物种或构图。', '无谓牺牲、拖延、卡住。暂停可以，但要有截止日。'],
    ['死神', 'The Death', '结束与蜕变、断舍离、重生。适合做蜕皮、羽化、变态发育、腐殖质生态。', '抗拒改变、拖泥带水、旧事未了。该下架的旧款就下架。'],
    ['节制', 'The Temperance', '平衡、调和、节奏、耐心。适合做两种材质、两种颜色、两种物种之间的过渡。', '过度、失衡、急躁。配方要减，不要一直加。'],
    ['恶魔', 'The Devil', '欲望、束缚、执念、阴影。适合做寄生、共生、食虫、诱捕这类有张力的主题。', '松绑、看清诱惑、走出依赖。别把猎奇当成唯一的卖点。'],
    ['塔', 'The Tower', '突变、崩塌、真相冲击、重建。适合做极端环境、灾难、灭绝与警示主题。', '延缓的危机、恐惧改变、余震。先把结构性问题解决，再谈美学。'],
    ['星星', 'The Star', '希望、疗愈、指引、长期主义。适合做夜空、发光生物、北斗七星与方向感。', '失望、迷失、信心不足。回到最初为什么想做这个系列。'],
    ['月亮', 'The Moon', '潜意识、幻象、不确定、直觉。适合做夜行、拟态、迷雾、潮间带的暧昧地带。', '迷雾散去、真相浮现、焦虑缓解。模糊可以，但别误导。'],
    ['太阳', 'The Sun', '清晰、成功、生命力、公开。适合做明亮、昼行、高饱和、适合分享的物种。', '过度乐观、延迟的成功、光芒被遮。别急着庆祝，先把细节补齐。'],
    ['审判', 'The Judgement', '觉醒、召唤、复盘、重新出发。适合做「重新分类」「旧档案翻新」的项目。', '自我怀疑、逃避审视、旧账未清。先把旧资料整理干净。'],
    ['世界', 'The World', '完成、整合、圆满、走向更大的舞台。适合做一整套图鉴的收官、礼盒或年表。', '未竟、缺一环、迟迟不交卷。找出最后那块拼图。']
  ];

  var suits = [
    {
      key: 'wands', name: '权杖', en: 'Wands', symbol: '✦',
      cards: [
        ['王牌', 'Ace', '灵感火种、启动、行动力。适合做系列的第一件样品。', '延迟、动力不足、方向未明。'],
        ['二', 'Two', '规划、选择路径、远见。适合做两张卡、两条路线。', '犹豫、计划落空、害怕未知。'],
        ['三', 'Three', '扩展、合作、初见成果。适合做联名或三种物种的组合。', '扩张过快、协作不顺、目光短浅。'],
        ['四', 'Four', '庆祝、稳定、阶段成果。适合做小批量的第一季。', '虚假繁荣、根基不稳、延迟庆祝。'],
        ['五', 'Five', '竞争、摩擦、练习。适合做对比强烈的物种。', '内耗、回避冲突、无序竞争。'],
        ['六', 'Six', '胜利、认可、公开亮相。适合做主打款、封面款。', '骄傲、认可不足、名不副实。'],
        ['七', 'Seven', '防守、坚持立场、抗压。适合做有刺、有壳、有防御的物种。', '疲于应付、孤立、放弃阵地。'],
        ['八', 'Eight', '快速推进、消息、行动。适合做轻量、快速迭代的小物。', '延误、混乱、急躁出错。'],
        ['九', 'Nine', '韧性、最后防线、警惕。适合做「伤痕感」「幸存者」叙事。', '疲惫、偏执、过度防御。'],
        ['十', 'Ten', '重担、责任、收尾。适合做大型、复杂、需要长期投入的项目。', '卸下负担、逃避责任、过劳。'],
        ['侍从', 'Page', '好奇、尝试、学徒。适合做实验性的小卡。', '三分钟热度、幼稚、消息不实。'],
        ['骑士', 'Knight', '热情行动、冒险、冲锋。适合做动态、速度、迁徙主题。', '冲动、半途而废、方向摇摆。'],
        ['王后', 'Queen', '自信、感染力、掌控。适合做主理人气质强烈的款。', '嫉妒、控制、精力透支。'],
        ['国王', 'King', '愿景、领导、创业。适合做整个系列的旗舰。', '独断、好大喜功、失去方向。']
      ]
    },
    {
      key: 'cups', name: '圣杯', en: 'Cups', symbol: '☽',
      cards: [
        ['王牌', 'Ace', '新情感、共情、灵感之杯。适合做温柔、治愈的入门款。', '情感堵塞、空虚、错过。'],
        ['二', 'Two', '联结、伙伴、互相吸引。适合做一对共生或伴侣物种。', '失衡、误解、分离。'],
        ['三', 'Three', '友谊、庆祝、社群。适合做三人组、三件套。', '圈子消耗、八卦、孤独。'],
        ['四', 'Four', '倦怠、错过的机会、内省。适合做低调、灰调、被忽略的物种。', '重新看见、走出停滞、接受。'],
        ['五', 'Five', '失落、遗憾、哀悼。适合做灭绝、消失、遗骸主题。', '接受、疗愈、走出阴影。'],
        ['六', 'Six', '怀旧、童年、旧关系。适合做复古图鉴、旧纸质感。', '困在过去、理想化、放不下。'],
        ['七', 'Seven', '选择太多、幻想、诱惑。适合做拟态、诱惑、多形态物种。', '看清现实、聚焦、决定。'],
        ['八', 'Eight', '离开、寻找更深意义。适合做迁徙、离巢、深海下潜。', '害怕离开、反复、停滞。'],
        ['九', 'Nine', '满足、愿望达成、享受。适合做「看一眼就开心」的周边。', '贪心、虚假满足、过度。'],
        ['十', 'Ten', '圆满、家庭、归属。适合做家族、巢穴、群体主题。', '关系破裂、理想家庭幻象、疏离。'],
        ['侍从', 'Page', '敏感、灵感、讯息。适合做小尺寸、轻叙事的卡片。', '情绪化、逃避、幼稚。'],
        ['骑士', 'Knight', '浪漫、追随心意、邀请。适合做礼物感、仪式感强的款。', '不切实际、情绪绑架、逃避承诺。'],
        ['王后', 'Queen', '温柔、共情、直觉。适合做触感柔软、颜色温润的材质。', '过度付出、情绪依赖、边界模糊。'],
        ['国王', 'King', '情绪成熟、包容、外交。适合做跨物种、跨文化的叙事。', '冷漠、操控、情绪压抑。']
      ]
    },
    {
      key: 'swords', name: '宝剑', en: 'Swords', symbol: '⚔',
      cards: [
        ['王牌', 'Ace', '清晰、真相、决断。适合做一条锋利、极简的产品线。', '混乱、误判、言语伤人。'],
        ['二', 'Two', '僵局、权衡、回避选择。适合做左右对称、对峙构图。', '打破僵局、信息浮现、被迫决定。'],
        ['三', 'Three', '心痛、分离、尖锐真相。适合做刺、针、断裂、伤口意象。', '修复、释怀、伤口愈合。'],
        ['四', 'Four', '休息、恢复、暂停。适合做休眠、冬眠、静止的物种。', '焦虑、失眠、无法停下。'],
        ['五', 'Five', '冲突、胜负、代价。适合做竞争、领地、打斗主题。', '和解、止损、放下输赢。'],
        ['六', 'Six', '过渡、离开风暴、理性。适合做渡水、迁飞、过渡带。', '停滞、旧问题跟随、逃避。'],
        ['七', 'Seven', '策略、隐瞒、独自行动。适合做伪装、潜伏、拟态。', '真相暴露、坦白、计划败露。'],
        ['八', 'Eight', '自我限制、恐惧、困住。适合做笼、网、缠绕的视觉。', '松绑、看清选择、走出。'],
        ['九', 'Nine', '焦虑、噩梦、过度思虑。适合做夜间、深水、压迫感。', '缓解、寻求帮助、天亮。'],
        ['十', 'Ten', '结束、谷底、放下。适合做终章、遗骸、沉积。', '触底反弹、拒绝结束、余痛。'],
        ['侍从', 'Page', '好奇、观察、学习。适合做观察笔记式的小卡。', '多疑、八卦、信息不全。'],
        ['骑士', 'Knight', '直接、快速、辩论。适合做高对比、强攻击性的设计。', '鲁莽、攻击性、口无遮拦。'],
        ['王后', 'Queen', '理性、独立、洞察。适合做冷静、克制、博物馆感。', '冷酷、苛责、过度防御。'],
        ['国王', 'King', '逻辑、权威、判断。适合做分类学、检索表、硬核科普。', '专制、诡辩、滥用理性。']
      ]
    },
    {
      key: 'pentacles', name: '星币', en: 'Pentacles', symbol: '◈',
      cards: [
        ['王牌', 'Ace', '新资源、机会、种子。适合做第一件可以卖成钱的小物。', '机会流失、资源不足、贪多。'],
        ['二', 'Two', '平衡、多任务、灵活。适合做可切换、可组合的款式。', '失衡、拖延、顾此失彼。'],
        ['三', 'Three', '协作、技艺、初步成果。适合找手作/印刷/雕刻合作。', '配合不佳、质量不稳、返工。'],
        ['四', 'Four', '保守、积累、控制。适合做收纳、盒、巢、护壳。', '放手、过度囤积、恐惧失去。'],
        ['五', 'Five', '匮乏、困顿、被排除。适合做边缘物种、入侵物种叙事。', '转机、援助、走出困境。'],
        ['六', 'Six', '给予、接受、公平交换。适合做赠品、交换、公益联名。', '施舍关系、不对等、债务。'],
        ['七', 'Seven', '耐心、评估、长期投入。适合做需要时间养成的系列。', '急躁、回报不明、放弃。'],
        ['八', 'Eight', '精进、练习、专注。适合做工艺复杂、需要打样的款。', '重复、完美主义、缺乏进步。'],
        ['九', 'Nine', '自足、享受成果、独立。适合做单人工作室气质。', '过度工作、孤独、炫耀。'],
        ['十', 'Ten', '传承、家族、长期积累。适合做年表、图鉴、收藏盒。', '财务纠纷、短视、根基不稳。'],
        ['侍从', 'Page', '学习、务实、新技能。适合做入门款、小尺寸。', '拖延、眼高手低、计划不实。'],
        ['骑士', 'Knight', '稳健、可靠、按部就班。适合做耐用品、日常物。', '保守、无趣、停滞。'],
        ['王后', 'Queen', '务实、照料、资源管理。适合做收纳、护理、保养类。', '过度操心、物质焦虑、忽视自己。'],
        ['国王', 'King', '成功、稳定、长期主义。适合做旗舰、收藏级、限量款。', '固执、贪婪、物质至上。']
      ]
    }
  ];

  var romans = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
  var deck = [];

  majors.forEach(function (item, index) {
    deck.push({
      id: 'major-' + index,
      name: item[0],
      en: item[1],
      group: '大阿卡纳',
      suit: '',
      symbol: '✧',
      numeral: romans[index],
      upright: item[2],
      reversed: item[3],
      order: index
    });
  });

  suits.forEach(function (suit, suitIndex) {
    suit.cards.forEach(function (card, index) {
      deck.push({
        id: suit.key + '-' + (index + 1),
        name: suit.name + card[0],
        en: card[1] + ' of ' + suit.en,
        group: suit.name,
        suit: suit.name,
        symbol: suit.symbol,
        numeral: card[0],
        upright: card[2],
        reversed: card[3],
        order: 22 + suitIndex * 14 + index
      });
    });
  });

  BD.TAROT = deck;
})(window.Beidou = window.Beidou || {});


/* ===== 46-tarot-art.js ===== */
/* 北斗杂货铺 · 设计室：22 张大阿卡纳的默认线稿牌面
 * 纯 SVG，不依赖外链；上传了自定义配图时会被替换。
 */
(function (BD) {
  'use strict';

  var motifs = {
    'major-0': '<circle cx="108" cy="62" r="12" fill="rgba(246,236,205,0.12)"/>' +
      '<path d="M24 154c14-8 26-20 36-34 6 12 14 22 24 30 12-10 22-18 34-24 10-5 20-2 26 6"/>' +
      '<path d="M62 112v24M54 120l8 8 12-10"/>' +
      '<circle cx="62" cy="104" r="7"/>' +
      '<path d="M62 104l-10-14"/>',
    'major-1': '<path d="M50 92c8-16 18-16 24 0s16 16 24 0"/>' +
      '<path d="M36 140h88"/>' +
      '<path d="M80 50v34"/>' +
      '<circle cx="80" cy="46" r="4"/>' +
      '<path d="M50 140l-6 12M110 140l6 12"/>',
    'major-2': '<path d="M48 64v82M112 64v82"/>' +
      '<path d="M48 64c10 8 22 10 32 6 10 4 22 2 32-6"/>' +
      '<path d="M64 118a20 20 0 1 0 32 0"/>' +
      '<path d="M80 80v24"/>',
    'major-3': '<circle cx="80" cy="88" r="20"/>' +
      '<path d="M80 108v34M66 124h28"/>' +
      '<path d="M54 150c10-10 18-22 24-36M106 150c-10-10-18-22-24-36"/>' +
      '<path d="M58 66c-8 8-8 20 0 28M102 66c8 8 8 20 0 28"/>',
    'major-4': '<rect x="52" y="72" width="56" height="64" rx="4"/>' +
      '<path d="M48 68h64M56 136v14M104 136v14"/>' +
      '<path d="M60 92c-12-14-24-4-16 10M100 92c12-14 24-4 16 10"/>' +
      '<path d="M80 92v28M72 108h16"/>',
    'major-5': '<path d="M80 54v84M64 74h32M68 96h24M72 118h16"/>' +
      '<path d="M52 148c18-12 38-12 56 0"/>' +
      '<circle cx="80" cy="46" r="4"/>',
    'major-6': '<circle cx="66" cy="106" r="20"/>' +
      '<circle cx="94" cy="106" r="20"/>' +
      '<path d="M80 56v34M80 78l-12 18M80 78l12 18"/>' +
      '<path d="M48 150c18-10 46-10 64 0"/>',
    'major-7': '<rect x="52" y="78" width="56" height="46" rx="4"/>' +
      '<circle cx="66" cy="136" r="10"/><circle cx="94" cy="136" r="10"/>' +
      '<path d="M50 78V62M110 78V62M66 62h28"/>' +
      '<path d="M66 96h28M66 108h28"/>',
    'major-8': '<path d="M58 96c8-12 16-12 22 0s14 12 22 0"/>' +
      '<circle cx="80" cy="122" r="20"/>' +
      '<path d="M62 112c-8-6-12 4-6 10M98 112c8-6 12 4 6 10M60 134c8 14 32 14 40 0"/>',
    'major-9': '<circle cx="66" cy="92" r="10"/>' +
      '<path d="M60 92v-8h12v8M66 82v-6"/>' +
      '<path d="M66 102v46M54 148h24"/>' +
      '<path d="M94 74l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"/>',
    'major-10': '<circle cx="80" cy="105" r="34"/>' +
      '<circle cx="80" cy="105" r="8"/>' +
      '<path d="M80 71v68M46 105h68M56 81l48 48M104 81l-48 48"/>',
    'major-11': '<path d="M80 56v82M60 76h40"/>' +
      '<path d="M60 76l-14 24h28zM100 76l14 24h-28z"/>' +
      '<path d="M56 148h48"/>' +
      '<circle cx="80" cy="64" r="4"/>',
    'major-12': '<path d="M80 52v20M62 72h36"/>' +
      '<path d="M62 72l18 34 18-34"/>' +
      '<path d="M80 106v28M68 120l12 8 12-8"/>' +
      '<path d="M56 148h48"/>',
    'major-13': '<path d="M46 148c20-24 26-46 20-66"/>' +
      '<path d="M66 82c16-10 30-2 34 12 4 14-6 26-20 26-12 0-20-8-20-18"/>' +
      '<circle cx="94" cy="92" r="3"/><circle cx="102" cy="98" r="3"/>' +
      '<path d="M74 148h44"/>',
    'major-14': '<path d="M58 88h20v28H58zM102 88h20v28h-20z"/>' +
      '<path d="M78 96c12 8 12 20 24 24"/>' +
      '<path d="M80 70v12M100 70v12"/>' +
      '<path d="M64 80h8M106 80h8"/>',
    'major-15': '<path d="M60 76c-10-10-18 0-10 10M100 76c10-10 18 0 10 10"/>' +
      '<path d="M64 88c0 20 8 34 16 34s16-14 16-34"/>' +
      '<path d="M68 108c8 6 16 6 24 0"/>' +
      '<path d="M56 148c16-8 32-8 48 0"/>',
    'major-16': '<path d="M62 148V84h36v64"/>' +
      '<path d="M58 84h44M66 84V70h28v14"/>' +
      '<path d="M92 58l-12 22 10 4-8 18"/>' +
      '<path d="M50 148h60"/>',
    'major-17': '<path d="M80 56l6 16 16 6-16 6-6 16-6-16-16-6 16-6z"/>' +
      '<path d="M56 116l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM104 116l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/>' +
      '<path d="M48 150c12-6 22-6 32 0s20 6 32 0"/>',
    'major-18': '<path d="M96 58a36 36 0 1 0 0 72 30 30 0 1 1 0-72z"/>' +
      '<path d="M56 148c14-12 34-12 48 0"/>' +
      '<path d="M56 132v16M104 132v16"/>',
    'major-19': '<circle cx="80" cy="105" r="24"/>' +
      '<path d="M80 64v12M80 134v12M39 105h12M109 105h12M51 76l9 9M101 125l9 9M109 76l-9 9M60 125l-9 9"/>' +
      '<path d="M56 150c14-8 34-8 48 0"/>',
    'major-20': '<path d="M54 132l44-54 8 6-44 54z"/>' +
      '<path d="M98 78l16-10 6 10-16 10z"/>' +
      '<path d="M60 104c-10 0-16 8-16 16M60 116c-6 0-10 4-10 8"/>' +
      '<path d="M56 148h48"/>',
    'major-21': '<ellipse cx="80" cy="105" rx="34" ry="48"/>' +
      '<circle cx="80" cy="105" r="18"/>' +
      '<path d="M80 87v36M62 105h36M68 93l24 24M92 93l-24 24"/>' +
      '<path d="M56 148h48"/>'
  };

  function frame(motif) {
    return '<svg class="bd-tarot-art" viewBox="0 0 160 240" aria-hidden="true">' +
      '<circle cx="80" cy="105" r="60" fill="rgba(159,216,203,0.045)"/>' +
      '<g fill="none" stroke="#d8b46a" stroke-opacity="0.2">' +
      '<circle cx="80" cy="105" r="60"/>' +
      '<circle cx="80" cy="105" r="53" stroke-dasharray="1 6"/>' +
      '<path d="M14 14h18M14 14v18M146 14h-18M146 14v18M14 226h18M14 226v-18M146 226h-18M146 226v-18"/>' +
      '</g>' +
      '<g fill="#f6eccd" opacity="0.55">' +
      '<circle cx="30" cy="42" r="1.4"/><circle cx="126" cy="54" r="1.1"/><circle cx="42" cy="196" r="1.2"/>' +
      '<circle cx="118" cy="184" r="1.5"/><circle cx="80" cy="28" r="1"/>' +
      '</g>' +
      '<g stroke="#e2c07c" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round">' + motif + '</g>' +
      '</svg>';
  }

  BD.TAROT_ART = {};
  Object.keys(motifs).forEach(function (id) {
    BD.TAROT_ART[id] = frame(motifs[id]);
  });
})(window.Beidou = window.Beidou || {});


/* ===== 55-design.js ===== */
/* 北斗杂货铺 · 设计室：78 张塔罗 + 候选物种记录 */
(function (BD) {
  'use strict';

  var U = BD.util;
  var kit = BD.kit;
  var filterState = { q: '', group: '' };
  var GROUPS = ['大阿卡纳', '权杖', '圣杯', '宝剑', '星币'];

  function entries() {
    var st = BD.getState();
    if (!st.tarot || typeof st.tarot !== 'object' || Array.isArray(st.tarot)) st.tarot = {};
    return st.tarot;
  }

  function cardById(id) {
    var deck = BD.TAROT || [];
    for (var i = 0; i < deck.length; i += 1) {
      if (deck[i].id === id) return deck[i];
    }
    return null;
  }

  function candidatesOf(entry) {
    if (!entry) return [];
    if (Array.isArray(entry.candidates)) {
      return entry.candidates.filter(function (cand) {
        return cand && (cand.species || cand.reason);
      });
    }
    if (entry.species || entry.reason) {
      return [{ id: 'legacy', species: entry.species || '', reason: entry.reason || '' }];
    }
    return [];
  }

  function hasContent(entry) {
    return !!(candidatesOf(entry).length || (entry && (entry.photoId || entry.photoUrl)));
  }

  function candidateRowHtml(cand, index) {
    var item = cand || {};
    return '<div class="bd-candidate" data-candidate data-id="' + U.attr(item.id || '') + '">' +
      '<div class="bd-candidate__head"><span>候选 ' + (index + 1) + '</span><button type="button" class="bd-mini" data-act="design-remove-candidate">移除</button></div>' +
      '<input class="bd-input" data-field="candidate-species" value="' + U.attr(item.species || '') + '" placeholder="物种名，例如：中华虎凤蝶">' +
      '<textarea class="bd-input bd-textarea" rows="2" data-field="candidate-reason" placeholder="为什么是它：形态、习性、保护处境，或牌面给你的感觉">' + U.esc(item.reason || '') + '</textarea>' +
      '</div>';
  }

  function renumberCandidates(root) {
    if (!root) return;
    var rows = root.querySelectorAll('[data-candidate]');
    Array.prototype.forEach.call(rows, function (row, index) {
      var label = row.querySelector('.bd-candidate__head span');
      if (label) label.textContent = '候选 ' + (index + 1);
    });
  }

  function filledCount(list, saved) {
    var n = 0;
    list.forEach(function (card) {
      if (hasContent(saved[card.id])) n += 1;
    });
    return n;
  }

  function entryPhoto(entry) {
    if (!entry) return '';
    if (entry.photoId && BD.photos.data[entry.photoId]) return BD.photos.data[entry.photoId];
    return entry.photoUrl || '';
  }

  function matches(card, entry, q, group) {
    if (group && card.group !== group) return false;
    if (!q) return true;
    var cands = candidatesOf(entry);
    var haystack = [card.name, card.en, card.group, card.upright, card.reversed,
      entry && entry.species, entry && entry.reason,
      cands.map(function (cand) { return (cand.species || '') + ' ' + (cand.reason || ''); }).join(' ')
    ].join(' ').toLowerCase();
    return haystack.indexOf(String(q).toLowerCase()) >= 0;
  }

  function suitClass(card) {
    if (!card.suit) return 'bd-tarot-card--major';
    return 'bd-tarot-card--' + String(card.id).split('-')[0];
  }

  function cardHtml(card, entry) {
    var photo = entryPhoto(entry);
    var art = photo ? '' : ((BD.TAROT_ART && BD.TAROT_ART[card.id]) || '');
    var cands = candidatesOf(entry);
    var filled = hasContent(entry);
    var candHtml = cands.length
      ? '<div class="bd-tarot-card__cands">' + cands.map(function (cand) {
        return '<span class="bd-tarot-card__cand">' + U.esc(cand.species || '未命名') + '</span>';
      }).join('') + '</div><span class="bd-tarot-card__candcount">' + cands.length + ' 个候选</span>'
      : (photo ? '<span class="bd-tarot-card__pick">已配图</span>' : '<span class="bd-tarot-card__empty">待填写</span>');
    return '<article class="bd-tarot-card ' + suitClass(card) + (filled ? ' is-filled' : '') + (photo ? ' has-photo' : '') + (art ? ' has-art' : '') + '" data-act="design-open" data-id="' + U.attr(card.id) + '" tabindex="0" role="button" aria-label="' + U.attr(card.name + ' · ' + card.en) + '">' +
      '<div class="bd-tarot-card__frame">' +
      (photo ? '<img class="bd-tarot-card__photo" src="' + U.attr(photo) + '" alt="">' : '') +
      (art ? '<div class="bd-tarot-card__art">' + art + '</div>' : '') +
      '<div class="bd-tarot-card__top"><span class="bd-tarot-card__num">' + U.esc(card.numeral) + '</span><span class="bd-tarot-card__sym">' + U.esc(card.symbol) + '</span></div>' +
      '<div class="bd-tarot-card__center">' +
      '<p class="bd-tarot-card__group">' + U.esc(card.group) + '</p>' +
      '<h3>' + U.esc(card.name) + '</h3>' +
      '<p class="bd-tarot-card__en">' + U.esc(card.en) + '</p>' +
      '</div>' +
      '<div class="bd-tarot-card__foot">' + candHtml + '</div>' +
      '</div></article>';
  }

  BD.renderDesign = function () {
    var section = BD.root && BD.root.querySelector('[data-view="design"]');
    if (!section) return;
    var deck = BD.TAROT || [];
    var saved = entries();
    var ro = !!(BD.readOnly && BD.readOnly());
    var list = deck.filter(function (card) {
      return matches(card, saved[card.id], filterState.q, filterState.group);
    });
    var filled = filledCount(deck, saved);

    var chips = ['<button class="bd-chip' + (filterState.group ? '' : ' is-on') + '" data-act="design-group" data-group="">全部<span>' + deck.length + '</span></button>'];
    GROUPS.forEach(function (group) {
      var count = deck.filter(function (card) { return card.group === group; }).length;
      chips.push('<button class="bd-chip' + (filterState.group === group ? ' is-on' : '') + '" data-act="design-group" data-group="' + U.attr(group) + '">' + U.esc(group) + '<span>' + count + '</span></button>');
    });

    var cards = list.map(function (card) {
      return cardHtml(card, saved[card.id]);
    }).join('');

    section.innerHTML = [
      '<div class="bd-section bd-design">',
      '  <header class="bd-section__head">',
      '    <div class="bd-section__intro">',
      '      <p class="bd-kicker"><span></span>DESIGN ROOM · TAROT<span></span></p>',
      '      <h1 class="bd-page-title">设计室<span class="bd-page-title__count">78</span></h1>',
      '      <p class="bd-page-desc">78 张塔罗，每张都有正位与逆位两条设计提示。选一张，写下你想到的候选物种和理由；它们会成为下一件作品、下一份标本，或下一个系列的起点。</p>',
      '    </div>',
      '    <button class="bd-btn bd-btn--gold" data-act="design-random">' + BD.ICON.star + '抽卡占卜</button>',
      '  </header>',
      '  <div class="bd-design__stats">',
      '    <div class="bd-design__meter"><span>已填写</span><b>' + filled + '</b><i>/ ' + deck.length + '</i></div>',
      '    <p class="bd-hint">' + (ro ? '这里是站长用塔罗做的设计推演；可以点开看每张牌的含义与已选物种。' : '点开任意一张牌，填入候选物种与原因；保存后会自动进入发布数据。') + '</p>',
      '  </div>',
      '  <div class="bd-toolbar">',
      '    <div class="bd-search-inline">',
      '      <span class="bd-searchbox__icon">' + BD.ICON.search + '</span>',
      '      <input class="bd-input" data-role="design-filter" value="' + U.attr(filterState.q) + '" placeholder="按牌名、含义或候选物种查找…" aria-label="筛选塔罗">',
      '    </div>',
      '    <div class="bd-chips">' + chips.join('') + '</div>',
      '  </div>',
      '  <div class="bd-tarot-grid">',
      cards || BD.emptyHtml('没有找到牌', '换一个关键词，或点「全部」看整套 78 张。', '', ''),
      '  </div>',
      '</div>'
    ].join('\n');
  };

  BD.filterDesign = function (value) {
    filterState.q = String(value || '');
    BD.renderDesign();
    var input = BD.root.querySelector('[data-role="design-filter"]');
    if (input && input.value !== filterState.q) input.value = filterState.q;
  };

  BD.on('design-group', function (el) {
    filterState.group = el.getAttribute('data-group') || '';
    BD.renderDesign();
  });

  function spreadVisual(card, entry) {
    var photo = entryPhoto(entry);
    var art = photo ? '' : ((BD.TAROT_ART && BD.TAROT_ART[card.id]) || '');
    if (photo) return '<img class="bd-spread__photo" src="' + U.attr(photo) + '" alt="' + U.attr(card.name) + '">';
    if (art) return art;
    return '<div class="bd-spread__blank"><span>' + U.esc(card.numeral) + '</span><b>' + U.esc(card.symbol) + '</b><strong>' + U.esc(card.name) + '</strong><i>' + U.esc(card.en) + '</i></div>';
  }

  function spreadCardsHtml(items) {
    return items.map(function (item, index) {
      return '<div class="bd-spread-card" data-index="' + index + '">' +
        '<div class="bd-spread-card__inner">' +
        '<div class="bd-spread-card__face bd-spread-card__back"><span>✦</span><i>北斗</i></div>' +
        '<div class="bd-spread-card__face bd-spread-card__front ' + suitClass(item.card) + '">' +
        '<span class="bd-spread-card__pos">' + U.esc(item.position) + '</span>' +
        '<div class="bd-spread-card__art' + (item.reversed ? ' is-rev' : '') + '">' + spreadVisual(item.card, item.entry) + '</div>' +
        '<div class="bd-spread-card__caption"><b>' + U.esc(item.card.name) + '</b><span>' + (item.reversed ? '逆位' : '正位') + '</span></div>' +
        '</div>' +
        '</div></div>';
    }).join('');
  }

  function spreadReadingHtml(items) {
    var lines = items.map(function (item) {
      var lineCands = candidatesOf(item.entry).map(function (cand) { return cand.species; }).filter(Boolean);
      return '<div class="bd-spread-line">' +
        '<div class="bd-spread-line__head"><b>' + U.esc(item.position) + ' · ' + U.esc(item.card.name) + '</b><span>' + (item.reversed ? '逆位' : '正位') + '</span></div>' +
        '<p>' + U.esc(item.meaning) + '</p>' +
        (lineCands.length ? '<p class="bd-spread-line__cand">候选：' + U.esc(lineCands.join('、')) + '</p>' : '') +
        '<button class="bd-mini" data-act="spread-open" data-id="' + U.attr(item.card.id) + '">查看这张牌</button>' +
        '</div>';
    }).join('');
    var synth = '把三张牌连起来看：' + items.map(function (item) {
      return item.position + '是「' + item.card.name + '（' + (item.reversed ? '逆位' : '正位') + '）」，它提示' + U.clampText(item.meaning, 110);
    }).join('；') + '。这条线从「' + items[0].card.name + '」出发，经过「' + items[1].card.name + '」的转折，最后落到「' + items[2].card.name + '」的方向。做设计时，可以先处理过去留下的问题，再用现在这张牌的方法，最后看未来那张牌的方向是否成立。';
    var names = [];
    items.forEach(function (item) {
      candidatesOf(item.entry).forEach(function (cand) {
        var species = String(cand.species || '').trim();
        if (species && names.indexOf(species) < 0) names.push(species);
      });
    });
    var candText = names.length
      ? '<p><b>三张牌记下的候选：</b>' + U.esc(names.join('、')) + '。可以试着把它们分别放到过去、现在、未来的位置上，看看哪一组关系最成立。</p>'
      : '';
    return '<div class="bd-spread__reading">' + lines +
      '<div class="bd-spread__synth"><h4>综合解读</h4><p>' + U.esc(synth) + '</p>' + candText +
      '<p class="bd-hint">塔罗只作设计提示，不是预测。</p></div>' +
      '</div>';
  }

  BD.openSpread = function (auto) {
    var deck = (BD.TAROT || []).slice();
    if (deck.length < 3) return;
    var picked = [];
    while (picked.length < 3) {
      var index = Math.floor(Math.random() * deck.length);
      picked.push(deck.splice(index, 1)[0]);
    }
    var positions = ['过去', '现在', '未来'];
    var saved = entries();
    var items = picked.map(function (card, index) {
      var reversed = Math.random() < 0.5;
      var entry = saved[card.id] || {};
      return {
        card: card,
        reversed: reversed,
        entry: entry,
        position: positions[index],
        meaning: reversed ? card.reversed : card.upright
      };
    });
    var body = [
      '<div class="bd-spread" data-role="spread">',
      '  <div class="bd-spread__cards">' + spreadCardsHtml(items) + '</div>',
      '  <p class="bd-spread__hint">心里想着一个设计问题，点下面的「洗牌抽牌」。三张牌分别对应过去、现在、未来。</p>',
      spreadReadingHtml(items),
      '</div>'
    ].join('');
    BD.modal.open({
      title: '三张牌占卜',
      kicker: 'TAROT · PAST / PRESENT / FUTURE',
      size: 'wide',
      body: body,
      footer: '<button class="bd-btn bd-btn--gold" data-act="spread-deal" data-role="spread-deal">' + BD.ICON.star + '洗牌抽牌</button>' +
        '<button class="bd-btn bd-btn--ghost" data-act="close-modal">合上</button>'
    });
    var root = BD.modalRoot();
    if (!root) return;
    root.__spreadDealt = false;
    if (auto) {
      setTimeout(function () {
        if (root.parentNode) BD.dealSpread(root);
      }, 260);
    }
  };

  BD.dealSpread = function (root) {
    root = root || BD.modalRoot();
    if (!root) return;
    var spread = root.querySelector('[data-role="spread"]');
    var button = root.querySelector('[data-role="spread-deal"]');
    if (!spread) return;
    if (root.__spreadDealt) return;
    spread.classList.add('is-shuffling');
    if (button) {
      button.disabled = true;
      button.innerHTML = BD.ICON.star + '洗牌中…';
    }
    setTimeout(function () {
      if (!root.parentNode) return;
      spread.classList.remove('is-shuffling');
      var cards = spread.querySelectorAll('.bd-spread-card');
      Array.prototype.forEach.call(cards, function (el, index) {
        setTimeout(function () {
          if (root.parentNode) el.classList.add('is-revealed');
        }, index * 170);
      });
      setTimeout(function () {
        if (!root.parentNode) return;
        spread.classList.add('is-revealed');
        root.__spreadDealt = true;
        if (button) {
          button.disabled = false;
          button.innerHTML = BD.ICON.star + '再抽一次';
        }
      }, 950);
    }, 800);
  };

  BD.on('design-random', function () {
    BD.openSpread(false);
  });

  BD.on('spread-deal', function () {
    var root = BD.modalRoot();
    if (!root) return;
    if (root.__spreadDealt) {
      BD.openSpread(true);
      return;
    }
    BD.dealSpread(root);
  });

  BD.on('spread-open', function (el) {
    var id = el.getAttribute('data-id');
    BD.modal.close();
    BD.openDesignCard(id);
  });

  BD.on('design-open', function (el) {
    BD.openDesignCard(el.getAttribute('data-id'));
  });

  BD.openDesignCard = function (id) {
    var card = cardById(id);
    if (!card) return;
    var saved = entries();
    var entry = saved[card.id] || {};
    var ro = !!(BD.readOnly && BD.readOnly());
    var photo = entryPhoto(entry);
    var defaultArt = (!photo && BD.TAROT_ART && BD.TAROT_ART[card.id]) ? BD.TAROT_ART[card.id] : '';
    var candidates = candidatesOf(entry);
    var editorCandidates = candidates.length ? candidates : [{ id: '', species: '', reason: '' }];
    var filled = hasContent(entry);

    var body = [
      '<div class="bd-design-sheet ' + suitClass(card) + '">',
      '  <div class="bd-design-sheet__hero">',
      '    <div class="bd-design-sheet__mark"><span>' + U.esc(card.numeral) + '</span><b>' + U.esc(card.symbol) + '</b><i>' + U.esc(card.group) + '</i></div>',
      '    <div class="bd-design-sheet__title"><p class="bd-kicker">' + U.esc(card.group) + ' · TAROT</p><h3>' + U.esc(card.name) + '</h3><p class="bd-design-sheet__en">' + U.esc(card.en) + '</p></div>',
      '  </div>',
      '  <div class="bd-design-photo">',
      '    <div class="bd-design-photo__head"><h4>牌面配图</h4><span>' + (photo ? '站长上传的图' : (defaultArt ? '默认牌面' : (ro ? '还没有配图' : '可以上传一张'))) + '</span></div>',
      ro
        ? (photo
          ? '<div class="bd-design-photo__view"><img src="' + U.attr(photo) + '" alt="' + U.attr(card.name) + ' 配图"><button class="bd-mini" data-act="design-photo-open" data-id="' + U.attr(card.id) + '">查看大图</button></div>'
          : (defaultArt
            ? '<div class="bd-design-photo__default">' + defaultArt + '</div><button class="bd-mini bd-design-photo__zoom" data-act="design-photo-open" data-id="' + U.attr(card.id) + '">查看大图</button>'
            : '<p class="bd-hint">这张牌还没有配图。</p>'))
        : (defaultArt
          ? '<div class="bd-design-photo__default">' + defaultArt + '</div><button class="bd-mini bd-design-photo__zoom" data-act="design-photo-open" data-id="' + U.attr(card.id) + '">查看大图</button><p class="bd-hint">这是默认牌面；上传后会替换它。</p>'
          : '') +
          kit.photoPanelHtml(entry, '给这张牌配一张图：牌面、手稿、参考照片都可以；发布时会一起上传。') +
          (photo ? '<button class="bd-mini bd-design-photo__zoom" data-act="design-photo-open" data-id="' + U.attr(card.id) + '">查看大图</button>' : ''),
      '  </div>',
      '  <div class="bd-meaning-grid">',
      '    <section class="bd-meaning bd-meaning--up"><h4><span>正位</span> UPRIGHT</h4><p>' + U.esc(card.upright) + '</p></section>',
      '    <section class="bd-meaning bd-meaning--rev"><h4><span>逆位</span> REVERSED</h4><p>' + U.esc(card.reversed) + '</p></section>',
      '  </div>',
      '  <div class="bd-design-entry">',
      '    <h4>候选物种与原因 <span class="bd-design-entry__note">可以写多个</span></h4>',
      ro
        ? (candidates.length
          ? '<div class="bd-candidate-view">' + candidates.map(function (cand, index) {
            return '<div class="bd-candidate-item"><b>' + (index + 1) + '. ' + U.esc(cand.species || '未命名') + '</b><p>' + U.esc(cand.reason || '—') + '</p></div>';
          }).join('') + '</div>'
          : '<p class="bd-hint">站长还没有为这张牌填写候选物种。</p>')
        : '<div data-role="candidate-list">' + editorCandidates.map(candidateRowHtml).join('') + '</div>' +
          '<button type="button" class="bd-btn bd-btn--small bd-btn--ghost bd-design-add" data-act="design-add-candidate">' + BD.ICON.plus + '再写一个候选</button>',
      '  </div>',
      '</div>'
    ].join('');

    var footer = '<button class="bd-btn bd-btn--ghost" data-act="close-modal">合上</button>';
    if (!ro) {
      if (filled) footer = '<button class="bd-btn bd-btn--danger-ghost" data-act="design-clear" data-id="' + U.attr(card.id) + '">' + BD.ICON.trash + '清空</button><span class="bd-spacer"></span>' + footer;
      footer += '<button class="bd-btn bd-btn--gold" data-act="design-save" data-id="' + U.attr(card.id) + '">' + BD.ICON.check + '保存这一张</button>';
    }

    BD.modal.open({
      title: card.name,
      kicker: 'TAROT · ' + card.group,
      size: 'wide',
      body: body,
      footer: footer
    });

    if (!ro) {
      var root = BD.modalRoot();
      var photoState = { photoId: entry.photoId || '', photoUrl: entry.photoUrl || '', newPhoto: null, cleared: false };
      if (root) {
        root.__photoState = photoState;
        kit.bindPhoto(root, photoState);
      }
    }
  };

  BD.on('design-save', function (el) {
    var id = el.getAttribute('data-id');
    var root = BD.modalRoot();
    if (!root) return;
    var candidates = [];
    Array.prototype.forEach.call(root.querySelectorAll('[data-candidate]'), function (row) {
      var species = (row.querySelector('[data-field="candidate-species"]').value || '').trim();
      var reason = (row.querySelector('[data-field="candidate-reason"]').value || '').trim();
      if (!species && !reason) return;
      candidates.push({
        id: row.getAttribute('data-id') || U.uid('cd'),
        species: species,
        reason: reason
      });
    });
    var saved = entries();
    var existing = saved[id] || {};
    var photoId = existing.photoId || '';
    var photoUrl = existing.photoUrl || '';
    var photoState = root.__photoState || { newPhoto: null, cleared: false, photoUrl: photoUrl };

    if (photoState.newPhoto) {
      if (photoId) BD.photos.remove(photoId);
      photoId = BD.photos.put(photoState.newPhoto);
      photoUrl = '';
    } else if (photoState.cleared) {
      if (photoId) BD.photos.remove(photoId);
      photoId = '';
      photoUrl = '';
    } else if (photoState.photoUrl && photoState.photoUrl !== photoUrl) {
      if (photoId) BD.photos.remove(photoId);
      photoId = '';
      photoUrl = photoState.photoUrl;
    }

    if (!candidates.length && !photoId && !photoUrl) {
      delete saved[id];
    } else {
      saved[id] = {
        candidates: candidates,
        species: candidates[0] ? candidates[0].species : '',
        reason: candidates[0] ? candidates[0].reason : '',
        photoId: photoId,
        photoUrl: photoUrl,
        updatedAt: new Date().toISOString()
      };
    }
    BD.markChanged();
    BD.saveState();
    BD.modal.close();
    BD.renderDesign();
    BD.toast(candidates.length || photoId || photoUrl ? '已保存这张牌' : '已清空');
  });

  BD.on('design-add-candidate', function () {
    var root = BD.modalRoot();
    if (!root) return;
    var list = root.querySelector('[data-role="candidate-list"]');
    if (!list) return;
    var count = list.querySelectorAll('[data-candidate]').length;
    list.insertAdjacentHTML('beforeend', candidateRowHtml({}, count));
    renumberCandidates(root);
    var inputs = list.querySelectorAll('[data-field="candidate-species"]');
    if (inputs[inputs.length - 1] && inputs[inputs.length - 1].focus) inputs[inputs.length - 1].focus();
  });

  BD.on('design-remove-candidate', function (el) {
    var root = BD.modalRoot();
    var row = el.closest ? el.closest('.bd-candidate') : null;
    if (!root || !row) return;
    var list = row.parentNode;
    row.parentNode.removeChild(row);
    if (list && !list.querySelector('[data-candidate]')) list.innerHTML = candidateRowHtml({}, 0);
    renumberCandidates(root);
  });

  BD.on('design-clear', function (el) {
    var id = el.getAttribute('data-id');
    var saved = entries();
    var entry = saved[id];
    if (!entry) return;
    if (!window.confirm('清空这张牌的候选物种、原因和配图？')) return;
    if (entry.photoId) BD.photos.remove(entry.photoId);
    delete saved[id];
    BD.markChanged();
    BD.saveState();
    BD.modal.close();
    BD.renderDesign();
    BD.toast('已清空');
  });

  BD.on('design-photo-open', function (el) {
    var id = el.getAttribute('data-id');
    var card = cardById(id);
    var entry = entries()[id] || {};
    var src = entryPhoto(entry);
    if (!src && BD.TAROT_ART && BD.TAROT_ART[id]) {
      src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(BD.TAROT_ART[id]);
    }
    if (!card || !src) return;
    BD.openImageLightbox(src, card.name + ' · 牌面配图', false);
  });
})(window.Beidou = window.Beidou || {});


/* ===== 60-app.js ===== */
/* 北斗杂货铺 · 设置、备份、挂载 */
(function (BD) {
  'use strict';

  var U = BD.util;

  function counts() {
    var st = BD.getState();
    return {
      specimens: st.specimens.length,
      books: st.books.length,
      goods: st.goods.length,
      notes: st.notes.length,
      essays: st.essays.length,
      photos: Object.keys(BD.photos.data).length
    };
  }

  function storageLabel() {
    var base = BD.storage.label();
    if (BD.storage.mode === 'xhs') return base + '；照片同样存于容器缓存';
    if (BD.photos.mode === 'idb') return base + '；照片存于 IndexedDB';
    if (BD.photos.mode === 'local') return base + '；照片退回浏览器本地存储';
    return base + '；照片仅在本次会话';
  }

  /* 公开网站默认只读：只有配置了 GitHub token 的站长设备可以编辑/发布 */
  BD.readOnly = function () {
    if (!BD.config.visitorMode) return false;
    if (!BD.cloud || !BD.cloud.enabled) return false;
    return !BD.cloud.isPublisher();
  };

  function syncStatusText() {
    var cfg = BD.cloud && BD.cloud.getConfig ? BD.cloud.getConfig() : null;
    var meta = BD.getState().meta || {};
    var parts = [];
    if (cfg && cfg.repo) {
      parts.push('仓库 ' + cfg.repo + ' · 分支 ' + (cfg.branch || 'main'));
    } else {
      parts.push('还没有配置仓库');
    }
    parts.push(cfg && cfg.token ? '已保存 token，可发布' : '没有 token，当前只读');
    if (meta.publishedAt) {
      parts.push('上次发布 ' + String(meta.publishedAt).slice(0, 16).replace('T', ' '));
    }
    if (BD.cloud && BD.cloud.lastError) parts.push('上次错误：' + BD.cloud.lastError);
    return parts.join(' · ');
  }

  function syncField(name, label, value, type, placeholder) {
    return '<label class="bd-field-label">' + U.esc(label) +
      '<input class="bd-input" type="' + (type || 'text') + '" data-sync="' + name + '" value="' + U.attr(value || '') + '" placeholder="' + U.attr(placeholder || '') + '"' +
      (name === 'token' ? ' autocomplete="off" spellcheck="false"' : '') + '>' +
      '</label>';
  }

  function readSyncForm(root) {
    function value(name) {
      var el = root.querySelector('[data-sync="' + name + '"]');
      return el ? el.value.trim() : '';
    }
    return {
      repo: value('repo'),
      branch: value('branch'),
      token: value('token'),
      siteBase: value('siteBase'),
      dataPath: value('dataPath'),
      photosDir: value('photosDir')
    };
  }

  /* ---------- 发布状态 ---------- */
  BD.localChanged = false;

  BD.markChanged = function () {
    BD.localChanged = true;
    var st = BD.getState();
    if (st) st.meta = Object.assign({}, st.meta || {}, { changedAt: new Date().toISOString() });
    BD.updatePublishButton();
  };

  BD.updatePublishButton = function () {
    var btn = BD.root && BD.root.querySelector('[data-role="publish-btn"]');
    if (!btn) return;
    var show = !!(BD.cloud && BD.cloud.enabled && BD.cloud.isPublisher());
    if (show) {
      btn.removeAttribute('hidden');
    } else {
      btn.setAttribute('hidden', 'hidden');
    }
    var dot = btn.querySelector('[data-role="publish-dot"]');
    if (dot) {
      if (BD.localChanged) dot.removeAttribute('hidden');
      else dot.setAttribute('hidden', 'hidden');
    }
    btn.setAttribute('title', BD.localChanged ? '有未发布的修改 · 发布到线上' : '发布到线上');
  };

  BD.syncLocalChanged = function () {
    var meta = (BD.getState() && BD.getState().meta) || {};
    BD.localChanged = !!(meta.changedAt && (!meta.publishedAt || meta.changedAt > meta.publishedAt));
  };

  function publishNow(opts) {
    var o = opts || {};
    if (!BD.cloud || !BD.cloud.enabled) {
      if (o.onError) o.onError(new Error('当前版本不能联网发布'));
      return Promise.reject(new Error('offline'));
    }
    var cfg = BD.cloud.getConfig ? BD.cloud.getConfig() : null;
    if (!cfg || !cfg.token) {
      if (o.onError) o.onError(new Error('还没有配置 GitHub token'));
      return Promise.reject(new Error('no-token'));
    }
    var button = o.button || null;
    var original = button ? button.innerHTML : '';
    if (button) {
      button.disabled = true;
      button.innerHTML = '发布中…';
    }
    function restore() {
      if (button) {
        button.disabled = false;
        button.innerHTML = original;
      }
    }
    function progress(text) {
      if (o.status) o.status.textContent = text;
    }
    progress('准备发布…');
    return BD.cloud.publish(progress).then(function (result) {
      restore();
      BD.updatePublishButton();
      if (o.onSuccess) o.onSuccess(result);
      return result;
    }).catch(function (err) {
      restore();
      var message = err && err.message ? err.message : String(err);
      if (o.status) o.status.textContent = '发布失败：' + message;
      if (o.onError) o.onError(err);
      throw err;
    });
  }

  function emptyState() {
    var base = BD.defaultState();
    base.specimens = [];
    base.books = [];
    base.goods = [];
    base.notes = [];
    base.essays = [];
    base.ui.coverSeen = true;
    return base;
  }

  function exportPayload() {
    return {
      app: 'beidou-shop',
      version: 1,
      exportedAt: new Date().toISOString(),
      state: BD.getState(),
      photos: BD.photos.data
    };
  }

  BD.on('export-data', function () {
    var json = JSON.stringify(exportPayload());
    if (BD.downloadJson && BD.config.download) {
      var done = false;
      try {
        done = BD.downloadJson(json, 'beidou-shop-' + U.today().replace(/-/g, '') + '.json');
      } catch (err) {
        done = false;
      }
      if (done) {
        BD.toast('备份文件已开始下载');
        return;
      }
    }
    BD.modal.open({
      title: '复制这份备份',
      kicker: 'BACKUP · JSON',
      size: 'wide',
      body: [
        '<p class="bd-hint">离线小工具不能直接下载文件。请长按下面的文本全选、复制，粘贴到电脑的记事本里保存为 <code>.json</code>；下次在「导入备份」里选这个文件即可。</p>',
        '<textarea class="bd-input bd-textarea bd-backup-text" rows="14" readonly data-role="backup-text">' + U.esc(json) + '</textarea>'
      ].join(''),
      footer: '<button class="bd-btn bd-btn--gold" data-act="close-modal">记下了</button>'
    });
    var area = BD.modalRoot().querySelector('[data-role="backup-text"]');
    if (area) {
      area.focus();
      area.select && area.select();
    }
  });

  function importPayload(text) {
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      BD.toast('这不是有效的备份文件');
      return;
    }
    if (!parsed || parsed.app !== 'beidou-shop' || !parsed.state) {
      BD.toast('备份格式不匹配');
      return;
    }
    if (!window.confirm('导入会覆盖当前的全部档案、便签与随笔，确定继续吗？')) return;
    var photoCount = parsed.photos ? Object.keys(parsed.photos).length : 0;
    BD.photos.importAll(parsed.photos || {}, function () {
      BD.replaceState(parsed.state);
      BD.markChanged();
      BD.saveState();
      BD.modal.close();
      BD.refresh();
      BD.setPage('home');
      BD.toast('已导入 ' + (photoCount ? photoCount + ' 张图片，' : '') + '内容恢复完成');
    });
  }

  BD.on('import-file', function () {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.style.display = 'none';
    (BD.root || document.body).appendChild(input);
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (!file) { if (input.parentNode) input.parentNode.removeChild(input); return; }
      var reader = new FileReader();
      reader.onload = function () {
        if (input.parentNode) input.parentNode.removeChild(input);
        importPayload(String(reader.result || ''));
      };
      reader.onerror = function () {
        if (input.parentNode) input.parentNode.removeChild(input);
        BD.toast('读取文件失败');
      };
      reader.readAsText(file);
    });
    input.click();
  });

  BD.on('open-import-text', function () {
    BD.modal.open({
      title: '粘贴备份文本',
      kicker: 'RESTORE',
      size: 'wide',
      body: [
        '<p class="bd-hint">把之前复制出来的备份 JSON 整段粘贴进来。</p>',
        '<textarea class="bd-input bd-textarea" rows="10" data-role="import-text" placeholder=\'{"app":"beidou-shop", ...}\'></textarea>'
      ].join(''),
      footer: '<button class="bd-btn bd-btn--ghost" data-act="close-modal">取消</button>' +
        '<button class="bd-btn bd-btn--gold" data-act="do-import-text">导入</button>'
    });
  });

  BD.on('do-import-text', function () {
    var area = BD.modalRoot().querySelector('[data-role="import-text"]');
    if (!area || !area.value.trim()) { BD.toast('还没有粘贴内容'); return; }
    importPayload(area.value.trim());
  });

  BD.on('clear-all', function () {
    if (!window.confirm('清空所有标本、书房、货架、便签与随笔？图片也会一起删除，且不可恢复。')) return;
    var state = emptyState();
    var keys = Object.keys(BD.photos.data);
    keys.forEach(function (key) { BD.photos.remove(key); });
    BD.storage.blockWrites = false;
    BD.storage.readFailed = false;
    BD.storage.warned = false;
    BD.replaceState(state);
    BD.markChanged();
    BD.saveState();
    BD.modal.close();
    BD.refresh();
    BD.setPage('home');
    BD.toast('已经清空，可以重新开始了');
  });

  BD.on('load-demo', function () {
    if (!window.confirm('载入一组示例档案？当前内容会被替换。')) return;
    BD.replaceState(BD.defaultState());
    BD.markChanged();
    BD.saveState();
    BD.modal.close();
    BD.refresh();
    BD.setPage('home');
    BD.toast('示例已就位');
  });

  BD.on('replay-curtain', function () {
    BD.modal.close();
    var curtain = BD.root.querySelector('[data-role="curtain"]');
    if (!curtain) return;
    curtain.removeAttribute('hidden');
    curtain.classList.remove('is-open');
    void curtain.offsetWidth;
  });

  BD.on('toggle-theme', function () {
    var next = BD.getTheme() === 'day' ? 'night' : 'day';
    BD.setTheme(next);
    BD.toast(next === 'day' ? '日间模式' : '夜间模式');
  });

  BD.on('open-curtain', function () {    var curtain = BD.root.querySelector('[data-role="curtain"]');
    if (!curtain) return;
    curtain.classList.add('is-open');
    BD.getState().ui.coverSeen = true;
    BD.saveState();
    var delay = 1600;
    try {
      if (window.matchMedia && window.matchMedia('(max-width: 820px)').matches) delay = 1250;
    } catch (err) {}
    setTimeout(function () {
      if (curtain.classList.contains('is-open')) curtain.setAttribute('hidden', 'hidden');
      var input = BD.root.querySelector('[data-role="home-search"]');
      if (input && typeof input.blur === 'function') input.blur();
    }, delay);
  });

  BD.openSettings = function () {
    var c = counts();
    var isOffline = !BD.config.search;
    var ro = BD.readOnly();
    var cloudEnabled = !!(BD.cloud && BD.cloud.enabled);
    var cfg = cloudEnabled ? (BD.cloud.getConfig() || {}) : {};
    var meta = BD.getState().meta || {};
    var adminOpen = ro ? '' : ' open';

    var syncBlock = cloudEnabled ? [
      '  <section class="bd-settings__block">',
      '    <h3>线上同步 · GitHub</h3>',
      '    <p class="bd-hint">站长在自己的设备上配置一次。发布后，打开网页版的所有人都会看到同一份图鉴；访客只读，不需要 token。</p>',
      '    <div class="bd-form bd-form--two bd-syncform">',
      syncField('repo', '仓库（owner/repo）', cfg.repo, 'text', 'winni/beidou-shop'),
      syncField('branch', '分支', cfg.branch || 'main', 'text', 'main'),
      syncField('siteBase', '站点地址（用于读取线上数据）', cfg.siteBase, 'text', 'https://winni.github.io/beidou-shop/'),
      syncField('dataPath', '数据文件路径', cfg.dataPath || 'data/site.json', 'text', 'data/site.json'),
      syncField('photosDir', '照片目录', cfg.photosDir || 'data/photos', 'text', 'data/photos'),
      syncField('token', 'Fine-grained token（只存本机）', cfg.token, 'password', 'github_pat_…'),
      '    </div>',
      '    <div class="bd-settings__row">',
      '      <button class="bd-btn bd-btn--ghost" data-act="sync-save">保存配置</button>',
      '      <button class="bd-btn bd-btn--ghost" data-act="sync-test">' + BD.ICON.check + '测试连接</button>',
      '      <button class="bd-btn bd-btn--gold" data-act="sync-publish">' + BD.ICON.upload + '发布到线上</button>',
      '      <button class="bd-btn bd-btn--ghost" data-act="sync-pull">' + BD.ICON.download + '从线上读取</button>',
      '      <button class="bd-btn bd-btn--danger-ghost" data-act="sync-clear">清除 token</button>',
      '    </div>',
      '    <p class="bd-hint" data-role="sync-status">' + U.esc(syncStatusText()) + '</p>',
      '    <p class="bd-hint">token 获取：GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens，只勾选这个仓库，权限选 <b>Contents: Read and write</b>。token 只存在这台设备的浏览器里，不会写进网页或仓库；泄露后到 GitHub 撤销即可。</p>',
      '    <p class="bd-hint">发布后 GitHub Pages 需要约 1 分钟重新构建；访客刷新页面即可看到新内容。照片会作为独立文件提交，仓库建议控制在 1GB 以内。</p>',
      '  </section>'
    ].join('') : [
      '  <section class="bd-settings__block">',
      '    <h3>线上同步</h3>',
      '    <p class="bd-hint">离线小工具不能联网同步。请在桌面网页版配置 GitHub 发布；这里的内容只保存在本机。</p>',
      '  </section>'
    ].join('');

    BD.modal.open({
      title: '备份与设置',
      kicker: 'THE LEDGER',
      size: 'wide',
      body: [
        '<div class="bd-settings">',
        '  <section class="bd-settings__block">',
        '    <h3>这间屋子</h3>',
        '    <div class="bd-statgrid">',
        '      <div><b>' + c.specimens + '</b><span>标本</span></div>',
        '      <div><b>' + c.books + '</b><span>册子</span></div>',
        '      <div><b>' + c.goods + '</b><span>周边</span></div>',
        '      <div><b>' + (c.notes + c.essays) + '</b><span>便签与随笔</span></div>',
        '      <div><b>' + c.photos + '</b><span>张照片</span></div>',
        '    </div>',
        '    <p class="bd-hint">照片存放：' + U.esc(storageLabel()) + '。换设备时，站长用「发布到线上」；访客打开网页会自动读取线上版本。</p>',
        BD.storage.blockWrites ? '    <p class="bd-warn">当前无法写入本地数据（读取失败或容器版本过低），编辑只在本次打开期间有效。请立即导出备份；确认不需要旧数据后，可用下方「清空所有内容」重新开始。</p>' : '',
        ro ? '    <p class="bd-hint bd-readonly-hint" data-role="readonly-hint">你现在是访客浏览模式：这些内容由站长发布，不能在这里修改。若你是站长，展开下方「站长入口」填写 token。</p>' : '',
        '  </section>',
        '  <details class="bd-admin"' + adminOpen + '>',
        '    <summary>站长入口 · 发布、备份与示例</summary>',
        '    <div class="bd-admin__body">',
        syncBlock,
        '      <section class="bd-settings__block">',
        '        <h3>本地备份与迁移</h3>',
        '        <div class="bd-settings__row">',
        '          <button class="bd-btn bd-btn--ghost" data-act="export-data">' + BD.ICON.download + '导出全部数据</button>',
        '          <button class="bd-btn bd-btn--ghost" data-act="import-file">' + BD.ICON.upload + '导入备份文件</button>',
        '          <button class="bd-btn bd-btn--ghost" data-act="open-import-text">粘贴备份文本</button>',
        '        </div>',
        '        <p class="bd-hint">导出的是一个 JSON 文件，包含全部文字和压缩后的照片。导入会覆盖当前内容。</p>',
        '      </section>',
        '      <section class="bd-settings__block">',
        '        <h3>开场与示例</h3>',
        '        <div class="bd-settings__row">',
        '          <button class="bd-btn bd-btn--ghost" data-act="replay-curtain">重看帷幕</button>',
        '          <button class="bd-btn bd-btn--ghost" data-act="load-demo">载入示例档案</button>',
        '          <button class="bd-btn bd-btn--danger-ghost" data-act="clear-all">清空所有内容</button>',
        '        </div>',
        '      </section>',
        '    </div>',
        '  </details>',
        '  <section class="bd-settings__block">',
        '    <h3>关于</h3>',
        '    <p class="bd-about-text">北斗杂货铺 v' + BD.version + '。一间收着标本、书页、手作和一点夜色的铺子。' +
        (meta.publishedAt ? '当前展示的是 ' + U.esc(String(meta.publishedAt).slice(0, 16).replace('T', ' ')) + ' 发布的线上版本。' : '') +
        '资料检索使用百度百科公开接口；检索到的文字与图片请留意原始授权，正式收录前建议核对并改写。' +
        (isOffline ? '当前为离线小工具版本：不能联网检索，也不能下载文件，请用「粘贴备份」方式迁移数据。' : '') +
        '</p>',
        '  </section>',
        '</div>'
      ].join(''),
      footer: '<button class="bd-btn bd-btn--gold" data-act="close-modal">合上账本</button>'
    });
  };

  BD.on('open-settings', function () { BD.openSettings(); });

  /* ---------- 线上同步动作 ---------- */
  BD.on('sync-save', function () {
    var root = BD.modalRoot();
    if (!root) return;
    var form = readSyncForm(root);
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(form.repo)) {
      BD.toast('仓库格式应为 owner/repo');
      return;
    }
    BD.cloud.saveConfig(form);
    BD.guestbookRepo = form.repo;
    if (BD.guestbook) {
      BD.guestbook.repo = form.repo;
      BD.guestbook.loadedAt = 0;
    }
    BD.refresh();
    BD.updatePublishButton();
    var status = root.querySelector('[data-role="sync-status"]');
    if (status) status.textContent = '已保存 · ' + syncStatusText();
    var hint = root.querySelector('[data-role="readonly-hint"]');
    if (hint && BD.cloud.isPublisher()) hint.textContent = '已保存 token，站长模式已解锁，可以编辑和发布。';
    BD.toast('同步配置已保存');
  });

  BD.on('sync-test', function (el) {
    var root = BD.modalRoot();
    if (!root) return;
    if (!BD.cloud || !BD.cloud.enabled) { BD.toast('当前版本不能联网'); return; }
    var form = readSyncForm(root);
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(form.repo)) {
      BD.toast('仓库格式应为 owner/repo');
      return;
    }
    if (!form.token) { BD.toast('先填写 Fine-grained token'); return; }
    BD.cloud.saveConfig(form);
    var status = root.querySelector('[data-role="sync-status"]');
    var original = el.innerHTML;
    el.disabled = true;
    el.innerHTML = '测试中…';
    if (status) status.textContent = '正在连接 GitHub…';
    BD.cloud.test().then(function (info) {
      el.disabled = false;
      el.innerHTML = original;
      var text = '连接成功：' + info.repo + ' · 分支 ' + info.branch + ' · ' +
        (info.private ? '私有仓库' : '公开仓库');
      if (status) status.textContent = text;
      BD.toast('连接成功，可以发布');
    }).catch(function (err) {
      el.disabled = false;
      el.innerHTML = original;
      var message = err && err.message ? err.message : String(err);
      if (status) status.textContent = '连接失败：' + message;
      BD.toast('连接失败：' + message);
    });
  });

  BD.on('sync-publish', function (el) {
    var root = BD.modalRoot();
    if (!root) return;
    if (!BD.cloud || !BD.cloud.enabled) { BD.toast('当前版本不能联网发布'); return; }
    var form = readSyncForm(root);
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(form.repo)) {
      BD.toast('仓库格式应为 owner/repo');
      return;
    }
    if (!form.token) { BD.toast('发布需要填写 Fine-grained token'); return; }
    BD.cloud.saveConfig(form);
    var status = root.querySelector('[data-role="sync-status"]');
    publishNow({
      status: status,
      button: el,
      onSuccess: function (result) {
        if (status) {
          status.textContent = '已发布（新上传 ' + result.uploaded + ' 张照片）· ' +
            String(result.publishedAt).slice(0, 16).replace('T', ' ') + '。等 Pages 重建后访客可见。';
        }
        BD.refresh();
        BD.toast('已发布到线上，约 1 分钟后访客可见');
      },
      onError: function (err) {
        BD.toast('发布失败：' + (err && err.message ? err.message : err));
      }
    }).catch(function () {});
  });

  BD.on('quick-publish', function () {
    if (!BD.cloud || !BD.cloud.enabled) { BD.toast('当前版本不能联网发布'); return; }
    var cfg = BD.cloud.getConfig ? BD.cloud.getConfig() : null;
    if (!cfg || !cfg.token) {
      BD.toast('先在「站长入口」配置 GitHub token');
      BD.openSettings();
      return;
    }
    var pending = BD.localChanged ? '有未发布的修改。' : '内容可能已经是最新的。';
    BD.modal.open({
      title: '发布到线上',
      kicker: 'GITHUB · ' + U.esc(cfg.repo || ''),
      size: 'small',
      body: '<p class="bd-hint">' + U.esc(pending) + '发布后访客约 1 分钟可见；已经发布过的照片不会重复上传。</p>' +
        '<p class="bd-hint" data-role="quick-status">' + U.esc(syncStatusText()) + '</p>',
      footer: '<button class="bd-btn bd-btn--ghost" data-act="close-modal">先不发</button>' +
        '<button class="bd-btn bd-btn--gold" data-act="quick-publish-do">立即发布</button>'
    });
  });

  BD.on('quick-publish-do', function (el) {
    var root = BD.modalRoot();
    var status = root ? root.querySelector('[data-role="quick-status"]') : null;
    publishNow({
      status: status,
      button: el,
      onSuccess: function (result) {
        BD.modal.close();
        BD.refresh();
        BD.toast(result.uploaded ? '已发布 ' + result.uploaded + ' 张新照片，约 1 分钟后访客可见' : '已发布，约 1 分钟后访客可见');
      },
      onError: function (err) {
        BD.toast('发布失败：' + (err && err.message ? err.message : err));
      }
    }).catch(function () {});
  });

  BD.on('sync-pull', function () {
    if (!BD.cloud || !BD.cloud.enabled) { BD.toast('当前版本不能联网同步'); return; }
    BD.cloud.fetchRemote().then(function (payload) {
      if (!payload) { BD.toast('线上还没有可读取的图鉴'); return; }
      if (!window.confirm('用线上版本覆盖这台设备上的内容？当前未发布的修改会丢失。')) return;
      BD.cloud.applyRemote(payload);
      BD.modal.close();
      BD.toast('已读取线上图鉴');
    }).catch(function (err) {
      BD.toast('读取失败：' + (err && err.message ? err.message : err));
    });
  });

  BD.on('sync-clear', function () {
    if (!window.confirm('清除这台设备上的 GitHub 发布配置和 token？')) return;
    BD.cloud.clearConfig();
    BD.modal.close();
    BD.refresh();
    BD.toast('已清除同步配置');
  });

  BD.on('sync-apply', function () {
    if (!BD.cloud || !BD.cloud.remoteAvailable) return;
    BD.cloud.applyRemote(BD.cloud.remoteAvailable);
    BD.toast('已载入线上图鉴');
  });

  BD.on('sync-dismiss', function () {
    if (BD.cloud) BD.cloud.dismiss();
  });

  /* ---------- 图片放大与 bigdipper 水印 ---------- */
  function bakeWatermark(src, label, done) {
    var img = new Image();
    var settled = false;
    function finish(value) {
      if (settled) return;
      settled = true;
      done(value || '');
    }
    img.crossOrigin = 'anonymous';
    img.onload = function () {
      try {
        var max = 1800;
        var ratio = Math.min(1, max / Math.max(img.width, img.height));
        var w = Math.max(1, Math.round(img.width * ratio));
        var h = Math.max(1, Math.round(img.height * ratio));
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        if (!ctx) { finish(''); return; }
        ctx.drawImage(img, 0, 0, w, h);
        ctx.save();
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = '#ffffff';
        ctx.font = '600 ' + Math.max(22, Math.round(w / 26)) + 'px -apple-system, "Helvetica Neue", sans-serif';
        ctx.rotate(-Math.PI / 6);
        var stepX = Math.max(240, w / 2.6);
        var stepY = Math.max(110, h / 6);
        for (var y = -h; y < h * 2; y += stepY) {
          for (var x = -w; x < w * 2; x += stepX) {
            ctx.fillText(label, x, y);
          }
        }
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = '#f4e7c8';
        ctx.font = '600 ' + Math.max(20, Math.round(w / 30)) + 'px -apple-system, "Helvetica Neue", sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(label, w - 24, h - 20);
        ctx.restore();
        finish(canvas.toDataURL('image/jpeg', 0.9));
      } catch (err) {
        finish('');
      }
    };
    img.onerror = function () { finish(''); };
    img.src = src;
  }

  BD.closeLightbox = function () {
    var node = BD.root && BD.root.querySelector('[data-role="lightbox"]');
    if (!node) return false;
    if (node.parentNode) node.parentNode.removeChild(node);
    return true;
  };

  BD.openImageLightbox = function (src, caption, watermark) {
    if (!BD.root || !src) return;
    BD.closeLightbox();
    var wrap = document.createElement('div');
    wrap.innerHTML = '<div class="bd-lightbox" data-role="lightbox">' +
      '<div class="bd-lightbox__backdrop" data-act="close-lightbox"></div>' +
      '<button class="bd-iconbtn bd-lightbox__close" data-act="close-lightbox" aria-label="关闭">' + BD.ICON.close + '</button>' +
      '<div class="bd-lightbox__frame">' +
      '<img data-role="lightbox-img" src="' + U.attr(src) + '" alt="' + U.attr(caption || '图片') + '">' +
      (watermark ? '<span class="bd-lightbox__wm">bigdipper</span>' : '') +
      '</div>' +
      (caption ? '<p class="bd-lightbox__caption">' + U.esc(caption) + '</p>' : '') +
      '</div>';
    var node = wrap.firstChild;
    BD.root.appendChild(node);
    if (watermark) {
      var img = node.querySelector('[data-role="lightbox-img"]');
      bakeWatermark(src, 'bigdipper', function (dataUrl) {
        if (dataUrl && img) img.src = dataUrl;
      });
    }
  };

  BD.on('close-lightbox', function () {
    BD.closeLightbox();
  });

  /* ---------- 留言角：访客写 GitHub Issue，站长读取 ---------- */
  BD.guestbookRepo = '';
  BD.guestbook = {
    repo: '',
    label: 'guestbook',
    items: [],
    loading: false,
    error: '',
    loadedAt: 0
  };

  BD.guestbook.panelHtml = function () {
    if (!BD.config.search) return '';
    var g = BD.guestbook;
    var canWrite = !!g.repo;
    return '<section class="bd-panel bd-guestbook">' +
      '<div class="bd-panel__head">' +
      '<h2 class="bd-h2"><span class="bd-h2__no">04</span>留言角</h2>' +
      (canWrite ? '<button class="bd-btn bd-btn--small bd-btn--gold" data-act="guestbook-write">' + BD.ICON.feather + '写留言</button>' : '') +
      '</div>' +
      '<p class="bd-hint">' +
      (canWrite
        ? '访客可以在这里留言；留言会提交到 GitHub Issues，站长在 GitHub 上查看和回复。站长关闭 issue 后，留言会从这里消失。'
        : '站长还没有开通留言角。') +
      '</p>' +
      '<div data-role="guestbook-list">' + BD.guestbook.listHtml() + '</div>' +
      '<div class="bd-guestbook__foot">' +
      (canWrite ? '<button class="bd-mini" data-act="guestbook-refresh">刷新留言</button>' : '') +
      (canWrite ? '<button class="bd-mini" data-act="open-guestbook">在 GitHub 查看</button>' : '') +
      '</div>' +
      '</section>';
  };

  BD.guestbook.listHtml = function () {
    var g = BD.guestbook;
    if (g.error && !g.items.length) {
      return '<p class="bd-hint">留言加载失败：' + U.esc(g.error) + '</p>';
    }
    if (!g.items.length) {
      return '<p class="bd-hint">' + (g.loading ? '正在加载留言…' : '还没有留言，来写第一条。') + '</p>';
    }
    return g.items.map(function (item) {
      return '<article class="bd-guestmsg">' +
        '<p class="bd-guestmsg__meta">@' + U.esc(item.user) + ' · ' + U.esc(U.dateLabel(item.createdAt)) +
        (item.comments ? ' · ' + item.comments + ' 条回复' : '') + '</p>' +
        '<h4>' + U.esc(item.title) + '</h4>' +
        '<p>' + U.esc(U.clampText(item.body, 180)) + '</p>' +
        '<button class="bd-mini" data-act="open-guest-issue" data-url="' + U.attr(item.url) + '">在 GitHub 看这条</button>' +
        '</article>';
    }).join('');
  };

  BD.guestbook.renderList = function () {
    var node = BD.root && BD.root.querySelector('[data-role="guestbook-list"]');
    if (node) node.innerHTML = BD.guestbook.listHtml();
  };

  BD.guestbook.refresh = function (force) {
    var g = BD.guestbook;
    if (!BD.config.search || !g.repo || g.loading) return;
    if (!force && g.loadedAt && Date.now() - g.loadedAt < 60000) return;
    if (!BD.http || !BD.http.get) {
      g.error = '当前版本不能联网读取留言';
      g.renderList();
      return;
    }
    g.loading = true;
    g.error = '';
    var url = 'https://api.github.com/repos/' + g.repo + '/issues?state=open&per_page=30&sort=created&direction=desc';
    BD.http.get(url, {
      credentials: 'omit',
      headers: { Accept: 'application/vnd.github+json' }
    }, 12000).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (list) {
      g.items = (list || []).filter(function (issue) {
        if (!issue || issue.pull_request) return false;
        var title = String(issue.title || '');
        var labels = (issue.labels || []).map(function (label) { return label && label.name; });
        return title.indexOf('留言') === 0 || labels.indexOf('guestbook') >= 0;
      }).map(function (issue) {
        return {
          title: issue.title || '留言',
          body: issue.body || '',
          user: issue.user && issue.user.login ? issue.user.login : '访客',
          createdAt: issue.created_at || '',
          comments: issue.comments || 0,
          url: issue.html_url || ''
        };
      });
    }).catch(function (err) {
      g.error = err && err.message ? err.message : '网络错误';
    }).then(function () {
      g.loading = false;
      g.loadedAt = Date.now();
      g.renderList();
    });
  };

  BD.guestbook.autoRefresh = function () {
    var g = BD.guestbook;
    g.repo = g.repo || BD.guestbookRepo || (BD.cloud && BD.cloud.config && BD.cloud.config.repo) || '';
    /* GitHub Pages：从当前地址推导仓库，避免旧缓存里没有 repo 字段 */
    if (!g.repo && typeof location !== 'undefined' && /\.github\.io$/i.test(location.hostname || '')) {
      var owner = String(location.hostname || '').split('.')[0];
      var seg = String(location.pathname || '').split('/').filter(Boolean)[0];
      if (owner && seg) {
        g.repo = owner + '/' + seg;
        BD.guestbookRepo = g.repo;
      }
    }
    if (!g.repo) return;
    g.refresh(false);
  };

  BD.guestbook.openComposer = function () {
    var g = BD.guestbook;
    if (!g.repo) {
      BD.toast('站长还没有开通留言角');
      return;
    }
    BD.modal.open({
      title: '写留言',
      kicker: 'GUEST BOOK',
      size: 'small',
      body: [
        '<p class="bd-hint">留言会提交到 GitHub Issues，站长在 GitHub 上查看。提交需要登录 GitHub；如果没有账号，可以先把留言复制发给站长。</p>',
        '<label class="bd-field-label">昵称<input class="bd-input" data-field="guest-name" placeholder="怎么称呼你？（可留空）"></label>',
        '<label class="bd-field-label">留言<textarea class="bd-input bd-textarea" rows="6" data-field="guest-text" placeholder="想对站长说的话、想问的问题、想看到的图鉴……"></textarea></label>'
      ].join(''),
      footer: '<button class="bd-btn bd-btn--ghost" data-act="close-modal">取消</button>' +
        '<button class="bd-btn bd-btn--gold" data-act="guestbook-send">' + BD.ICON.arrow + '去 GitHub 发布</button>'
    });
  };

  BD.on('guestbook-write', function () {
    BD.guestbook.openComposer();
  });

  BD.on('guestbook-refresh', function () {
    BD.guestbook.loadedAt = 0;
    BD.guestbook.refresh(true);
  });

  BD.on('guestbook-send', function () {
    var root = BD.modalRoot();
    if (!root) return;
    var g = BD.guestbook;
    var name = (root.querySelector('[data-field="guest-name"]').value || '').trim();
    var text = (root.querySelector('[data-field="guest-text"]').value || '').trim();
    if (!text) { BD.toast('留言还是空的'); return; }
    var title = '留言 · ' + (name || '匿名');
    var body = text + '\n\n---\n来自「北斗杂货铺」留言角';
    var url = 'https://github.com/' + g.repo + '/issues/new?' +
      'title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
    BD.modal.close();
    BD.openExternal(url);
    BD.toast('在 GitHub 页面点 Submit new issue，发布后刷新留言角');
  });

  BD.on('open-guestbook', function () {
    if (BD.guestbook.repo) BD.openExternal('https://github.com/' + BD.guestbook.repo + '/issues');
  });

  BD.on('open-guest-issue', function (el) {
    BD.openExternal(el.getAttribute('data-url'));
  });

  /* ---------- 全局绑定 ---------- */
  var bound = null;

  function bindGlobal(root) {
    var handlers = {};

    handlers.click = function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var actionEl = target.closest('[data-act]');
      if (!actionEl || !root.contains(actionEl)) return;
      var act = actionEl.getAttribute('data-act');
      var fn = BD.actions[act];
      if (!fn) return;
      if (actionEl.tagName === 'A' || act === 'page' || act === 'new-note' || act === 'new-essay' || act === 'new-specimen' || act === 'new-book' || act === 'new-good') {
        event.preventDefault();
      }
      fn(actionEl, event);
    };

    var filterTimers = {};

    handlers.input = function (event) {
      var target = event.target;
      if (!target || !target.getAttribute) return;
      var role = target.getAttribute('data-role');
      if (role === 'home-search') {
        BD.homeSearch(target.value);
        return;
      }
      if (role === 'specimen-filter' || role === 'study-filter' || role === 'shelf-filter' || role === 'design-filter') {
        var value = target.value;
        var key = role;
        var position = target.selectionStart;
        if (filterTimers[key]) clearTimeout(filterTimers[key]);
        filterTimers[key] = setTimeout(function () {
          if (role === 'specimen-filter' && BD.filterSpecimens) BD.filterSpecimens(value);
          if (role === 'study-filter' && BD.filterStudy) BD.filterStudy(value);
          if (role === 'shelf-filter' && BD.filterShelf) BD.filterShelf(value);
          if (role === 'design-filter' && BD.filterDesign) BD.filterDesign(value);
          var next = root.querySelector('[data-role="' + role + '"]');
          if (next) {
            try {
              next.focus();
              if (typeof next.setSelectionRange === 'function') next.setSelectionRange(position, position);
            } catch (err) {}
          }
        }, 220);
      }
    };

    handlers.keydown = function (event) {
      if (event.key === 'Escape') {
        if (BD.closeLightbox && BD.closeLightbox()) return;
        if (BD.modal.isOpen()) {
          BD.modal.close();
          return;
        }
      }
      var target = event.target;
      if (!target || !target.getAttribute) return;
      var role = target.getAttribute('role');
      if ((event.key === 'Enter' || event.key === ' ') && role === 'button' && target.getAttribute('data-act')) {
        event.preventDefault();
        target.click();
        return;
      }
      if (event.key === 'Enter' && target.getAttribute('data-role') === 'home-search') {
        event.preventDefault();
      }
    };

    handlers.resize = function () {
      if (!root || !root.style) return;
      var height = window.innerHeight || document.documentElement.clientHeight || 0;
      if (height) root.style.setProperty('--bd-vh', height + 'px');
    };

    /* 图片地址失效（例如 Pages 还没上线）时，换成「待收录」占位图，不出现破图 */
    handlers.error = function (event) {
      var target = event.target;
      if (!target || target.tagName !== 'IMG') return;
      if (target.getAttribute('data-fallback') === '1') return;
      target.setAttribute('data-fallback', '1');
      target.src = BD.util.placeholder(target.getAttribute('alt') || '待收录', target.getAttribute('src') || '');
    };

    root.addEventListener('click', handlers.click);
    root.addEventListener('input', handlers.input);
    root.addEventListener('keydown', handlers.keydown);
    root.addEventListener('error', handlers.error, true);
    window.addEventListener('resize', handlers.resize);
    handlers.resize();

    bound = { root: root, handlers: handlers, filterTimers: filterTimers };
    return function () {
      root.removeEventListener('click', handlers.click);
      root.removeEventListener('input', handlers.input);
      root.removeEventListener('keydown', handlers.keydown);
      root.removeEventListener('error', handlers.error, true);
      window.removeEventListener('resize', handlers.resize);
      Object.keys(filterTimers).forEach(function (key) { clearTimeout(filterTimers[key]); });
    };
  }

  /* ---------- 挂载 ---------- */
  BD.mount = function (root, options) {
    if (!root) throw new Error('beidou-shop: missing root');
    var opts = options || {};
    var disposed = false;
    BD.configure(opts.config || {});
    BD.root = root;
    root.className = 'bd-root' + (opts.host ? ' bd-root--host' : '');
    var ready = BD.state ? Promise.resolve() : BD.storage.boot().then(function () {
      if (disposed) return;
      BD.initState();
    });
    ready.then(function () {
      return BD.photos.boot();
    }).then(function () {
      if (disposed) return;
      try {
        BD.syncLocalChanged();
        BD.guestbookRepo = (BD.cloud && BD.cloud.config && BD.cloud.config.repo) || BD.guestbookRepo || '';
        if (BD.guestbook) BD.guestbook.repo = BD.guestbookRepo;
        root.innerHTML = '';
        BD.mountShell(root);
        BD.refresh();
        BD.updatePublishButton();
        var curtain = root.querySelector('[data-role="curtain"]');
        if (curtain) curtain.removeAttribute('hidden');
        var openCurtainButton = root.querySelector('[data-act="open-curtain"]');
        if (openCurtainButton && typeof openCurtainButton.focus === 'function') {
          try { openCurtainButton.focus(); } catch (err) {}
        }
        if (BD.storage.readFailed && BD.toast) {
          BD.toast('读取本地缓存失败，已暂停自动保存，避免覆盖旧数据');
        } else if (BD.storage.mode === 'memory' && BD.toast) {
          BD.toast('当前环境无法持久保存，请用「导出全部数据」手动备份');
        }
        if (opts.onReady) opts.onReady();
        if (BD.cloud && BD.cloud.enabled) {
          BD.cloud.autoLoad();
        }
      } catch (err) {
        if (window.console && window.console.error) window.console.error('[beidou-shop] mount failed', err);
        root.innerHTML = '<div class="bd-fatal">' +
          '<p class="bd-kicker">BEIDOU CURIO</p>' +
          '<h2>屋子没有搭起来</h2>' +
          '<p>页面初始化时出了点问题：' + U.esc(err && err.message ? err.message : String(err)) + '</p>' +
          '<p>刷新页面通常可以恢复；如果一直出现，请先导出浏览器里的数据再重新载入插件。</p>' +
          '</div>';
      }
    });

    var disposeGlobal = bindGlobal(root);
    BD.dispose = function () {
      disposed = true;
      if (disposeGlobal) disposeGlobal();
      disposeGlobal = null;
      root.innerHTML = '';
      if (BD.root === root) BD.root = null;
      BD.dispose = null;
    };
    return BD.dispose;
  };

  /* 让卡片可以被键盘操作 */
  BD.on('noop', function () {});

  /* ---------- 独立网页 / 小工具的自动挂载 ---------- */
  function bootStandalone() {
    if (!window.BEIDOU_AUTOMOUNT) return;
    var root = document.getElementById('beidou-root');
    if (!root) return;
    BD.mount(root, { config: window.BEIDOU_CONFIG || {} });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootStandalone);
  } else {
    bootStandalone();
  }
})(window.Beidou = window.Beidou || {});
