import scrollIntoView from "scroll-into-view-if-needed";

import "./kr-polyfill";

/**
 * 核心的配置体，包一层防止全局变量命名导致的冲突
 */

(() => {
  const copyCode = async (triggerBtn, codeElem) => {
    // 用了 navigator.clipboard API ，不要再用老依赖和写法了
    // https://developer.mozilla.org/en-US/docs/Web/API/Navigator/clipboard
    if (codeElem && navigator.clipboard) {
      try {
        const code = codeElem.innerText;
        await navigator.clipboard.writeText(code);

        // 复制成功，庆祝一下
        const origInner = triggerBtn.innerHTML;
        triggerBtn.classList.add("copied");
        triggerBtn.innerHTML = `<i class="fa fa-check-circle"></i>&nbsp;已复制`;
        setTimeout(() => {
          triggerBtn.classList.remove("copied");
          triggerBtn.innerHTML = origInner;
        }, 2000);
      } catch (err) {
        console.error("Copy failed:", err);
      }
    }
    // 并且这样复制不会触发 CC 提示，就不用担心代码被提示弄出一堆错了
  };
  const loadConfig = async () => {
    const url = (window.kr?.siteRoot || "/") + "config.json";
    return await fetch(url).then((res) => res.json());
  };
  const getScrollTargetRatio = () => {
    const contentElem = document.querySelector(".kratos-page-content");
    if (contentElem) {
      const rect = contentElem.getBoundingClientRect();
      const contentBottom = rect.bottom + window.scrollY;
      if (contentBottom > window.innerHeight) {
        const totalScrollable = Math.max(1, contentBottom - window.innerHeight);
        return Math.max(0, Math.min(window.scrollY / totalScrollable, 1));
      }
    }
    const docHeight =
      document.documentElement.scrollHeight - window.innerHeight;
    return docHeight > 0
      ? Math.max(0, Math.min(window.scrollY / docHeight, 1))
      : 0;
  };

  const renderProgress = (ratio) => {
    const topBar = document.querySelector(
      "#kr-reading-progress .kr-reading-progress-bar",
    );
    if (topBar) {
      const offsetPercent = ((ratio - 1) * 100).toFixed(3);
      topBar.style.transform = `translate3d(${offsetPercent}%, 0, 0)`;
      topBar.classList.toggle("is-active", ratio > 0.001);
    }

    const ringBar = document.querySelector("#gotop-box .gotop-progress-bar");
    if (ringBar) {
      const circumference = 119.38;
      ringBar.style.strokeDashoffset = (circumference * (1 - ratio)).toFixed(2);
    }
  };

  let progressCurrent = 0;
  let progressTarget = 0;
  let progressVelocity = 0;
  let progressRafId = 0;
  let progressLastTime = 0;

  const stepProgressSpring = (now) => {
    const dt = progressLastTime
      ? Math.min((now - progressLastTime) / 1000, 0.032)
      : 0.016;
    progressLastTime = now;

    const stiffness = 180;
    const damping = 26;
    const force = stiffness * (progressTarget - progressCurrent);
    const accel = force - damping * progressVelocity;
    progressVelocity += accel * dt;
    progressCurrent += progressVelocity * dt;

    if (
      Math.abs(progressTarget - progressCurrent) < 0.0005 &&
      Math.abs(progressVelocity) < 0.0005
    ) {
      progressCurrent = progressTarget;
      progressVelocity = 0;
      progressRafId = 0;
      progressLastTime = 0;
      renderProgress(progressCurrent);
      return;
    }

    const clamped = Math.max(0, Math.min(progressCurrent, 1));
    renderProgress(clamped);
    progressRafId = window.requestAnimationFrame(stepProgressSpring);
  };

  const updateScrollProgress = (immediate = false) => {
    progressTarget = getScrollTargetRatio();
    const reduceMotion =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (immediate || reduceMotion) {
      if (progressRafId) {
        window.cancelAnimationFrame(progressRafId);
        progressRafId = 0;
      }
      progressCurrent = progressTarget;
      progressVelocity = 0;
      progressLastTime = 0;
      renderProgress(progressCurrent);
      return;
    }

    if (!progressRafId) {
      progressLastTime = 0;
      progressRafId = window.requestAnimationFrame(stepProgressSpring);
    }
  };

  const initPageScrollDown = () => {
    let isScrolledDown = false;
    let isNavScrolled = false;
    let ticking = false;

    const onScrollFrame = (immediate = false) => {
      ticking = false;
      const y = window.scrollY;
      if (y > 30) {
        if (!isNavScrolled) {
          document.body.classList.add("nav-scrolled");
          isNavScrolled = true;
        }
      } else if (isNavScrolled) {
        document.body.classList.remove("nav-scrolled");
        isNavScrolled = false;
      }

      if (y > 200) {
        if (!isScrolledDown) {
          document.body.classList.add("scroll-down");
          isScrolledDown = true;
        }
      } else if (isScrolledDown) {
        document.body.classList.remove("scroll-down");
        isScrolledDown = false;
      }

      updateScrollProgress(immediate);
    };

    const requestScrollUpdate = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(() => onScrollFrame(false));
      }
    };

    const gotopBox = document.getElementById("gotop-box");
    if (gotopBox) {
      const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
      gotopBox.addEventListener("click", (e) => {
        e.preventDefault();
        scrollToTop();
      });
      gotopBox.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          scrollToTop();
        }
      });
    }

    onScrollFrame(true);
    window.addEventListener("scroll", requestScrollUpdate, { passive: true });
    window.addEventListener("resize", requestScrollUpdate, { passive: true });
  };

  // 构建移动端的侧边展开导航
  const initOffcanvas = () => {
    const menuWrapClone = document
      .getElementById("kratos-menu-wrap")
      .cloneNode(true);
    menuWrapClone.setAttribute("id", "offcanvas-menu");
    menuWrapClone.querySelectorAll("ul").forEach((el) => {
      el.removeAttribute("id");
    });

    const navToggleWrapper = document.getElementById(
      "kratos-nav-toggle-wrapper",
    );

    document
      .getElementById("kratos-nav-toggle")
      .addEventListener("click", () => {
        if (navToggleWrapper.classList.contains("toon")) {
          navToggleWrapper.classList.remove("toon");
          menuWrapClone.classList.remove("show");
        } else {
          navToggleWrapper.classList.add("toon");
          menuWrapClone.classList.add("show");
        }
      });

    // 在链接被点击时自动关闭
    menuWrapClone.addEventListener("click", (e) => {
      if (
        e.target.tagName.toLowerCase() === "a" &&
        e.target.getAttribute("href")
      ) {
        navToggleWrapper.classList.remove("toon");
        menuWrapClone.classList.remove("show");
      }
    });

    // 在页面放大到超过断点时自动关闭
    window.addEventListener("resize", (e) => {
      if (window.innerWidth > 768) {
        // 关闭
        if (navToggleWrapper.classList.contains("toon")) {
          navToggleWrapper.classList.remove("toon");
          menuWrapClone.classList.remove("show");
        }
      }
    });

    // 挂载到 DOM
    document.getElementById("kratos-page").prepend(menuWrapClone);
  };
  const initCollapseBoxControl = () => {
    document.querySelectorAll(".collapse-box-control").forEach((node) => {
      node
        .querySelector(".collapse-box-header")
        ?.addEventListener("click", (e) => {
          node.classList.toggle("active");
        });
    });
  };

  const initViewerJs = (kr) => {
    if (kr.enable) {
      const postEntry = document.getElementsByClassName("kratos-page-content");
      if (postEntry.length > 0) {
        new Viewer(postEntry[0], {
          title: false,
          filter: (image) => {
            // ignore <img> inside `.kr-linklist`
            if (typeof image.closest === "function") {
              if (image.closest(".kr-linklist") !== null) {
                return false;
              }
            }
            return true;
          },
        });
      }
    }
  };

  let copyrightString;
  const initCopyrightNotice = (kr) => {
    copyrightString = kr.template
      .replaceAll("$NEWLINE", "\n")
      .replaceAll(
        "$AUTHOR",
        document.querySelector("meta[name='author']").getAttribute("content"),
      )
      .replaceAll("$TITLE", document.title)
      .replaceAll("$LINK", window.location.href);
  };

  const initCopyEventListener = (kr) => {
    if (kr.enable) {
      document.body.oncopy = (e) => {
        if (copyrightString) {
          const copiedContent = window.getSelection().toString();
          if (copiedContent.length > kr.threshold) {
            e.preventDefault();
            if (e.clipboardData) {
              e.clipboardData.setData(
                "text/plain",
                copiedContent + copyrightString,
              );
            }
          }
        }
      };
    }
  };

  const getTimeString = (msec, exact = true) => {
    let tString;
    const sec = msec / 1000;
    const dnum = Math.floor(sec / 60 / 60 / 24);
    const hnum = Math.floor(sec / 60 / 60 - 24 * dnum);
    const mnum = Math.floor(sec / 60 - 24 * 60 * dnum - 60 * hnum);
    const snum = Math.floor(
      sec - 24 * 60 * 60 * dnum - 60 * 60 * hnum - 60 * mnum,
    );
    let dstr = dnum.toString();
    let hstr = hnum.toString();
    let mstr = mnum.toString();
    let sstr = snum.toString();
    if (exact) {
      if (dstr && dstr.length === 1) {
        dstr = "0" + dstr;
      }
      if (hstr && hstr.length === 1) {
        hstr = "0" + hstr;
      }
      if (mstr && mstr.length === 1) {
        mstr = "0" + mstr;
      }
      if (sstr && sstr.length === 1) {
        sstr = "0" + sstr;
      }
      tString = dstr + "天" + hstr + "小时" + mstr + "分" + sstr + "秒";
    } else {
      // 大概值
      if (dnum < 540) {
        // 一年半内
        if (dnum < 60) {
          // 两个月内
          tString = dstr + "天";
        } else {
          // 年内月外
          tString = Math.floor(dnum / 30).toString() + "个月";
        }
      } else {
        // 年外
        tString = Math.floor(dnum / 365).toString() + "年";
      }
    }
    return tString;
  };

  const initUpTime = (kr) => {
    const createTime = new Date(kr.since);
    const upTimeNode = document.getElementById("kr-since");
    setInterval(() => {
      upTimeNode.innerText = getTimeString(Date.now() - createTime);
    }, 1000);
  };

  const formatCodeLang = (rawLang) => {
    if (!rawLang || rawLang === "plain" || rawLang === "plaintext") {
      return "";
    }
    const aliases = {
      js: "JS",
      javascript: "JavaScript",
      ts: "TS",
      typescript: "TypeScript",
      py: "Python",
      python: "Python",
      sh: "Shell",
      bash: "Bash",
      zsh: "Zsh",
      pwsh: "PowerShell",
      powershell: "PowerShell",
      yml: "YAML",
      yaml: "YAML",
      json: "JSON",
      md: "Markdown",
      markdown: "Markdown",
      sql: "SQL",
      java: "Java",
      cpp: "C++",
      scss: "SCSS",
      css: "CSS",
      html: "HTML",
    };
    const key = rawLang.toLowerCase();
    return aliases[key] || rawLang.toUpperCase();
  };

  const initCodeCopy = () => {
    const codeFigures = document.querySelectorAll("figure.highlight");
    codeFigures.forEach((figure) => {
      if (!figure.querySelector(".copy-code")) {
        const codeElem = figure
          .getElementsByTagName("table")[0]
          ?.getElementsByTagName("tbody")[0]
          ?.getElementsByTagName("tr")[0]
          ?.getElementsByClassName("code")[0];
        if (codeElem) {
          const copyButton = document.createElement("button");
          copyButton.type = "button";
          copyButton.className = "copy-code";
          copyButton.innerHTML = `<i class="fa fa-copy"></i>&nbsp;复制`;
          copyButton.onclick = copyCode.bind(null, copyButton, codeElem);
          figure.appendChild(copyButton);
        }
      }

      if (!figure.querySelector(".code-lang-badge")) {
        const rawLang = Array.from(figure.classList).find(
          (c) => c !== "highlight",
        );
        const langLabel = formatCodeLang(rawLang);
        if (langLabel) {
          const badge = document.createElement("span");
          badge.className = "code-lang-badge";
          badge.textContent = langLabel;
          figure.appendChild(badge);
        }
      }
    });

    const codeBlocks = document.querySelectorAll("pre:has(code)");
    codeBlocks.forEach((codeBlock) => {
      if (codeBlock.closest("figure.highlight")) {
        return;
      }
      const codeElem = codeBlock.querySelector("code");
      if (codeElem && !codeBlock.querySelector(".copy-code")) {
        const copyButton = document.createElement("button");
        copyButton.type = "button";
        copyButton.className = "copy-code";
        copyButton.innerHTML = `<i class="fa fa-copy"></i>&nbsp;复制`;
        copyButton.onclick = copyCode.bind(null, copyButton, codeElem);
        codeBlock.appendChild(copyButton);
      }

      if (codeElem && !codeBlock.querySelector(".code-lang-badge")) {
        const langClass = Array.from(codeElem.classList).find((c) =>
          c.startsWith("language-"),
        );
        const langLabel = langClass
          ? formatCodeLang(langClass.replace("language-", ""))
          : "";
        if (langLabel) {
          const badge = document.createElement("span");
          badge.className = "code-lang-badge";
          badge.textContent = langLabel;
          codeBlock.appendChild(badge);
        }
      }
    });
  };

  const commentsLazyLoad = () => {
    // 检查当前是否在浏览器中运行
    const runningOnBrowser = typeof window !== "undefined";

    // 通过检查 scroll 事件 API 和 User-Agent 来匹配爬虫
    const isBot =
      (runningOnBrowser && !("onscroll" in window)) ||
      (typeof navigator !== "undefined" &&
        /(gle|ing|ro|msn)bot|crawl|spider|yand|duckgo/i.test(
          navigator.userAgent,
        ));

    // 检查当前浏览器是否支持 IntersectionObserver API
    const supportsIntersectionObserver =
      runningOnBrowser && "IntersectionObserver" in window;

    // 需要懒加载的评论区块
    const lazyloadCommentsArea = document.querySelector(
      ".kr-comments.lazy-load",
    );

    // 加载评论的函数
    const loadwork = () => {
      if (window.loadCommentsEventHandler) {
        // 取消上一个加载事件
        window.cancelIdleCallback(window.loadCommentsEventHandler);
      }

      // 尝试调用 loadComments 函数来懒加载评论
      if (typeof window.loadComments !== "function") {
        // 不是函数，跳过
        return;
      }
      // 加载新评论模块
      window.loadCommentsEventHandler = window.requestIdleCallback(
        window.loadComments,
      );
      // 防止二次加载，清理掉函数
      window.loadComments = null;
    };

    // 检查是否可以懒加载
    if (
      runningOnBrowser &&
      !isBot &&
      supportsIntersectionObserver &&
      lazyloadCommentsArea
    ) {
      // 支持懒加载
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0].isIntersecting) {
            loadwork();
            observer.disconnect();
          }
        },
        { threshold: 0 },
      );
      observer.observe(lazyloadCommentsArea);
    } else {
      // 不支持懒加载，就直接加载了
      loadwork();
    }

    // 在 pjax 前清理掉遗留的加载函数，避免被错误调用
    window.addEventListener(
      "pjax:before",
      () => {
        if (window.loadComments) {
          window.loadComments = null;
        }
      },
      { once: true },
    );
  };

  const checkExpireNotify = () => {
    const expireAlert = document.getElementById("expire-alert");
    if (expireAlert) {
      const dateTimeTag = expireAlert.querySelector("time");
      const updateDateTime = new Date(
        parseInt(dateTimeTag.getAttribute("datetime")),
      );
      const nowDateTime = Date.now();
      const gap = nowDateTime - updateDateTime;
      const expireAfterDays = expireAlert.getAttribute("data-after-days");
      if (gap > parseInt(expireAfterDays) * 24 * 3600 * 1000) {
        // 内容可能过期，需要提示
        dateTimeTag.innerText = getTimeString(gap, false);
        expireAlert.classList.remove("hidden");
      }
    }
  };

  const generateImageCaption = () => {
    // 为页面上所有包含替代文本 (alt) 的图片生成标题行（其实早该加这个功能了，只是一直忘记了）
    // 思路参考 landscape 的实现方案（ https://github.com/hexojs/hexo-theme-landscape/blob/master/source/js/script.js#L89 ）
    // 可能的优化方向：如果能和 initViewerJs 的初始化结合在一起，或许能避免一些重复计算？或者直接在构建时生成，而不是在运行时由浏览器来处理。
    const postEntry = document.getElementsByClassName("kratos-page-content");
    if (postEntry.length > 0) {
      const images = postEntry[0].querySelectorAll("img[alt]");
      for (const img of images) {
        // 排除掉 linklist 里面的图片
        if (!img.closest?.(".kr-linklist")) {
          // 添加标题行
          img.classList.add("with-caption");
          img.insertAdjacentHTML(
            "afterend",
            `<span class="img-caption">${img.getAttribute("alt")}</span>`,
          );
        }
      }
    }
  };

  const makeDelay = (callback, ms) => {
    let timer = 0;
    return function () {
      let context = this,
        args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () {
        callback.apply(context, args);
      }, ms || 0);
    };
  };

  const initTocWidgetAnim = () => {
    const sidebarTocWidget = document.getElementById("krw-toc");
    const initFunc = () => {
      // 有toc的页面
      // 获取侧边栏所有的toc项
      const tocDOMs = sidebarTocWidget.getElementsByClassName("toc-item");
      // 元素高度映射记录
      const tocItems = [];
      try {
        Array.from(tocDOMs).forEach((tocItem) => {
          const linkItem = tocItem.querySelector(".toc-link");
          const titleText = decodeURI(linkItem.getAttribute("href"));
          if (titleText.substring(0, 1) != "#") {
            throw new Error("TOC 小标题链接无效，格式无限");
          }
          const titleElem = document.getElementById(titleText.substring(1));
          if (!titleElem) {
            throw new Error("TOC 小标题链接无效，未找到相关引用");
          }
          titleElem.setAttribute("data-toc-id", tocItems.length);
          tocItems.push({
            at: titleElem,
            el: tocItem,
          });
        });
      } catch (e) {
        console.log("错误：", e.message);
        Array.from(tocDOMs).forEach((tocItem) => {
          tocItem.classList.add("show");
        });
        return;
      }

      // 初始化为不存在的标题
      let curTocId = -1;
      // 标题激活状态修改函数
      const tocActivate = (newId) => {
        if (curTocId === newId) {
          // Do nothing...
          return;
        }
        if (curTocId !== -1 && tocItems[curTocId]) {
          // 清除旧标题激活状态
          tocItems[curTocId].el.classList.remove("active");
          tocItems[curTocId].el.classList.remove("show");
          // 清除旧元素层级展示状态
          let nCur = tocItems[curTocId].el;
          while (!nCur.classList.contains("toc")) {
            if (nCur.classList.contains("toc-item")) {
              nCur.classList.remove("show");
            }
            nCur = nCur.parentNode;
          }
        }
        if (newId !== -1 && tocItems[newId]) {
          // 构建新标题激活状态
          tocItems[newId].el.classList.add("active");
          tocItems[newId].el.classList.add("show");
          // 建立新元素层级展示状态
          let nCur = tocItems[newId].el;
          while (!nCur.classList.contains("toc")) {
            if (nCur.classList.contains("toc-item")) {
              nCur.classList.add("show");
            }
            nCur = nCur.parentNode;
          }

          // 滚动出现（延迟到展开动画之后，避免 jitter ）
          setTimeout(() => {
            const el = tocItems[newId]?.el;
            if (!el) {
              return;
            }
            scrollIntoView(el, {
              behavior: "smooth",
              block: "nearest",
              inline: "nearest",
              boundary: sidebarTocWidget,
            });
          }, 300);
        }
        curTocId = newId;
      };

      if ("IntersectionObserver" in window) {
        const applyDecision = makeDelay((i, pos) => {
          if (pos === window.scrollY) {
            window.requestAnimationFrame(() => {
              tocActivate(i);
            });
          } else {
            applyDecision(i, window.scrollY);
          }
        }, 100);

        const observer = new IntersectionObserver(
          (entries) => {
            let decision = null;
            entries.forEach((entry) => {
              const currentIndex = Number.parseInt(
                entry.target.getAttribute("data-toc-id"),
                10,
              );
              if (!entry.rootBounds) {
                // 缺失属性，跳过以避免报错（其实我也不知道为什么）
                return;
              }
              if (
                !entry.isIntersecting &&
                entry.boundingClientRect.top <= entry.rootBounds.top
              ) {
                decision = currentIndex;
              } else if (
                entry.isIntersecting &&
                entry.boundingClientRect.bottom <
                  entry.rootBounds.top + entry.rootBounds.height / 2 &&
                entry.intersectionRatio === 1
              ) {
                decision = currentIndex - 1;
              }
            });
            if (decision !== null) {
              applyDecision(decision, window.scrollY);
            }
          },
          {
            rootMargin: "-62px 0px 0px 0px",
            threshold: 1.0,
          },
        );
        tocItems.forEach((x) => {
          observer.observe(x.at);
        });
        window.addEventListener(
          "pjax:before",
          () => {
            observer.disconnect();
            tocItems.length = 0; // 奇妙的数组清空方式
          },
          { once: true },
        );
      } else {
        const tocUpdatePos = () => {
          tocItems.forEach((x) => {
            x.h = x.at.getBoundingClientRect().top + window.scrollY - 61; // 比 click 事件那里多减掉1，避免浏览器 round 后导致的判断失败
          });
        };

        tocUpdatePos();

        // 标题定位函数
        const tocGetId = () => {
          let newPos;
          if (
            !Number.isInteger(curTocId) ||
            curTocId < 0 ||
            curTocId > tocItems.length - 1
          ) {
            newPos = 0;
          } else {
            newPos = curTocId;
          }
          const nowY = window.scrollY;
          if (nowY >= tocItems[newPos].h) {
            if (nowY >= tocItems[tocItems.length - 1].h) {
              newPos = tocItems.length - 1;
            } else {
              while (nowY >= tocItems[newPos + 1].h) {
                newPos++;
              }
            }
          } else {
            while (nowY < tocItems[newPos].h) {
              newPos--;
              if (newPos < 0) break;
            }
          }
          return newPos;
        };

        // 处理事件的函数
        const tocOnScroll = makeDelay(() => {
          window.requestAnimationFrame(() => {
            tocActivate(tocGetId());
          });
        }, 100);

        const tocOnResize = makeDelay(() => {
          tocUpdatePos();
          window.requestAnimationFrame(() => {
            tocActivate(tocGetId());
          });
        }, 100);

        window.addEventListener("resize", tocOnResize);
        window.addEventListener("scroll", tocOnScroll);
        // pjax前销毁
        window.addEventListener(
          "pjax:before",
          () => {
            window.removeEventListener("resize", tocOnResize);
            window.removeEventListener("scroll", tocOnScroll);
            tocItems.length = 0; // 奇妙的数组清空方式
          },
          { once: true },
        );
      }

      // 阅读进度
      const readProgBar =
        document.getElementsByClassName("toc-progress-bar")[0];
      const articleElem = document.querySelector(".kratos-page-content");
      const setPercent = () => {
        // 参考 Butterfly 主题相关实现
        // https://github.com/jerryc127/hexo-theme-butterfly/blob/c1ac4a5e167f7bb26287fc9ca32a182cfc293231/source/js/main.js#L337-L346
        if (articleElem) {
          const currentTop =
            window.scrollY || document.documentElement.scrollTop;
          const docHeight = articleElem.clientHeight;
          const winHeight = document.documentElement.clientHeight;
          const headerHeight = articleElem.offsetTop;
          const contentMath =
            docHeight > winHeight
              ? docHeight - winHeight
              : document.documentElement.scrollHeight - winHeight;
          const scrollPercent = Math.max(
            0,
            Math.min((currentTop - headerHeight) / contentMath, 1),
          );
          const scrollPercentRound = Math.round(scrollPercent * 100);
          readProgBar.style.width = (scrollPercent * 100).toString() + "%";
          readProgBar.setAttribute("aria-valuenow", scrollPercentRound);
        }
      };
      const onTocProgressScroll = () => {
        window.requestAnimationFrame(setPercent);
      };
      window.addEventListener("scroll", onTocProgressScroll);
      window.addEventListener(
        "pjax:before",
        () => {
          window.removeEventListener("scroll", onTocProgressScroll);
        },
        { once: true },
      );
      setPercent(); // 初始运行一次
    };
    if (sidebarTocWidget) {
      if (
        sidebarTocWidget.classList.contains("kr-floating-toc") ||
        sidebarTocWidget.offsetParent !== null
      ) {
        initFunc();
      } else if ("IntersectionObserver" in window) {
        // Init when become visible
        new IntersectionObserver(initFunc, {
          threshold: 0,
          once: true,
        }).observe(sidebarTocWidget);
      }
    }
  };

  const initTopNavScrollToggle = (kr) => {
    // 判断设置参数
    if (!kr.enable) {
      return; // 没有启用
    }
    // 记录上一次滚动高度，用于判断滚动方向
    let lastHeight = window.innerHeight;
    // 记录顶部栏隐藏状态
    let isTopNavHidden = false;

    // 处理事件的函数
    const handleTopNavScrollToggle = () => {
      window.requestAnimationFrame(() => {
        if (lastHeight < window.scrollY) {
          // 向下滚动
          if (!isTopNavHidden) {
            document.body.classList.add("nav-up");
            isTopNavHidden = true;
          }
        } else if (lastHeight > window.scrollY) {
          // 向上滚动
          if (isTopNavHidden) {
            document.body.classList.remove("nav-up");
            isTopNavHidden = false;
          }
        }
        // 相等则不做处理
        lastHeight = window.scrollY;
      });
    };

    // 监听页面滚动事件
    window.addEventListener("wheel", handleTopNavScrollToggle);
  };

  const initActiveNav = () => {
    const menu = document.getElementById("kratos-primary-menu");
    if (!menu) {
      return;
    }
    const normalizePath = (p) => {
      if (!p) return "/";
      const cleaned = p.replace(/index\.html$/, "").replace(/\/+$/, "");
      return cleaned || "/";
    };
    const currentPath = normalizePath(window.location.pathname);

    menu.querySelectorAll(":scope > li").forEach((li) => {
      li.classList.remove("kr-nav-active");
      const links = li.querySelectorAll("a[href]");
      for (const link of links) {
        try {
          const linkUrl = new URL(link.getAttribute("href"), window.location.origin);
          if (linkUrl.origin !== window.location.origin) {
            continue;
          }
          const linkPath = normalizePath(linkUrl.pathname);
          const isMatch =
            linkPath === "/"
              ? currentPath === "/" || currentPath.startsWith("/page/")
              : currentPath === linkPath ||
                currentPath.startsWith(`${linkPath}/`);
          if (isMatch) {
            li.classList.add("kr-nav-active");
            break;
          }
        } catch (e) {
          // ignore malformed href
        }
      }
    });
  };

  const initCardReveal = () => {
    const cards = document.querySelectorAll("#main .kratos-hentry");
    cards.forEach((card, index) => {
      card.style.setProperty("--kr-stagger", Math.min(index, 7).toString());
      card.classList.remove("kr-reveal");
      void card.offsetWidth;
      card.classList.add("kr-reveal");
    });
  };

  const initFloatingToc = () => {
    const toggleBtn = document.getElementById("kr-toc-toggle");
    const tocPanel = document.querySelector("#krw-toc.kr-floating-toc");
    if (!toggleBtn || !tocPanel) {
      return;
    }

    const closeBtn = tocPanel.querySelector(".kr-floating-toc-close");
    let isOpen = false;

    const setOpen = (nextOpen) => {
      isOpen = nextOpen;
      tocPanel.classList.toggle("is-open", isOpen);
      toggleBtn.classList.toggle("is-open", isOpen);
      toggleBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
      tocPanel.setAttribute("aria-hidden", isOpen ? "false" : "true");
    };

    const onToggleClick = (e) => {
      e.stopPropagation();
      setOpen(!isOpen);
    };

    const onCloseClick = (e) => {
      e.stopPropagation();
      setOpen(false);
    };

    const onDocumentClick = (e) => {
      if (!isOpen) {
        return;
      }
      if (e.target.closest(".toc-link")) {
        setOpen(false);
        return;
      }
      if (!tocPanel.contains(e.target) && !toggleBtn.contains(e.target)) {
        setOpen(false);
      }
    };

    const onKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) {
        setOpen(false);
      }
    };

    toggleBtn.addEventListener("click", onToggleClick);
    closeBtn?.addEventListener("click", onCloseClick);
    document.addEventListener("click", onDocumentClick);
    document.addEventListener("keydown", onKeyDown);

    window.addEventListener(
      "pjax:before",
      () => {
        document.removeEventListener("click", onDocumentClick);
        document.removeEventListener("keydown", onKeyDown);
      },
      { once: true },
    );
  };

  const initTableWrap = () => {
    const tables = document.querySelectorAll(".kratos-page-content table");
    const compactTokenPattern =
      /^(?:v?\d+\.\d+(?:\.\d+)?(?:-[\w.-]+)?|\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2})?)$/i;

    tables.forEach((table) => {
      if (table.closest("figure.highlight")) {
        return;
      }
      if (!table.parentElement?.classList.contains("kr-table-wrap")) {
        const wrapper = document.createElement("div");
        wrapper.className = "kr-table-wrap";
        table.parentNode.insertBefore(wrapper, table);
        wrapper.appendChild(table);
      }
      table.classList.add("kr-table-wrapped");
      table.querySelectorAll("td").forEach((td) => {
        const text = td.textContent.trim();
        if (compactTokenPattern.test(text)) {
          td.classList.add("kr-cell-nowrap");
        }
      });
    });
  };

  const syncPageTypeClass = () => {
    document.body.classList.toggle("kr-page-404", !!document.querySelector(".kr-404"));
  };

  const initPerPage = () => {
    const items = [
      syncPageTypeClass,
      initActiveNav,
      initCardReveal,
      () => updateScrollProgress(true),
      initTocWidgetAnim,
      initFloatingToc,
      initTableWrap,
      initCodeCopy,
      initCollapseBoxControl,
      commentsLazyLoad,
      checkExpireNotify,
      generateImageCaption,
    ];

    // Execute each item with try block to prevent errors from breaking the entire loop
    for (const item of items) {
      try {
        item();
      } catch (e) {
        console.error(`Error: ${e}`);
        // Log the stack trace if available
        // Be careful with this, as it is non-standard and not supported in all browsers
        e.stack && console.error(e.stack);
      }
    }
  };

  const initPerPageWithConfig = (kr) => {
    const items = [
      () => initCopyrightNotice(kr.copyrightNoticeForCopy),
      () => initViewerJs(kr.viewerjs),
    ];

    // Execute each item with try block to prevent errors from breaking the entire loop
    for (const item of items) {
      try {
        item();
      } catch (e) {
        console.error(`Error: ${e}`);
        // Log the stack trace if available
        // Be careful with this, as it is non-standard and not supported in all browsers
        e.stack && console.error(e.stack);
      }
    }
  };

  const initClickEffect = () => {
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let container = document.getElementById("kr-click-fx");
    if (!container) {
      container = document.createElement("div");
      container.id = "kr-click-fx";
      container.setAttribute("aria-hidden", "true");
      document.body.appendChild(container);
    }

    const palette = [
      "var(--kr-accent)",
      "var(--kr-accent-secondary)",
      "#8ed0dc",
      "#f9f3cc",
    ];
    let lastBurstAt = 0;

    document.addEventListener(
      "pointerdown",
      (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) {
          return;
        }
        if (
          e.target &&
          typeof e.target.closest === "function" &&
          e.target.closest("input, textarea, select, [contenteditable='true']")
        ) {
          return;
        }
        const now = performance.now();
        if (now - lastBurstAt < 45) {
          return;
        }
        lastBurstAt = now;

        while (container.childElementCount >= 8) {
          container.firstElementChild.remove();
        }

        const burst = document.createElement("div");
        burst.className = "kr-click-burst";
        burst.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;

        const ripple = document.createElement("span");
        ripple.className = "kr-click-ripple";
        burst.appendChild(ripple);

        const sparkCount = 6;
        const baseAngle = Math.random() * Math.PI * 2;
        for (let i = 0; i < sparkCount; i++) {
          const spark = document.createElement("span");
          spark.className = "kr-click-spark";
          const angle =
            baseAngle +
            (i * Math.PI * 2) / sparkCount +
            (Math.random() - 0.5) * 0.45;
          const dist = 20 + Math.random() * 18;
          const size = 4 + Math.random() * 2;
          spark.style.width = `${size.toFixed(1)}px`;
          spark.style.height = `${size.toFixed(1)}px`;
          spark.style.setProperty("--dx", `${(Math.cos(angle) * dist).toFixed(1)}px`);
          spark.style.setProperty("--dy", `${(Math.sin(angle) * dist).toFixed(1)}px`);
          spark.style.setProperty(
            "--spark-color",
            palette[(i + Math.floor(Math.random() * palette.length)) % palette.length],
          );
          burst.appendChild(spark);
        }

        container.appendChild(burst);
        setTimeout(() => {
          burst.remove();
        }, 600);
      },
      { passive: true },
    );
  };

  const themeInit = () => {
    document.removeEventListener("DOMContentLoaded", themeInit, false);
    window.removeEventListener("load", themeInit, false);

    loadConfig()
      .then((kr) => {
        const items = [
          () => initCopyEventListener(kr.copyrightNoticeForCopy),
          () => initUpTime(kr.uptime),
          () => initTopNavScrollToggle(kr.topNavScrollToggle),
          () => initPerPageWithConfig(kr),
        ];

        // Execute each item with try block to prevent errors from breaking the entire loop
        for (const item of items) {
          try {
            item();
          } catch (e) {
            console.error(`Error: ${e}`);
            // Log the stack trace if available
            // Be careful with this, as it is non-standard and not supported in all browsers
            e.stack && console.error(e.stack);
          }
        }
        window.addEventListener("pjax:complete", () => {
          initPerPageWithConfig(kr);
        });
      })
      .catch((e) => {
        console.error(`Load config failed: ${e}`);
      });

    const items = [
      initPageScrollDown,
      initOffcanvas,
      initClickEffect,
      initPerPage,
    ];

    // Execute each item with try block to prevent errors from breaking the entire loop
    for (const item of items) {
      try {
        item();
      } catch (e) {
        console.error(`Error: ${e}`);
        // Log the stack trace if available
        // Be careful with this, as it is non-standard and not supported in all browsers
        e.stack && console.error(e.stack);
      }
    }
    window.addEventListener("pjax:complete", () => {
      initPerPage();
    });
  };

  if (document.readyState === "complete") {
    setTimeout(themeInit);
  } else {
    document.addEventListener("DOMContentLoaded", themeInit, false);
    window.addEventListener("load", themeInit, false); //fallback
  }
})();
