(() => {
  function translate() {
    const language = document.documentElement.lang === 'nl' ? 'nl' : 'en';
    document.querySelectorAll('[data-cabin-en]').forEach(node => { node.textContent = node.getAttribute(`data-cabin-${language}`); });
    for (const [attribute, name] of [['alt','alt'],['aria-label','label'],['content','content']]) {
      document.querySelectorAll(`[data-cabin-${name}-en]`).forEach(node => { node.setAttribute(attribute,node.getAttribute(`data-cabin-${name}-${language}`)); });
    }
  }
  document.addEventListener('veluwe:language-change',translate);
  translate();
})();
