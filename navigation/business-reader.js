// All previews use the local descriptions. No external site is contacted until a reader opens the original.
export function vignette(group) {
  return `<svg class="biz-art" aria-hidden="true" viewBox="0 0 120 80"><use href="assets/ui/business/vignettes.svg#${group.id}"></use></svg>`;
}

export function mountReader(shell, { icon, escape, linkAttrs, choices, selectCategory }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'biz-reader';
  dialog.setAttribute('aria-labelledby', 'biz-read-title');
  dialog.innerHTML = `<div class="biz-read-top">
    <span></span>
    <button data-dismiss aria-label="关闭导读" autofocus>${icon('x')}</button>
  </div>
  <div class="biz-read-body"></div>
  <div class="biz-read-step">
    <button data-step="-1" aria-label="上一条">${icon('chevron-right')} 上一条</button>
    <span></span>
    <button data-step="1" aria-label="下一条">下一条 ${icon('chevron-right')}</button>
  </div>`;
  shell.append(dialog);
  const body = dialog.querySelector('.biz-read-body');
  const top = dialog.querySelector('.biz-read-top span');
  const steps = dialog.querySelector('.biz-read-step');
  let items, position, pair;

  function source(site) {
    return `<div class="biz-read-source">
      <h3>${escape(site.prompt)}</h3>
      <p>${escape(site.description)}</p>
      <strong>${escape(site.name)}</strong>
      <small>${escape(site.format)}${site.date ? ' · ' + escape(site.date) : ''}</small>
      <a ${linkAttrs(site)}>打开原文 ${icon('arrow-up-right')}<span>${escape(site.host)}</span></a>
    </div>`;
  }

  function paint() {
    const site = items[position];
    const group = choices.get(site.topic);
    dialog.dataset.color = group.color;
    dialog.classList.toggle('is-comparing', !!pair);
    top.innerHTML = icon(group.icon) + escape(pair ? '同题对读' : group.title + ' · 来源导读');
    const intro = `<div class="biz-read-intro"><h2 id="biz-read-title">${escape(group.question)}</h2>${vignette(group)}</div>`;
    if (pair) {
      body.innerHTML = intro + `<div class="biz-pair">${pair.map((index, slot) => `<section>
        <label>视角 ${slot ? '二' : '一'}
          <select data-slot="${slot}">${items.map((item, i) =>
            `<option value="${i}" ${i === index ? 'selected' : ''}>${escape(item.perspective)}</option>`
          ).join('')}</select>
        </label>${source(items[index])}
      </section>`).join('')}</div>`;
    } else {
      body.innerHTML = intro + source(site) + `<button data-explore>${group.feature ? '对比其他视角' : '查看同主题的 ' + group.items.length + ' 个来源'} ${icon('arrow-right')}</button>`;
      steps.querySelector('span').textContent = (position + 1) + ' / ' + items.length;
    }
    steps.hidden = !!pair || items.length < 2;
  }

  function open(sources, id, compare = false) {
    items = sources;
    position = Math.max(0, items.findIndex(site => site.id === id));
    // Start with the canal authority and residents when entering from the topic.
    const partner = position === 0 ? Math.min(2, items.length - 1) : 0;
    pair = compare ? [position, partner] : null;
    paint();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }

  function advance(delta) {
    position = (position + delta + items.length) % items.length;
    paint();
    dialog.scrollTop = 0;
  }

  dialog.addEventListener('change', event => {
    const slot = Number(event.target.dataset.slot);
    const next = Number(event.target.value);
    if (pair[1 - slot] === next) pair[1 - slot] = pair[slot];
    pair[slot] = next;
    paint();
    body.querySelector(`[data-slot="${slot}"]`).focus({ preventScroll: true });
  });
  dialog.addEventListener('keydown', event => {
    if (pair || event.altKey || event.ctrlKey || event.metaKey || items.length < 2) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      advance(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  dialog.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (event.target === dialog || button?.hasAttribute('data-dismiss')) dialog.close();
    if (button?.dataset.step) advance(Number(button.dataset.step));
    if (button?.hasAttribute('data-explore')) {
      const group = choices.get(items[position].topic);
      if (group.feature) {
        open(group.items, items[position].id, true);
        body.querySelector('select').focus();
      } else {
        dialog.close();
        selectCategory(group.id);
      }
    }
  });
  return { dialog, open };
}
