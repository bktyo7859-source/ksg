(() => {
  'use strict';
  const saved = window.veluweBerrySave?.read();
  const hasRun = saved?.mode === 'playing' || saved?.mode === 'complete' || saved?.rewardEarned === true;
  // A started game keeps its arcade access when the visitor returns.
  let state = {goldCoins: hasRun ? 1 : 0, coinClaimed: hasRun, arcadeUnlocked: hasRun};
  function grantArcadeCoin() {
    if (state.coinClaimed) return false;
    state = {goldCoins: 1, coinClaimed: true, arcadeUnlocked: true};
    document.dispatchEvent(new CustomEvent('veluwe:inventory-change', {detail: {...state}}));
    return true;
  }
  window.veluweShopInventory = {grantArcadeCoin, get state() {return {...state};}};
  if(window.veluweBerrySave?.sandbox)window.veluweShopInventory.dev=Object.freeze({
    setUnlocked(value){const unlocked=Boolean(value);state={goldCoins:unlocked?1:0,coinClaimed:unlocked,arcadeUnlocked:unlocked};document.dispatchEvent(new CustomEvent('veluwe:inventory-change',{detail:{...state}}));}
  });
})();
