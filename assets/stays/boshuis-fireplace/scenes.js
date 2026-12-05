/* Stove identity and source-image geometry; one saved fire per cabin. */
((root)=>{
 'use strict';
 const houses={
  boshuis:{assets:'/assets/stays/boshuis-fireplace/',storageKey:'veluwe-boshuis-hearth-v1',titleEN:'The Woodland Cabin',titleNL:'De woonkamer van het Boshuis',roomFocus:.48,hotspot:[848,400],zoom:[784,431],firebox:[543.4,343.5,384.56,301.12],logs:[555.1,348.17,354.46,289.83],closedHandle:[864.4,432.86,133.76,178.79],openHandle:[117.04,414.04,133.76,207.02]},
  heidehuis:{assets:'/assets/stays/fireplaces-v1/heidehuis/',storageKey:'veluwe-heidehuis-hearth-v1',titleEN:'The Heathland Cottage',titleNL:'De woonkamer van het Heidehuis',roomFocus:.25,hotspot:[500,539],zoom:[448,555],firebox:[540,420,205,182],logs:[548,430,189,165],closedHandle:[508,494,58,84],openHandle:[1020,475,85,85]},
  waterhuis:{assets:'/assets/stays/fireplaces-v1/waterhuis/',storageKey:'veluwe-waterhuis-hearth-v1',titleEN:'The Lakeside Cabin',titleNL:'De woonkamer van het Waterhuis',roomFocus:.96,hotspot:[1440,506],zoom:[1388,535],firebox:[722,287,185,251],logs:[740,298,160,233],closedHandle:[900,382,60,105],openHandle:[500,365,75,105]}
 };
 for(const house of Object.values(houses)){for(const value of Object.values(house))if(Array.isArray(value))Object.freeze(value);Object.freeze(house);}
 function project(rect,space){return {left:space.x+rect[0]*space.width/1672,top:space.y+rect[1]*space.height/941,width:rect[2]*space.width/1672,height:rect[3]*space.height/941};}
 const api=Object.freeze({houses:Object.freeze(houses),project});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.VeluweHearthScenes=api;
})(typeof window==='undefined'?globalThis:window);
