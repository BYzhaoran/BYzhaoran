(() => {
  'use strict';
  const directory = new URL('../docs/posts/', location.href);
  const stream = document.querySelector('#posts');
  const message = document.querySelector('#post-message');
  const count = document.querySelector('#post-count');
  const search = document.querySelector('#post-search');
  const filters = document.querySelector('#category-filters');
  const categoryNames = { 'Engineering Notes': '工程笔记', Blog: '博客随笔' };
  let entries = [];
  let selected = '';
  let unavailable = 0;

  const node = (name, text, className) => {
    const element = document.createElement(name);
    if (text != null) element.textContent = text;
    if (className) element.className = className;
    return element;
  };

  const urlFor = (value, source) => {
    try {
      const url = new URL(value, source);
      return /^(https?:|mailto:|file:)$/.test(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  };
  const inline = (parent, text, source) => {
    const pattern = /(!?)\[([^\]]*)\]\(([^)\s]+)\)|\x60([^\x60]+)\x60|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
    let end = 0;
    for (const match of text.matchAll(pattern)) {
      const [token, image, label, target, code, strong, italic] = match;
      parent.append(text.slice(end, match.index));
      if (target) {
        const url = urlFor(target, source);
        if (!url || (image && url.startsWith('mailto:'))) parent.append(token);
        else if (image) {
          const img = node('img');
          img.src = url;
          img.alt = label;
          img.loading = 'lazy';
          parent.append(img);
        } else {
          const link = node('a', label);
          link.href = url;
          parent.append(link);
        }
      } else {
        parent.append(node(code ? 'code' : strong ? 'strong' : 'em', code ?? strong ?? italic));
      }
      end = match.index + token.length;
    }
    parent.append(text.slice(end));
    return parent;
  };

  function renderMarkdown(markdown, source) {
    const result = document.createDocumentFragment();
    let paragraph = [];
    let list = null;
    let code = null;
    const flushParagraph = () => {
      if (paragraph.length) result.append(inline(node('p'), paragraph.join(' '), source));
      paragraph = [];
    };
    const flushCode = () => {
      const pre = node('pre');
      pre.append(node('code', code.join('\n')));
      result.append(pre);
      code = null;
    };
    for (const line of markdown.split('\n')) {
      const text = line.trim();
      if (/^\x60{3}/.test(text)) {
        flushParagraph();
        list = null;
        if (code) flushCode();
        else code = [];
        continue;
      }
      if (code) { code.push(line); continue; }
      if (!text) { flushParagraph(); list = null; continue; }
      const heading = text.match(/^(#{1,6})\s+(.+)$/);
      const item = text.match(/^([-+*]|\d+\.)\s+(.+)$/);
      if (heading || item || text.startsWith('>') || /^(-{3,}|\*{3,}|_{3,})$/.test(text)) {
        flushParagraph();
        if (item) {
          const type = /\d/.test(item[1]) ? 'ol' : 'ul';
          if (!list || list.localName !== type) {
            list = node(type);
            if (type === 'ol') list.start = Number.parseInt(item[1], 10);
            result.append(list);
          }
          list.append(inline(node('li'), item[2], source));
          continue;
        }
        list = null;
        if (heading) result.append(inline(node('h' + Math.min(6, heading[1].length + 1)), heading[2], source));
        else if (text.startsWith('>')) result.append(inline(node('blockquote'), text.replace(/^>\s?/, ''), source));
        else result.append(node('hr'));
      } else {
        list = null;
        paragraph.push(text);
      }
    }
    if (code) flushCode();
    flushParagraph();
    return result;
  }

  async function read(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error('Could not load ' + path);
    return response;
  }

  async function createEntry(meta, index) {
    if (typeof meta.file !== 'string' || !/^[^/\\]+\.md$/i.test(meta.file)) throw new Error('Invalid post filename');
    const source = new URL(encodeURIComponent(meta.file), directory);
    const raw = await (await read(source)).text();
    const markdown = raw.replace(/\r\n?/g, '\n').replace(/^---[ \t]*\n[\s\S]*?\n---[ \t]*(?:\n|$)/, '').trim();
    const first = markdown.match(/^#\s+([^\n]+)/);
    const body = first ? markdown.slice(first[0].length).trimStart() : markdown;
    const title = first?.[1] ?? meta.file.replace(/\.md$/i, '');
    const abstract = body.split('\n').find(line => line.trim() && !/^\s*(#|>|[-*+]\s|\x60{3})/.test(line));
    const summary = abstract?.replace(/[\x60*_]/g, '').slice(0, 110) || '打开这篇记录，查看完整工程笔记。';
    const category = meta.category || 'Engineering Notes';
    const label = categoryNames[category] ?? category;

    const entry = node('details', null, 'post-entry panel');
    entry.id = meta.file.replace(/\.md$/i, '').toLowerCase().replace(/[\s_]+/g, '-');
    const header = node('summary');
    const number = node('span', String(index + 1).padStart(2, '0'), 'episode-no mono');
    number.setAttribute('aria-hidden', 'true');
    const info = node('div');
    const metadata = node('span', null, 'post-entry-meta card-label mono');
    const time = node('time', meta.date || '未标注日期');
    if (/^\d{4}-\d{2}-\d{2}$/.test(meta.date)) time.dateTime = meta.date;
    metadata.append(node('span', label), time);
    info.append(metadata, node('h2', title), node('span', summary, 'post-summary'));
    const action = node('span', null, 'post-action');
    action.setAttribute('aria-hidden', 'true');
    if (typeof meta.cover === 'string' && /^[a-z0-9-]+\.webp$/i.test(meta.cover)) {
      const cover = node('img', null, 'post-cover');
      cover.src = new URL('../assets/' + meta.cover, location.href);
      cover.alt = '';
      cover.width = 175;
      cover.height = 108;
      cover.loading = 'lazy';
      header.append(cover);
    } else {
      header.append(number);
    }
    header.append(info, action);
    const content = node('div', null, 'post-body');
    content.append(renderMarkdown(body, source));
    const direct = node('a', '本文直达链接', 'post-source');
    direct.href = '#' + encodeURIComponent(entry.id);
    content.append(direct, '　');
    const original = node('a', '查看原始 Markdown ↗', 'post-source');
    original.href = source.href;
    content.append(original);
    entry.append(header, content);

    return { entry, category, terms: [title, markdown, category, label, meta.date].join(' ').toLowerCase() };
  }

  function refresh() {
    const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const { entry, category, terms: content } of entries) {
      const visible = (!selected || selected === category) && terms.every(term => content.includes(term));
      entry.hidden = !visible;
      if (visible) shown++;
    }
    count.textContent = shown + ' / ' + entries.length + ' 篇记录';
    message.textContent = shown ? (unavailable ? unavailable + ' 篇记录暂未加载。' : '') : '没有符合条件的记录。';
    message.hidden = !message.textContent;
    for (const button of filters.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.category === selected));
  }

  function openFromHash() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const match = entries.find(({ entry }) => entry.id === id);
    if (!match) return;
    selected = '';
    search.value = '';
    refresh();
    match.entry.open = true;
    requestAnimationFrame(() => match.entry.scrollIntoView({ block: 'start', behavior: 'instant' }));
  }

  async function load() {
    try {
      const manifest = await (await read(new URL('index.json', directory))).json();
      if (!Array.isArray(manifest)) throw new Error('Invalid post index');
      const sorted = [...manifest].sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')));
      const results = await Promise.allSettled(sorted.map(createEntry));
      entries = results.filter(result => result.status === 'fulfilled').map(result => result.value);
      unavailable = results.length - entries.length;
      if (!entries.length) {
        message.textContent = unavailable ? '文章暂时无法加载，可稍后重试。' : '还没有发布工程笔记。';
        return;
      }

      stream.replaceChildren(...entries.map(({ entry }) => entry));
      for (const category of ['', ...new Set(entries.map(entry => entry.category))]) {
        const button = node('button', categoryNames[category] ?? (category || '全部'));
        button.type = 'button';
        button.dataset.category = category;
        button.addEventListener('click', () => { selected = category; refresh(); });
        filters.append(button);
      }
      search.addEventListener('input', refresh);
      window.addEventListener('hashchange', openFromHash);
      document.querySelector('#archive-tools').hidden = false;
      refresh();
      openFromHash();
    } catch {
      message.textContent = '暂时无法读取文章索引。请确认网站通过 HTTP 服务打开，再尝试刷新。';
    }
  }

  load();
})();
