(() => {
  const year = document.querySelector('#year');
  if (year) year.textContent = new Date().getFullYear();

  const snake = document.querySelector('#snake');
  if (snake) {
    const showFallback = () => {
      snake.hidden = true;
      document.querySelector('#snake-fallback').hidden = false;
    };
    snake.addEventListener('error', showFallback);
    if (snake.complete && !snake.naturalWidth) showFallback();
  }

  const list = document.querySelector('#updates-list');
  if (!list) return;
  const source = document.querySelector('#updates-source');
  const render = (items, label) => {
    if (!Array.isArray(items)) throw new Error('Invalid updates');
    const rows = items.slice(0, 8).map(({ date, text }) => {
      const row = document.createElement('li');
      const time = document.createElement('time');
      if (/^\d{4}-\d{2}(?:-\d{2})?$/.test(date)) time.dateTime = date;
      time.textContent = date;
      const content = document.createElement('span');
      content.textContent = text;
      row.append(time, content);
      return row;
    });
    const empty = document.createElement('li');
    empty.textContent = '暂无更新记录。';
    list.replaceChildren(...(rows.length ? rows : [empty]));
    source.textContent = label;
  };

  const retrieve = async (path) => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(path);
    return response;
  };

  (async () => {
    try {
      const data = await (await retrieve('updates.json')).json();
      render(data.updates ?? data, 'UPDATES.JSON');
    } catch {
      try {
        const markdown = await (await retrieve('docs/README.md')).text();
        const items = Array.from(markdown.matchAll(/^\s*[-*]\s*(\d{4}[-/.]\d{1,2}(?:[-/.]\d{1,2})?)\s*[:：-]\s*(.+)$/gm),
          ([, date, text]) => ({ date: date.replace(/[./]/g, '-'), text }));
        render(items, 'DOCS/README');
      } catch {
        const row = document.createElement('li');
        row.textContent = '日志暂时无法加载。';
        list.replaceChildren(row);
        source.textContent = 'UNAVAILABLE';
      }
    }
  })();
})();
