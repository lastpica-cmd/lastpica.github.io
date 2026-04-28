(function () {
  "use strict";

  var MD_PATH = "introduce.md";

  function escapeHtml(raw) {
    return String(raw)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatInline(text) {
    var parts = String(text).split(/\*\*/);
    var out = "";
    for (var i = 0; i < parts.length; i++) {
      out +=
        i % 2 === 1
          ? "<strong>" + escapeHtml(parts[i]) + "</strong>"
          : escapeHtml(parts[i]);
    }
    return out;
  }

  function parseMd(md) {
    var lines = String(md).split(/\r?\n/);
    var blocks = [];
    var para = [];
    var i = 0;

    function flushPara() {
      if (para.length) {
        blocks.push({ type: "p", text: para.join("\n") });
        para = [];
      }
    }

    while (i < lines.length) {
      var line = lines[i];

      if (line.trim() === "---") {
        flushPara();
        blocks.push({ type: "hr" });
        i++;
        continue;
      }

      if (line.indexOf("### ") === 0) {
        flushPara();
        blocks.push({ type: "h3", text: line.slice(4).trim() });
        i++;
        continue;
      }

      if (line.indexOf("## ") === 0) {
        flushPara();
        blocks.push({ type: "h2", text: line.slice(3).trim() });
        i++;
        continue;
      }

      if (line.indexOf("# ") === 0) {
        flushPara();
        blocks.push({ type: "h1", text: line.slice(2).trim() });
        i++;
        continue;
      }

      if (line.trim() === "") {
        flushPara();
        i++;
        continue;
      }

      para.push(line);
      i++;
    }

    flushPara();
    return blocks;
  }

  function splitHero(blocks) {
    var idx = blocks.findIndex(function (b) {
      return b.type === "h2";
    });
    if (idx === -1) {
      return { hero: blocks, article: [] };
    }
    return {
      hero: blocks.slice(0, idx),
      article: blocks.slice(idx),
    };
  }

  function buildTodoIds(articleBlocks) {
    var h2Count = 0;
    var h3Count = 0;
    return articleBlocks.map(function (b) {
      if (b.type === "h2") {
        h2Count++;
        h3Count = 0;
        return { block: b, id: "section-" + h2Count };
      }
      if (b.type === "h3") {
        h3Count++;
        return { block: b, id: "subsection-" + h2Count + "-" + h3Count };
      }
      return { block: b, id: null };
    });
  }

  function renderHero(heroBlocks) {
    var titleEl = document.querySelector(".hero-title");
    var deckEl = document.getElementById("hero-deck");
    var subtitleParts = [];

    for (var i = 0; i < heroBlocks.length; i++) {
      var b = heroBlocks[i];
      if (b.type === "h1") {
        if (titleEl) titleEl.textContent = b.text;
      } else if (b.type === "p") {
        subtitleParts.push(formatInline(b.text));
      }
    }

    if (deckEl) {
      if (subtitleParts.length) {
        deckEl.innerHTML = subtitleParts.join("<br>\n");
        deckEl.hidden = false;
      } else {
        deckEl.textContent = "EDITOR AT LARGE · PRODUCT & NARRATIVE";
        deckEl.hidden = false;
      }
    }
  }

  function renderArticleFixed(annotated) {
    var html = [];
    var h2Index = 0;

    for (var i = 0; i < annotated.length; i++) {
      var item = annotated[i];
      var b = item.block;

      if (b.type === "hr") {
        html.push("<hr>");
        continue;
      }

      if (b.type === "h2") {
        var label = h2Index === 0 ? "OPENING" : "SECTION";
        h2Index++;
        html.push(
          '<h2 class="' +
            (h2Index === 1 ? "first-section-title " : "") +
            '" id="' +
            escapeHtml(item.id) +
            '"><span class="section-kicker">' +
            label +
            '</span><span class="section-title">' +
            formatInline(b.text) +
            "</span></h2>"
        );
        continue;
      }

      if (b.type === "h3") {
        html.push(
          "<h3 id=\"" +
            escapeHtml(item.id) +
            "\">" +
            formatInline(b.text) +
            "</h3>"
        );
        continue;
      }

      if (b.type === "p") {
        html.push("<p>" + formatInline(b.text) + "</p>");
      }
    }

    return html.join("\n");
  }

  function buildToc(annotated) {
    var items = [];
    for (var i = 0; i < annotated.length; i++) {
      var item = annotated[i];
      if (item.id && (item.block.type === "h2" || item.block.type === "h3")) {
        items.push({
          id: item.id,
          text: item.block.text,
          sub: item.block.type === "h3",
        });
      }
    }
    return items;
  }

  function fillToc(container, items) {
    if (!container || !items.length) return;
    var ul = document.createElement("ul");
    ul.className = "toc-list";
    items.forEach(function (it) {
      var li = document.createElement("li");
      if (it.sub) li.className = "toc-sub";
      var a = document.createElement("a");
      a.href = "#" + it.id;
      a.textContent = it.text;
      li.appendChild(a);
      ul.appendChild(li);
    });
    container.innerHTML =
      '<span class="mono-label">IN THIS PAGE</span>';
    container.appendChild(ul);
    container.hidden = false;
  }

  function showError(msg) {
    var el = document.getElementById("load-error");
    if (!el) return;
    el.innerHTML = msg;
    el.hidden = false;
  }

  function run() {
    fetch(MD_PATH, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var blocks = parseMd(text);
        var split = splitHero(blocks);
        renderHero(split.hero);

        var annotated = buildTodoIds(split.article);
        var articleEl = document.getElementById("article");
        if (articleEl) {
          articleEl.innerHTML = renderArticleFixed(annotated);
        }

        var tocItems = buildToc(annotated);
        var toc = document.getElementById("toc");
        var tocMobile = document.getElementById("toc-mobile");
        fillToc(toc, tocItems);
        fillToc(tocMobile, tocItems);

        var toggle = document.getElementById("toc-toggle");
        var drawer = document.getElementById("toc-drawer");
        var closeBtn = document.getElementById("toc-close");

        if (window.matchMedia("(max-width: 899px)").matches && tocItems.length) {
          if (toggle) toggle.hidden = false;
        }

        function openDrawer(open) {
          if (!drawer || !toggle) return;
          drawer.hidden = !open;
          toggle.setAttribute("aria-expanded", open ? "true" : "false");
          if (open) {
            var c = drawer.querySelector("a");
            if (c) c.focus();
          }
        }

        if (toggle && drawer) {
          toggle.addEventListener("click", function () {
            openDrawer(drawer.hidden);
          });
        }
        if (closeBtn && drawer) {
          closeBtn.addEventListener("click", function () {
            openDrawer(false);
          });
        }
        if (drawer) {
          drawer.addEventListener("click", function (e) {
            if (e.target && e.target.tagName === "A") openDrawer(false);
          });
        }
      })
      .catch(function (err) {
        showError(
          "<strong>introduce.md을 불러오지 못했습니다.</strong><br>" +
            "로컬에서 <code>index.html</code>을 파일로만 열면(<code>file://</code>) 브라우저 보안 때문에 실패할 수 있습니다. " +
            "VS Code Live Server나 <code>npx serve .</code>처럼 정적 서버로 루트를 띄운 뒤 확인해 주세요.<br>" +
            "<small>GitHub Pages에 푸시하면 같은 폴더의 <code>introduce.md</code>가 함께 배포되어 정상 동작합니다.</small><br>" +
            "<code>" +
            escapeHtml(String(err && err.message ? err.message : err)) +
            "</code>"
        );
        var deckEl = document.getElementById("hero-deck");
        if (deckEl) {
          deckEl.textContent = "EDITOR AT LARGE · PRODUCT & NARRATIVE";
          deckEl.hidden = false;
        }
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
})();
