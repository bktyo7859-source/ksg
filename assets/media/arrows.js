/* Draw navigation arrows as vectors instead of OS-dependent emoji glyphs. */
(() => {
  'use strict';
  const directions={'→':0,'➡':0,'➜':0,'←':180,'⬅':180,'↑':-90,'↓':90,'↗':-45,'↘':45};
  const pattern=/([→←↑↓↗↘➡⬅➜])\uFE0F?/g;
  function replace(text){
    if(!text.parentElement||text.parentElement.closest('script,style,textarea,pre,code,svg,[contenteditable="true"]'))return;
    const value=text.nodeValue;if(!/[→←↑↓↗↘➡⬅➜]/.test(value))return;
    const fragment=document.createDocumentFragment();let previous=0;
    for(const match of value.matchAll(pattern)){
      fragment.append(document.createTextNode(value.slice(previous,match.index)));
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
      svg.classList.add('veluwe-arrow');
      svg.style.cssText='display:inline-block;width:1em;height:1em;vertical-align:-.12em;flex-shrink:0;overflow:visible;pointer-events:none';
      const path=document.createElementNS(svg.namespaceURI,'path');
      path.setAttribute('d','M4 12h16m-7-7 7 7-7 7');path.setAttribute('transform',`rotate(${directions[match[1]]} 12 12)`);
      path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.7');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');
      svg.append(path);fragment.append(svg);previous=match.index+match[0].length;
    }
    fragment.append(document.createTextNode(value.slice(previous)));text.replaceWith(fragment);
  }
  function scan(node){
    if(node.nodeType===3){replace(node);return;}
    if(node.nodeType!==1||node.closest('script,style,svg'))return;
    const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT),texts=[];
    while(walker.nextNode())texts.push(walker.currentNode);texts.forEach(replace);
  }
  function start(){
    scan(document.body);
    const observer=new MutationObserver(records=>{for(const record of records){if(record.type==='characterData')replace(record.target);else record.addedNodes.forEach(scan);}});
    observer.observe(document.body,{subtree:true,childList:true,characterData:true});
    addEventListener('veluwe:page-retired',()=>observer.disconnect(),{once:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
