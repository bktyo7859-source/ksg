(() => {
  'use strict';
  const local=location.hostname==='localhost'||location.hostname==='127.0.0.1'||location.hostname==='[::1]'||location.hostname.endsWith('.localhost');
  const sandbox=local&&new URLSearchParams(location.search).get('arcadeDev')==='1';
  let temporary=null;
  const key='veluwe-berry-run';
  const legacy=['veluwe-berry-run-v3','veluwe-berry-run-v2','veluwe-berry-run-v1'];
  function valid(value) {
    return value && [1,2,3].includes(value.version) && ['title','playing','complete'].includes(value.mode) && Array.isArray(value.collected);
  }
  function read() {
    if(sandbox)return temporary?JSON.parse(JSON.stringify(temporary)):null;
    for(const candidate of [key,...legacy]) {
      try { const value=JSON.parse(localStorage.getItem(candidate)); if(valid(value))return value; } catch (_) {}
    }
    return null;
  }
  function write(value) {
    const encoded=JSON.stringify({...value,updatedAt:Date.now()});
    if(sandbox){temporary=JSON.parse(encoded);return true;}
    try {localStorage.setItem(key,encoded);return localStorage.getItem(key)===encoded;}catch(_){return false;}
  }
  window.veluweBerrySave={key,read,write,sandbox};
})();
