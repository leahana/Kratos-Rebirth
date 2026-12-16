/*
 * Reference:
 * - [你好黑暗，我的老朋友 —— 为网站添加用户友好的深色模式支持 by Sukka]
 *   (https://blog.skk.moe/post/hello-darkmode-my-old-friend/)
 */
// 作为直接影响渲染的脚本，应该在最开始就加载，不应该defer
(() => {
  const darkModeStorageKey = "user-color-scheme";

  /**
   * 设置 LocalStorage 的指定属性
   */
  const setLS = (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch (e) {
      // (此处不进行处理)
    }
  };
  /**
   * 移除 LocalStorage 的指定属性
   */
  const removeLS = (k) => {
    try {
      localStorage.removeItem(k);
    } catch (e) {
      // (此处不进行处理)
    }
  };
  /**
   * 获取 LocalStorage 的指定属性
   */
  const getLS = (k) => {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      // 与 localStorage 中没有找到对应 key 的行为一致
      return null;
    }
  };

  /**
   * 获取当前生效的显示模式（深色/浅色）名称
   */
  const getModeFromCSSMediaQuery = () => {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  };

  /**
   * 校验key
   */
  const validColorModeKeys = {
    dark: true,
    light: true,
  };

  /**
   * 同步主题切换按钮图标状态
   */
  const syncToggleIcon = (activeTheme) => {
    const toggleBtn = document.getElementById("theme-toggle");
    if (!toggleBtn) {
      return;
    }
    const icon = toggleBtn.querySelector("span.fa");
    if (!icon) {
      return;
    }
    if (activeTheme === "dark") {
      icon.className = "fa fa-sun-o";
      toggleBtn.setAttribute("title", "切换为亮色模式");
      toggleBtn.setAttribute("aria-label", "切换为亮色模式");
    } else {
      icon.className = "fa fa-moon-o";
      toggleBtn.setAttribute("title", "切换为暗色模式");
      toggleBtn.setAttribute("aria-label", "切换为暗色模式");
    }
  };

  /**
   * 提交指定的深色/浅色显示模式的设置
   */
  const emitColorMode = (mode) => {
    const darkmodeCss = document.getElementById("theme-dark-css");
    let currentSetting = mode || getLS(darkModeStorageKey);
    const systemTheme = getModeFromCSSMediaQuery();
    const resolvedTheme = validColorModeKeys[currentSetting]
      ? currentSetting
      : systemTheme;
    // 在 html tag 上设置主题颜色，方便第三方插件读取使用
    document.documentElement.setAttribute("data-theme", resolvedTheme);
    syncToggleIcon(resolvedTheme);
    // 检查是否无效或可以被忽略
    if (!validColorModeKeys[currentSetting] || currentSetting === systemTheme) {
      removeLS(darkModeStorageKey); //reset
      currentSetting = null;
    }
    switch (currentSetting) {
      case "dark":
        darkmodeCss.setAttribute("media", "all");
        darkmodeCss.removeAttribute("disabled");
        break;
      case "light":
        darkmodeCss.setAttribute("disabled", "disabled");
        break;
      default:
        darkmodeCss.setAttribute("media", "(prefers-color-scheme: dark)");
        darkmodeCss.removeAttribute("disabled");
        break;
    }
  };

  const invertDarkModeObj = {
    dark: "light",
    light: "dark",
  };

  /**
   * 切换显示模式（深色/浅色）
   */
  const toggleColorMode = () => {
    let currentSetting = getLS(darkModeStorageKey);
    if (validColorModeKeys[currentSetting]) {
      currentSetting = invertDarkModeObj[currentSetting];
    } else {
      currentSetting = invertDarkModeObj[getModeFromCSSMediaQuery()];
    }
    setLS(darkModeStorageKey, currentSetting);
    return currentSetting;
  };

  // 加载页面时即立刻提交一次
  emitColorMode();

  const krDarkInit = () => {
    document.removeEventListener("DOMContentLoaded", krDarkInit, false);
    window.removeEventListener("load", krDarkInit, false);

    const activeTheme =
      document.documentElement.getAttribute("data-theme") ||
      getModeFromCSSMediaQuery();
    syncToggleIcon(activeTheme);

    const darkModeSwitchElement = document.getElementById("theme-toggle");
    if (darkModeSwitchElement) {
      const handleToggle = () => {
        darkModeSwitchElement.classList.remove("kr-theme-spin");
        void darkModeSwitchElement.offsetWidth;
        darkModeSwitchElement.classList.add("kr-theme-spin");
        emitColorMode(toggleColorMode());
      };
      darkModeSwitchElement.addEventListener("click", handleToggle);
      darkModeSwitchElement.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleToggle();
        }
      });
    }
  };

  if (document.readyState === "complete") {
    setTimeout(krDarkInit);
  } else {
    document.addEventListener("DOMContentLoaded", krDarkInit, false);
    window.addEventListener("load", krDarkInit, false); //fallback
  }
})();
