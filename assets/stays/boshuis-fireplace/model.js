/* Pure fireplace state: the image UI, pointer and keyboard paths share it. */
((root) => {
  'use strict';
  function clean(value) {
    const logs = [...new Set(Array.isArray(value?.logs) ? value.logs.filter(id => [0,1,2].includes(id)) : [])];
    const lit = value?.lit === true && logs.length === 3;
    return {version:1, logs, lit, door:lit ? 'closed' : value?.door === 'open' ? 'open' : 'closed'};
  }
  function step(value, action, id) {
    const state = clean(value);
    if (action === 'reset') return clean();
    if (state.lit) return state;
    if (action === 'door') state.door = state.door === 'open' ? 'closed' : 'open';
    if (action === 'log' && state.door === 'open' && [0,1,2].includes(id) && !state.logs.includes(id)) state.logs.push(id);
    if (action === 'light' && state.door === 'closed' && state.logs.length === 3) state.lit = true;
    return state;
  }
  const api = Object.freeze({clean, step});
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VeluweHearthModel = api;
})(typeof window === 'undefined' ? globalThis : window);
