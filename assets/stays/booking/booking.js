(() => {
 'use strict';
 const form=document.getElementById('booking-form');
 const picker=document.getElementById('stay-dates-dialog');
 const response=document.getElementById('booking-dialog');
 if(!form||!picker||!response||form.dataset.stayDatesBound)return;
 form.dataset.stayDatesBound='true';
 const arrival=form.elements.arrival,departure=form.elements.departure;
 const bookingCTA=form.querySelector('.booking-action');
 const months=picker.querySelector('[data-calendar-months]');
 const small=matchMedia('(max-width:1000px)');
 const now=new Date();
 const today=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12);
 const monthFloor=new Date(today.getFullYear(),today.getMonth(),1,12);
 const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const parse=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return null;const [y,m,d]=s.split('-').map(Number);const date=new Date(y,m-1,d,12);return iso(date)===s?date:null;};
 const plusDays=(date,n)=>new Date(date.getFullYear(),date.getMonth(),date.getDate()+n,12);
 const plusMonths=(date,n)=>new Date(date.getFullYear(),date.getMonth()+n,1,12);
 const nights=(a,b)=>{const x=parse(a),y=parse(b);return Math.round((Date.UTC(y.getFullYear(),y.getMonth(),y.getDate())-Date.UTC(x.getFullYear(),x.getMonth(),x.getDate()))/86400000);};
 const valid=(a,b)=>!!parse(a)&&!!parse(b)&&a>=iso(today)&&b>a;
 const t=(en,nl)=>document.documentElement.lang==='nl'?nl:en;
 const locale=()=>document.documentElement.lang==='nl'?'nl-NL':'en-GB';
 const shortDate=s=>s?new Intl.DateTimeFormat(locale(),{day:'numeric',month:'short'}).format(parse(s)):t('Choose a date','Kies een datum');
 const fullDate=s=>new Intl.DateTimeFormat(locale(),{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(parse(s));
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let draftStart='',draftEnd='',editing='arrival',viewMonth=monthFloor,focusKey=iso(today),returnFocus,afterApply=false,oldOverflow=null,retired=false;
 const cursorHomes=new Map();
 function syncCursorLayer(){
  const modal=response.open?response:picker.open?picker:null;
  if(modal){
   const nodes=[...document.querySelectorAll('.veluwe-cursor,.veluwe-cursor-burst')];
   nodes.forEach(node=>{if(!cursorHomes.has(node))cursorHomes.set(node,{parent:node.parentNode,next:node.nextSibling});});
   nodes.forEach(node=>{if(node.parentNode!==modal)modal.append(node);});
  }else{
   cursorHomes.forEach((home,node)=>{
    const otherModal=node.closest('dialog[open]');
    if(otherModal&&otherModal!==picker&&otherModal!==response)return;
    const parent=home.parent?.isConnected?home.parent:document.body;
    parent.insertBefore(node,home.next?.parentNode===parent?home.next:null);
   });
   cursorHomes.clear();
  }
 }
 const stay=document.body.dataset.cabin||'boshuis';
 const nightWords={
  boshuis:[['night in the woods','nights in the woods'],['nacht in het bos','nachten in het bos']],
  heidehuis:[['night on the heath','nights on the heath'],['nacht op de heide','nachten op de heide']],
  waterhuis:[['night by the water','nights by the water'],['nacht aan het water','nachten aan het water']]
 };
 const nightSummary=n=>`${n} ${(nightWords[stay]||nightWords.boshuis)[document.documentElement.lang==='nl'?1:0][n===1?0:1]}`;
 window.addEventListener('veluwe:cursor-prepare',syncCursorLayer);
 function lock(){if(oldOverflow===null)oldOverflow=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';syncCursorLayer();}
 function unlock(){syncCursorLayer();if(picker.open||response.open)return;if(oldOverflow!==null)document.documentElement.style.overflow=oldOverflow;oldOverflow=null;}
 function openPicker(field='arrival',origin=bookingCTA,checkAfter=false){
  draftStart=arrival.value;draftEnd=departure.value;editing=field==='departure'&&draftStart?'departure':'arrival';
  const selected=parse(field==='departure'?(draftEnd||draftStart):draftStart)||today;
  viewMonth=new Date(selected.getFullYear(),selected.getMonth(),1,12);if(viewMonth<monthFloor)viewMonth=monthFloor;
  focusKey=iso(selected<today?today:selected);returnFocus=origin;afterApply=checkAfter;render();
  if(!picker.open)picker.showModal();lock();
  picker.querySelector('[data-close-dates]').focus({preventScroll:true});
 }
 function render(focus){
  if(retired)return;
  const count=small.matches?1:2;
  const visibleKeys=[];
  for(let i=0;i<count;i++){
   const m=plusMonths(viewMonth,i),days=new Date(m.getFullYear(),m.getMonth()+1,0).getDate();
   for(let d=1;d<=days;d++){const key=iso(new Date(m.getFullYear(),m.getMonth(),d,12));if(key>=iso(today))visibleKeys.push(key);}
  }
  if(!visibleKeys.includes(focusKey))focusKey=visibleKeys[0];
  let html='';
  for(let i=0;i<count;i++){
   const m=plusMonths(viewMonth,i),days=new Date(m.getFullYear(),m.getMonth()+1,0).getDate(),offset=(m.getDay()+6)%7;
   const monthLabel=new Intl.DateTimeFormat(locale(),{month:'long',year:'numeric'}).format(m);
   html+=`<table role="grid" aria-label="${escape(monthLabel)}"><caption>${escape(monthLabel)}</caption><thead><tr>`;
   for(let j=0;j<7;j++){
    const date=new Date(2024,0,1+j,12),long=new Intl.DateTimeFormat(locale(),{weekday:'long'}).format(date),short=new Intl.DateTimeFormat(locale(),{weekday:'short'}).format(date);
    html+=`<th scope="col"><abbr title="${escape(long)}">${escape(short.slice(0,2))}</abbr></th>`;
   }
   html+='</tr></thead><tbody>';
   for(let row=0;row<6;row++){
    html+='<tr>';
    for(let col=0;col<7;col++){
     const day=row*7+col-offset+1;
     if(day<1||day>days){html+='<td></td>';continue;}
     const date=new Date(m.getFullYear(),m.getMonth(),day,12),key=iso(date),disabled=date<today,start=key===draftStart,end=key===draftEnd,range=draftStart&&draftEnd&&key>draftStart&&key<draftEnd;
     const cellClass=[start?'is-start':'',end?'is-end':'',range?'is-range':''].filter(Boolean).join(' ');
     let label=fullDate(key);if(start)label+=t(', arrival',', aankomst');if(end)label+=t(', departure',', vertrek');
     html+=`<td class="${cellClass}" data-cell-date="${key}" aria-disabled="${disabled}" aria-selected="${!!(start||end||range)}"><button type="button" class="stay-calendar__day${key===iso(today)?' is-today':''}" data-day="${key}" tabindex="${key===focusKey?'0':'-1'}" aria-label="${escape(label)}"${disabled?' disabled':''}>${day}</button></td>`;
    }
    html+='</tr>';
   }
   html+='</tbody></table>';
  }
  months.innerHTML=html;
  picker.querySelector('[data-calendar-prev]').disabled=viewMonth<=monthFloor;
  picker.querySelector('[data-draft-arrival]').textContent=shortDate(draftStart);
  picker.querySelector('[data-draft-departure]').textContent=shortDate(draftEnd);
  const complete=valid(draftStart,draftEnd),n=complete?nights(draftStart,draftEnd):0;
  picker.querySelectorAll('[data-edit-date]').forEach(b=>b.dataset.editing=String(!complete&&b.dataset.editDate===editing));
  picker.querySelector('[data-calendar-instruction]').textContent=complete?t('Dates selected','Datums gekozen'):editing==='arrival'?t('Choose your arrival','Kies je aankomst'):t('Choose your departure','Kies je vertrek');
  picker.querySelector('[data-apply-dates]').disabled=!complete;
  picker.querySelector('[data-clear-dates]').disabled=!draftStart&&!draftEnd;
  picker.querySelector('[data-calendar-summary]').textContent=complete?nightSummary(n):t('A little time outside.','Even lekker buiten.');
  if(focus)months.querySelector(`[data-day="${focus}"]`)?.focus({preventScroll:true});
 }
 function choose(key){
  if(key<iso(today))return;
  if(editing==='arrival'||!draftStart||key<=draftStart){draftStart=key;draftEnd='';editing='departure';}
  else{draftEnd=key;editing='arrival';}
  focusKey=key;render(key);
 }
 function changeMonth(delta){const next=plusMonths(viewMonth,delta);if(next<monthFloor)return;viewMonth=next;render();}
 function showResponse(){
  if(!valid(arrival.value,departure.value)){openPicker('arrival',bookingCTA,true);return;}
  const format=new Intl.DateTimeFormat(locale(),{day:'numeric',month:'short',year:'numeric'});
  const n=nights(arrival.value,departure.value);
  document.getElementById('booking-selection').textContent=`${format.format(parse(arrival.value))} — ${format.format(parse(departure.value))} · ${n} ${n===1?t('night','nacht'):t('nights','nachten')}`;
  response.showModal();lock();response.querySelector('[data-close-response]').focus({preventScroll:true});
 }
 months.addEventListener('click',e=>{const button=e.target.closest('[data-day]');if(button&&!button.disabled)choose(button.dataset.day);});
 months.addEventListener('focusin',e=>{const button=e.target.closest('[data-day]');if(button){focusKey=button.dataset.day;months.querySelectorAll('[data-day]').forEach(b=>b.tabIndex=b===button?0:-1);}});
 months.addEventListener('keydown',e=>{
  const button=e.target.closest('[data-day]');if(!button)return;
  const date=parse(button.dataset.day);let next;
  if(e.key==='ArrowRight')next=plusDays(date,1);else if(e.key==='ArrowLeft')next=plusDays(date,-1);
  else if(e.key==='ArrowDown')next=plusDays(date,7);else if(e.key==='ArrowUp')next=plusDays(date,-7);
  else if(e.key==='Home')next=plusDays(date,-((date.getDay()+6)%7));else if(e.key==='End')next=plusDays(date,6-((date.getDay()+6)%7));
  else if(e.key==='PageDown'||e.key==='PageUp'){
   const delta=(e.key==='PageDown'?1:-1)*(e.shiftKey?12:1),month=plusMonths(date,delta);
   next=new Date(month.getFullYear(),month.getMonth(),Math.min(date.getDate(),new Date(month.getFullYear(),month.getMonth()+1,0).getDate()),12);
  }
  if(!next)return;e.preventDefault();if(next<today)next=today;focusKey=iso(next);
  const end=plusMonths(viewMonth,small.matches?1:2);
  if(next<viewMonth||next>=end)viewMonth=new Date(next.getFullYear(),next.getMonth(),1,12);
  render(focusKey);
 });
 months.addEventListener('pointerover',e=>{
  if(e.pointerType!=='mouse'||editing!=='departure'||!draftStart||draftEnd)return;
  const key=e.target.closest('[data-day]')?.dataset.day;if(!key)return;
  months.querySelectorAll('[data-cell-date]').forEach(cell=>cell.classList.toggle('is-preview',cell.dataset.cellDate>draftStart&&cell.dataset.cellDate<=key));
 });
 months.addEventListener('pointerleave',()=>months.querySelectorAll('.is-preview').forEach(cell=>cell.classList.remove('is-preview')));
 picker.querySelector('[data-calendar-prev]').addEventListener('click',()=>changeMonth(-1));
 picker.querySelector('[data-calendar-next]').addEventListener('click',()=>changeMonth(1));
 picker.querySelectorAll('[data-edit-date]').forEach(b=>b.addEventListener('click',()=>{editing=b.dataset.editDate==='departure'&&draftStart?'departure':'arrival';render();}));
 picker.querySelector('[data-clear-dates]').addEventListener('click',()=>{draftStart='';draftEnd='';editing='arrival';render();});
 picker.querySelector('[data-close-dates]').addEventListener('click',()=>picker.close());
 picker.querySelector('[data-apply-dates]').addEventListener('click',()=>{
  if(!valid(draftStart,draftEnd))return;
  arrival.value=draftStart;departure.value=draftEnd;
  arrival.dispatchEvent(new Event('change',{bubbles:true}));departure.dispatchEvent(new Event('change',{bubbles:true}));
  const check=afterApply;afterApply=false;picker.close();if(check)showResponse();
 });
 response.querySelectorAll('[data-close-response]').forEach(b=>b.addEventListener('click',()=>response.close()));
 response.querySelector('[data-change-dates]').addEventListener('click',()=>{response.close();openPicker('arrival',bookingCTA,true);});
 const startBooking=()=>openPicker('arrival',bookingCTA,true);
 bookingCTA.addEventListener('click',event=>{event.preventDefault();startBooking();});
 form.addEventListener('submit',event=>{event.preventDefault();startBooking();});
 picker.addEventListener('close',()=>{unlock();if(!response.open)returnFocus?.focus({preventScroll:true});});
 response.addEventListener('close',()=>{unlock();if(!picker.open)bookingCTA.focus({preventScroll:true});});
 for(const dialog of [picker,response])dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
 });
 const resize=()=>{if(picker.open)render();};small.addEventListener('change',resize);
 function translate(){if(picker.open)render();if(response.open){response.close();showResponse();}}
 document.addEventListener('veluwe:language-change',translate);
 addEventListener('veluwe:page-retired',()=>{retired=true;if(picker.open)picker.close();if(response.open)response.close();unlock();small.removeEventListener('change',resize);document.removeEventListener('veluwe:language-change',translate);window.removeEventListener('veluwe:cursor-prepare',syncCursorLayer);},{once:true});
 if(new URLSearchParams(location.search).get('booking')==='dates')openPicker('arrival',bookingCTA,true);
})();
