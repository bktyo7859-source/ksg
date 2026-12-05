(() => {
 'use strict';
 const root=document.documentElement;
 const form=document.querySelector('#cookie-preferences');
 const status=document.querySelector('#preference-status');
 let statusMessage=null;
 const t=(en,nl)=>root.lang==='nl'?nl:en;
 function translate(){
  const lang=root.lang==='nl'?'nl':'en';
  document.querySelectorAll('[data-utility-en]').forEach(el=>{el.textContent=el.getAttribute('data-utility-'+lang);});
  const cookies=document.body.dataset.utilityPage==='cookies';
  document.title=t(cookies?'Cookies & preferences · Veluwe':'Privacy · Veluwe',cookies?'Cookies & voorkeuren · Veluwe':'Privacy · Veluwe');
  if(statusMessage&&status)status.textContent=t(...statusMessage);
  document.querySelector('.utility-skip').textContent=t('Skip to content','Ga naar de inhoud');
  if(form){form.setAttribute('aria-label',t('Cookie preferences','Cookievoorkeuren'));document.querySelector('#preferences-title').textContent=t('Cookie preferences','Cookievoorkeuren');}
  document.querySelector('.utility-contents')?.setAttribute('aria-label',t('On this page','Op deze pagina'));
  document.querySelector('.utility-footer nav')?.setAttribute('aria-label',t('Privacy and preferences','Privacy en voorkeuren'));
 }
 function apply(value){
  if(!form)return;
  form.elements.analytics.checked=value.analytics;
  form.elements.marketing.checked=value.marketing;
 }
 function update(choice){
  const result=window.veluweCookiePreferences.save(choice);
  apply(result.value);
  statusMessage=result.persisted
   ?['Preferences saved on this device.','Voorkeuren opgeslagen op dit apparaat.']
   :['Your browser could not save these choices. No optional tracking is used.','Je browser kon deze keuzes niet opslaan. Er wordt geen optionele tracking gebruikt.'];
  status.textContent=t(...statusMessage);
 }
 if(form){
  apply(window.veluweCookiePreferences.read());
  form.addEventListener('submit',event=>{event.preventDefault();update({analytics:form.elements.analytics.checked,marketing:form.elements.marketing.checked});});
  form.querySelector('[data-consent-reject]').addEventListener('click',()=>update({analytics:false,marketing:false}));
  form.querySelector('[data-consent-accept]').addEventListener('click',()=>update({analytics:true,marketing:true}));
 }
 function storage(event){if(event.key===window.veluweCookiePreferences.storageKey)apply(window.veluweCookiePreferences.read());}
 addEventListener('storage',storage);
 const observer=new MutationObserver(translate);observer.observe(root,{attributes:true,attributeFilter:['lang']});translate();
 addEventListener('veluwe:page-retired',()=>{observer.disconnect();removeEventListener('storage',storage);},{once:true});
})();
