/* Keep browser metadata aligned with the existing EN/NL page copy. Crawlers receive static build-time tags. */
(() => {
  const root=document.documentElement;
  function set(selector,value){const node=document.querySelector(selector);if(node&&node.getAttribute('content')!==value)node.setAttribute('content',value);}
  function sync(){
    const title=document.title,description=document.querySelector('meta[name="description"]')?.content;
    set('meta[property="og:title"]',title);set('meta[name="twitter:title"]',title);
    if(description){set('meta[property="og:description"]',description);set('meta[name="twitter:description"]',description);}
    set('meta[property="og:locale"]',root.lang==='nl'?'nl_NL':'en_GB');
    set('meta[property="og:locale:alternate"]',root.lang==='nl'?'en_GB':'nl_NL');
  }
  const observer=new MutationObserver(sync);
  observer.observe(root,{attributes:true,attributeFilter:['lang']});
  const title=document.querySelector('title'),description=document.querySelector('meta[name="description"]');
  if(title)observer.observe(title,{subtree:true,childList:true,characterData:true});
  if(description)observer.observe(description,{attributes:true,attributeFilter:['content']});
  document.addEventListener('veluwe:language-change',sync);
  addEventListener('veluwe:page-retired',()=>{observer.disconnect();document.removeEventListener('veluwe:language-change',sync);},{once:true});
  sync();
})();
