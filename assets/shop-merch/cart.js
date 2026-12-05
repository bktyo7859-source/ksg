/* Integer-cent, one-of-each inventory shared by the shop and its checkout. */
((root) => {
  'use strict';
  const prices = Object.freeze({mug:1800,cap:2400,notebook:1200,print:2200});
  const ids = Object.keys(prices);
  const cleanIds = value => Array.isArray(value) ? [...new Set(value.filter(id => ids.includes(id)))] : [];
  function clean(value) {
    // Demo checkout restocks the shop. Ignore old sold-item flags as well.
    const bag = cleanIds(value?.bag);
    return {version:1,bag,purchased:[],couponUsed:value?.couponUsed === true};
  }
  function quote(value, reward) {
    const state = clean(value), subtotal = state.bag.reduce((sum,id) => sum + prices[id],0);
    const eligible = !!(reward?.rewardEarned && reward?.rewardClaimed && !state.couponUsed);
    const discount = eligible ? Math.round(subtotal / 10) : 0;
    return Object.freeze({ids:[...state.bag],subtotal,discount,total:subtotal-discount,eligible,
      key:state.bag.join(',') + ':' + String(eligible)});
  }
  function take(value,id) {
    const state = clean(value);
    if (ids.includes(id) && !state.bag.includes(id)) state.bag.push(id);
    return state;
  }
  function remove(value,id) {const state=clean(value);state.bag=state.bag.filter(item=>item!==id);return state;}
  function purchase(value,reward,expected) {
    const state=clean(value), bill=quote(state,reward);
    if (!bill.ids.length || (expected && expected !== bill.key)) return null;
    return {state:{...state,bag:[],purchased:[],couponUsed:state.couponUsed || bill.eligible},receipt:bill};
  }
  const api=Object.freeze({prices,ids,clean,quote,take,remove,purchase});
  if (typeof module === 'object' && module.exports) module.exports=api;
  else root.veluweMerchCart=api;
})(typeof window === 'undefined' ? globalThis : window);
