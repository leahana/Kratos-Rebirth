(() => {
  const STOP_WORDS = new Set([
    "404",
    "index",
    "page",
    "post",
    "posts",
    "archive",
    "archives",
    "category",
    "categories",
    "tag",
    "tags",
    "search",
    "tech",
    "blog",
    "html",
    "htm",
    "md",
  ]);

  const safeDecode = (value) => {
    try {
      return decodeURIComponent(value);
    } catch (e) {
      return value;
    }
  };

  const extractTokens = (pathname) => {
    const cleaned = safeDecode(pathname || "").replace(/\.html?$/i, "");
    const rawParts = cleaned.split(/[/\-_.+\s,;:!?()[\]{}]+/);
    const seen = new Set();
    const tokens = [];

    for (const part of rawParts) {
      const token = part.trim().toLowerCase();
      if (!token || STOP_WORDS.has(token) || /^\d{1,4}$/.test(token)) {
        continue;
      }
      const hasCjk = /[\u4e00-\u9fff]/.test(token);
      if (!hasCjk && token.length < 2) {
        continue;
      }
      if (!seen.has(token)) {
        seen.add(token);
        tokens.push(token);
        if (tokens.length >= 6) {
          break;
        }
      }
    }
    return tokens;
  };

  const formatDate = (rawDate) => {
    if (!rawDate) {
      return "";
    }
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) {
      return "";
    }
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  };

  const getFirstCategory = (item) => {
    if (!Array.isArray(item.categories)) {
      return "";
    }
    for (const cat of item.categories) {
      if (Array.isArray(cat) && cat[0] && cat[0] !== "undefined") {
        return String(cat[0]);
      }
    }
    return "";
  };

  const scoreItem = (item, tokens) => {
    if (
      !item ||
      !item.title ||
      typeof item.url !== "string" ||
      !item.url.startsWith("/")
    ) {
      return 0;
    }

    const urlLower = safeDecode(item.url).toLowerCase();
    const segments = urlLower.split("/").filter(Boolean);
    const titleLower = String(item.title).toLowerCase();
    const contentLower = item.content ? String(item.content).toLowerCase() : "";

    const metaTokens = [];
    if (Array.isArray(item.categories)) {
      for (const cat of item.categories) {
        if (Array.isArray(cat) && cat[0] && cat[0] !== "undefined") {
          metaTokens.push(String(cat[0]).toLowerCase());
        }
      }
    }
    if (Array.isArray(item.tags)) {
      for (const tag of item.tags) {
        if (Array.isArray(tag) && tag[0]) {
          metaTokens.push(String(tag[0]).toLowerCase());
        }
      }
    }

    let score = 0;
    for (const token of tokens) {
      if (urlLower.includes(token)) {
        score += 5;
        if (segments.includes(token)) {
          score += 2;
        }
      }
      if (titleLower.includes(token)) {
        score += 4;
      }
      if (metaTokens.some((m) => m.includes(token))) {
        score += 3;
      }
      if (contentLower.includes(token)) {
        score += 1;
      }
    }
    return score;
  };

  const renderSuggestions = (container, section, items) => {
    container.textContent = "";
    const fragment = document.createDocumentFragment();

    for (const item of items) {
      const link = document.createElement("a");
      link.className = "kr-404-rec-item";
      link.href = item.url;

      const titleEl = document.createElement("span");
      titleEl.className = "kr-404-rec-title";
      titleEl.textContent = item.title;
      link.appendChild(titleEl);

      const metaEl = document.createElement("span");
      metaEl.className = "kr-404-rec-meta";

      const dateStr = formatDate(item.date);
      if (dateStr) {
        const dateEl = document.createElement("span");
        dateEl.className = "kr-404-rec-date";
        const icon = document.createElement("i");
        icon.className = "fa fa-calendar-o";
        icon.setAttribute("aria-hidden", "true");
        dateEl.appendChild(icon);
        dateEl.appendChild(document.createTextNode(` ${dateStr}`));
        metaEl.appendChild(dateEl);
      }

      const categoryName = getFirstCategory(item);
      if (categoryName) {
        const catEl = document.createElement("span");
        catEl.className = "kr-404-rec-cat";
        catEl.textContent = categoryName;
        metaEl.appendChild(catEl);
      }

      link.appendChild(metaEl);
      fragment.appendChild(link);
    }

    container.appendChild(fragment);
    section.hidden = false;
  };

  const init404 = () => {
    const root = document.querySelector(".kr-404");
    if (!root || root.dataset.kr404Init === "1") {
      return;
    }
    root.dataset.kr404Init = "1";

    const pathEl = document.getElementById("kr-404-path");
    const copyBtn = document.getElementById("kr-404-copy");
    const backBtn = document.getElementById("kr-404-back");
    const searchForm = document.getElementById("kr-404-search-form");
    const searchInput = document.getElementById("kr-404-search-input");
    const queryHintEl = document.getElementById("kr-404-query-hint");
    const suggestionsSection = document.getElementById("kr-404-suggestions");
    const suggestionList = document.getElementById("kr-404-suggestion-list");

    const decodedPath = safeDecode(
      `${window.location.pathname}${window.location.search}`,
    );
    if (pathEl) {
      pathEl.textContent = decodedPath || "/404.html";
    }

    if (copyBtn) {
      let copyTimer = 0;
      const copyLabel = root.dataset.copyLabel || "复制路径";
      const copiedLabel = root.dataset.copiedLabel || "已复制";
      const labelSpan = copyBtn.querySelector("span");

      copyBtn.addEventListener("click", async () => {
        try {
          await copyText(decodedPath || "/404.html");
          copyBtn.classList.add("is-copied");
          if (labelSpan) {
            labelSpan.textContent = copiedLabel;
          }
          window.clearTimeout(copyTimer);
          copyTimer = window.setTimeout(() => {
            copyBtn.classList.remove("is-copied");
            if (labelSpan) {
              labelSpan.textContent = copyLabel;
            }
          }, 1800);
        } catch (e) {
          // ignore clipboard denial
        }
      });
    }

    if (backBtn) {
      let sameOriginReferrer = false;
      if (document.referrer) {
        try {
          sameOriginReferrer =
            new URL(document.referrer).origin === window.location.origin;
        } catch (e) {
          sameOriginReferrer = false;
        }
      }
      if (
        window.history.length > 1 &&
        (sameOriginReferrer || Boolean(window.history.state))
      ) {
        backBtn.hidden = false;
        backBtn.addEventListener("click", () => {
          window.history.back();
        });
      }
    }

    const searchPage = root.dataset.searchPage || "/search/";
    const navigateToSearch = (rawQuery) => {
      const query = (rawQuery || "").trim();
      if (!query) {
        searchInput?.focus();
        return;
      }
      const targetUrl = `${searchPage}?s=${encodeURIComponent(query)}`;
      const anchor = document.createElement("a");
      anchor.href = targetUrl;
      anchor.style.display = "none";
      root.appendChild(anchor);
      anchor.click();
      anchor.remove();
    };

    if (searchForm && searchInput) {
      searchForm.addEventListener("submit", (e) => {
        e.preventDefault();
        navigateToSearch(searchInput.value);
      });
    }

    const tokens = extractTokens(window.location.pathname);
    if (tokens.length === 0) {
      return;
    }

    if (queryHintEl && searchInput) {
      const suggestedQuery = tokens.slice(0, 3).join(" ");
      const prefix = root.dataset.suggestPrefix || "试试搜索：";
      queryHintEl.textContent = "";

      const prefixSpan = document.createElement("span");
      prefixSpan.className = "kr-404-hint-label";
      prefixSpan.textContent = prefix;

      const chipBtn = document.createElement("button");
      chipBtn.type = "button";
      chipBtn.className = "kr-404-chip";
      chipBtn.textContent = suggestedQuery;
      chipBtn.addEventListener("click", () => {
        searchInput.value = suggestedQuery;
        navigateToSearch(suggestedQuery);
      });

      queryHintEl.appendChild(prefixSpan);
      queryHintEl.appendChild(chipBtn);
      queryHintEl.hidden = false;
    }

    const searchIndexUrl = root.dataset.searchIndex;
    if (!searchIndexUrl || !suggestionsSection || !suggestionList) {
      return;
    }

    const controller =
      typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller
      ? window.setTimeout(() => controller.abort(), 5000)
      : 0;

    fetch(searchIndexUrl, controller ? { signal: controller.signal } : {})
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((items) => {
        if (!Array.isArray(items) || items.length === 0) {
          return;
        }
        const scored = [];
        for (const item of items) {
          const score = scoreItem(item, tokens);
          if (score > 0) {
            scored.push({
              item,
              score,
              time: item.date ? Date.parse(item.date) || 0 : 0,
            });
          }
        }
        scored.sort((a, b) => b.score - a.score || b.time - a.time);
        const topItems = scored.slice(0, 4).map((entry) => entry.item);
        if (topItems.length > 0) {
          renderSuggestions(suggestionList, suggestionsSection, topItems);
        }
      })
      .catch(() => {
        // Silently keep static recent posts fallback on error/timeout
      })
      .finally(() => {
        if (timeoutId) {
          window.clearTimeout(timeoutId);
        }
      });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init404, { once: true });
  } else {
    init404();
  }
})();
