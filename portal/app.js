const ACCESS_DIGEST = "ba95873e70ce8f4beb9a6e7b64bd2316";
const ACCESS_FLAG = "portal-open";

const MD5_SHIFT = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_K = [
  0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501,
  0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821,
  0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
  0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed, 0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a,
  0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70,
  0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
  0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
  0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391,
];

function md5(message) {
  const bytes = new TextEncoder().encode(message);
  const bitLength = bytes.length * 8;
  const paddedLength = (((bytes.length + 8) >>> 6) + 1) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, bitLength >>> 0, true);
  view.setUint32(paddedLength - 4, Math.floor(bitLength / 0x100000000), true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let offset = 0; offset < paddedLength; offset += 64) {
    const words = new Uint32Array(16);
    for (let index = 0; index < 16; index += 1) {
      words[index] = view.getUint32(offset + index * 4, true);
    }

    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;

    for (let index = 0; index < 64; index += 1) {
      let mixed = 0;
      let source = 0;
      if (index < 16) {
        mixed = (b & c) | (~b & d);
        source = index;
      } else if (index < 32) {
        mixed = (d & b) | (~d & c);
        source = (5 * index + 1) % 16;
      } else if (index < 48) {
        mixed = b ^ c ^ d;
        source = (3 * index + 5) % 16;
      } else {
        mixed = c ^ (b | ~d);
        source = (7 * index) % 16;
      }

      const sum = (mixed + a + MD5_K[index] + words[source]) >>> 0;
      const shift = MD5_SHIFT[index];
      const rotated = ((sum << shift) | (sum >>> (32 - shift))) >>> 0;
      a = d;
      d = c;
      c = b;
      b = (b + rotated) >>> 0;
    }

    a0 = (a0 + a) >>> 0;
    b0 = (b0 + b) >>> 0;
    c0 = (c0 + c) >>> 0;
    d0 = (d0 + d) >>> 0;
  }

  const digest = new DataView(new ArrayBuffer(16));
  digest.setUint32(0, a0, true);
  digest.setUint32(4, b0, true);
  digest.setUint32(8, c0, true);
  digest.setUint32(12, d0, true);
  return [...new Uint8Array(digest.buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function readUnlocked() {
  try {
    return sessionStorage.getItem(ACCESS_FLAG) === "1";
  } catch {
    return false;
  }
}

function rememberUnlocked() {
  try {
    sessionStorage.setItem(ACCESS_FLAG, "1");
  } catch {
    // 存储不可用时，本次打开仍可进入。
  }
}

function revealPage() {
  document.body.classList.add("unlocked");
  document.getElementById("gate").hidden = true;
  document.getElementById("page").hidden = false;
  load();
}

function setupGate() {
  if (readUnlocked()) {
    revealPage();
    return;
  }

  const form = document.getElementById("gate");
  const input = document.getElementById("gate-code");
  const error = document.getElementById("gate-error");

  input.addEventListener("input", () => {
    error.hidden = true;
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (md5(input.value) !== ACCESS_DIGEST) {
      error.hidden = false;
      input.select();
      return;
    }
    rememberUnlocked();
    revealPage();
  });
}

const state = {
  apps: [],
  query: "",
  tag: "all",
  cacheToken: Date.now().toString(36),
};

const els = {
  title: document.getElementById("site-title"),
  subtitle: document.getElementById("site-subtitle"),
  count: document.getElementById("count"),
  toolbar: document.getElementById("toolbar"),
  search: document.getElementById("search"),
  filters: document.getElementById("filters"),
  status: document.getElementById("status"),
  grid: document.getElementById("grid"),
};

function encodePath(value) {
  return String(value)
    .split("/")
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join("/");
}

function appendQueryParam(url, key, value) {
  const hashIndex = url.indexOf("#");
  const withoutHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : url.slice(hashIndex);
  const separator = withoutHash.includes("?") ? "&" : "?";
  return `${withoutHash}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}${hash}`;
}

function appVersion(app) {
  if (app.version === undefined || app.version === null) return "";
  return String(app.version).trim();
}

function isCacheBustEnabled(app) {
  return app.cacheBust !== false;
}

function appBaseHref(app) {
  const folder = encodePath(app.folder);
  const entry = String(app.entry || "index.html").trim();
  if (!entry || entry === "index.html") {
    return `./apps/${folder}/`;
  }
  return `./apps/${folder}/${encodePath(entry)}`;
}

function appHref(app, token = state.cacheToken) {
  const baseHref = appBaseHref(app);
  if (!isCacheBustEnabled(app)) return baseHref;
  const version = appVersion(app);
  if (version) {
    return appendQueryParam(baseHref, "v", version);
  }
  return appendQueryParam(baseHref, "_v", token);
}

function bindDynamicCacheBust(anchor, app) {
  if (!isCacheBustEnabled(app) || appVersion(app)) return;
  const refreshHref = () => {
    anchor.href = appHref(app, Date.now().toString(36));
  };
  anchor.addEventListener("click", refreshHref);
  anchor.addEventListener("auxclick", refreshHref);
}

function coverUrl(app) {
  const cover = String(app.cover || "").trim();
  if (!cover) return "";
  if (/^(https?:)?\/\//.test(cover)) {
    return cover;
  }
  const url =
    cover.startsWith("/") || cover.startsWith("./") || cover.startsWith("../")
      ? cover
      : `./apps/${encodePath(app.folder)}/${encodePath(cover)}`;
  if (!isCacheBustEnabled(app)) return url;
  const version = appVersion(app);
  return version ? appendQueryParam(url, "v", version) : appendQueryParam(url, "_v", state.cacheToken);
}

function hashHue(text) {
  let hash = 0;
  for (const char of text) {
    hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  }
  return hash % 360;
}

function initial(name) {
  const chars = [...String(name).trim()];
  return chars[0] || "•";
}

function tagsOf(app) {
  return Array.isArray(app.tags) ? app.tags.map(String).map((tag) => tag.trim()).filter(Boolean) : [];
}

function matches(app) {
  if (state.tag !== "all" && !tagsOf(app).includes(state.tag)) return false;
  const query = state.query.trim().toLowerCase();
  if (!query) return true;
  const haystack = [app.name, app.description || "", ...tagsOf(app)].join(" ").toLowerCase();
  return haystack.includes(query);
}

function renderFilters() {
  const tags = [...new Set(state.apps.flatMap(tagsOf))];
  els.filters.replaceChildren();
  els.filters.hidden = tags.length === 0;
  if (!tags.length) return;

  for (const tag of ["all", ...tags]) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.dataset.tag = tag;
    button.textContent = tag === "all" ? "全部" : tag;
    button.setAttribute("aria-pressed", String(state.tag === tag));
    button.addEventListener("click", () => {
      state.tag = tag;
      render();
    });
    els.filters.append(button);
  }
}

function renderCard(app) {
  const baseHref = appBaseHref(app);
  const href = appHref(app);
  const article = document.createElement("article");
  article.className = "card";

  const link = document.createElement("a");
  link.className = "card-link";
  link.href = href;
  bindDynamicCacheBust(link, app);
  if (app.newTab) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }

  const cover = document.createElement("div");
  cover.className = "cover";
  const image = coverUrl(app);
  if (image) {
    const img = document.createElement("img");
    img.src = image;
    img.alt = "";
    cover.append(img);
  } else {
    const hue = hashHue(String(app.name || app.folder));
    cover.style.background = `linear-gradient(145deg, hsl(${hue} 62% 42%), hsl(${(hue + 48) % 360} 48% 22%))`;
    const mark = document.createElement("span");
    mark.className = "mark";
    mark.textContent = initial(app.name || app.folder);
    cover.append(mark);
  }

  const body = document.createElement("div");
  body.className = "card-body";

  const title = document.createElement("h2");
  title.textContent = app.name;
  body.append(title);

  if (app.description) {
    const description = document.createElement("p");
    description.textContent = app.description;
    body.append(description);
  }

  const tags = tagsOf(app);
  if (tags.length) {
    const list = document.createElement("ul");
    list.className = "tags";
    for (const tag of tags) {
      const item = document.createElement("li");
      item.textContent = tag;
      list.append(item);
    }
    body.append(list);
  }

  const path = document.createElement("p");
  path.className = "path";
  path.textContent = baseHref.replace(/^\.\//, "");
  body.append(path);

  link.append(cover, body);

  const open = document.createElement("a");
  open.className = "open-tab";
  open.href = href;
  bindDynamicCacheBust(open, app);
  open.target = "_blank";
  open.rel = "noopener noreferrer";
  open.textContent = "新标签打开";
  open.setAttribute("aria-label", `在新标签页打开 ${app.name}`);

  article.append(link, open);
  return article;
}

function render() {
  const visible = state.apps.filter(matches);
  els.count.hidden = false;
  els.count.textContent = `${visible.length} / ${state.apps.length} 个子网页`;
  renderFilters();

  const empty = visible.length === 0;
  els.grid.hidden = empty;
  els.status.hidden = !empty;
  els.grid.replaceChildren(...visible.map(renderCard));
  if (state.apps.length === 0) {
    els.status.textContent = "还没有可展示的子网页。在 apps.json 中添加 folder 与 name 即可。";
  } else if (empty) {
    els.status.textContent = "没有匹配的子网页。";
  }
}

function showError(message) {
  els.toolbar.hidden = true;
  els.grid.hidden = true;
  els.status.hidden = false;
  els.status.textContent = message;
}

async function load() {
  if (location.protocol === "file:") {
    showError("当前以文件方式打开，无法读取 apps.json。请使用本地静态服务预览，例如 python3 -m http.server。");
    return;
  }

  try {
    state.cacheToken = Date.now().toString(36);
    const response = await fetch(`./apps.json?_t=${state.cacheToken}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const title = data.site?.title || "作品集";
    document.title = title;
    els.title.textContent = title;
    els.subtitle.textContent = data.site?.subtitle || "";
    state.apps = (Array.isArray(data.apps) ? data.apps : []).filter((app) => {
      return app && app.folder && app.name && app.hidden !== true;
    });
    const availableTags = new Set(state.apps.flatMap(tagsOf));
    if (state.tag !== "all" && !availableTags.has(state.tag)) {
      state.tag = "all";
    }
    els.toolbar.hidden = false;
    render();
  } catch (error) {
    console.error(error);
    showError("无法读取 apps.json。请确认文件存在，并通过 HTTP 服务访问本页。");
  }
}

els.search.addEventListener("input", () => {
  state.query = els.search.value;
  render();
});

window.addEventListener("pageshow", (event) => {
  if (event.persisted && readUnlocked()) {
    load();
  }
});

setupGate();
