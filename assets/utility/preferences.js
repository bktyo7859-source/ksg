/* Preferences only: this portfolio does not load analytics or marketing services. */
(() => {
 'use strict';
 const key='veluwe-cookie-preferences-v1';
 const lifetime=365*24*60*60*1000;
 const defaults=()=>({version:1,necessary:true,analytics:false,marketing:false});
 function read(){
  try{
   const saved=JSON.parse(localStorage.getItem(key));
   if(saved?.version===1&&Number.isFinite(saved.expiresAt)&&saved.expiresAt>Date.now())
    return {...defaults(),analytics:saved.analytics===true,marketing:saved.marketing===true,savedAt:saved.savedAt,expiresAt:saved.expiresAt};
  }catch(_){}
  return defaults();
 }
 function save(choice){
  const now=Date.now(),value={...defaults(),analytics:choice.analytics===true,marketing:choice.marketing===true,savedAt:now,expiresAt:now+lifetime};
  let persisted=true;try{localStorage.setItem(key,JSON.stringify(value));}catch(_){persisted=false;}
  if(persisted)window.dispatchEvent(new CustomEvent('veluwe:cookie-preferences',{detail:value}));
  return {value,persisted};
 }
 window.veluweCookiePreferences=Object.freeze({read,save,storageKey:key});
})();
