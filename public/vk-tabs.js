// Browser / CLI tabs for lesson pages (markup from scripts/convert.mjs).
// The choice is remembered and applied to every tab set that has the same tab,
// so a learner who picks CLI once keeps seeing CLI.
(() => {
  const KEY = 'vk-workshop-tab';
  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch {}

  const sets = [...document.querySelectorAll('.vk-tabs')];
  const select = (set, id, focus) => {
    for (const tab of set.querySelectorAll(':scope > .vk-tab')) tab.hidden = tab.dataset.id !== id;
    for (const button of set.querySelectorAll(':scope > .vk-tablist > button')) {
      const on = button.dataset.id === id;
      button.setAttribute('aria-selected', String(on));
      button.tabIndex = on ? 0 : -1;
      if (on && focus) button.focus();
    }
  };

  sets.forEach((set, n) => {
    const tabs = [...set.querySelectorAll(':scope > .vk-tab')];
    if (!tabs.length) return;
    const list = document.createElement('div');
    list.className = 'vk-tablist';
    list.setAttribute('role', 'tablist');
    tabs.forEach((tab, i) => {
      const id = tab.dataset.id || `tab-${i}`;
      tab.dataset.id = id;
      tab.id = `vk-tab-${n}-${i}`;
      tab.setAttribute('role', 'tabpanel');
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', tab.id);
      button.dataset.id = id;
      button.textContent = tab.dataset.label || id;
      button.addEventListener('click', () => {
        try { localStorage.setItem(KEY, id); } catch {}
        for (const other of sets) if (other.querySelector(`:scope > .vk-tab[data-id="${CSS.escape(id)}"]`)) select(other, id, false);
      });
      button.addEventListener('keydown', (event) => {
        const buttons = [...list.children];
        const at = buttons.indexOf(button);
        const next = event.key === 'ArrowRight' ? at + 1 : event.key === 'ArrowLeft' ? at - 1 : null;
        if (next === null) return;
        event.preventDefault();
        const target = buttons[(next + buttons.length) % buttons.length];
        select(set, target.dataset.id, true);
      });
      list.append(button);
    });
    set.prepend(list);
    set.classList.add('is-ready');
    const ids = tabs.map((t) => t.dataset.id);
    select(set, ids.includes(stored) ? stored : ids[0], false);
  });
})();
