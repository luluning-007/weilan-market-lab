export function replayWindow(bars,count){return count==null?bars:bars.slice(0,Math.max(0,Math.min(bars.length,Math.floor(count))))}
export function validateDrawing(d){if(d?.type==='horizontal')return Number.isFinite(d.price)&&d.price>0;if(d?.type==='trend')return d.points?.length===2&&d.points.every(p=>Number.isFinite(p.time)&&Number.isFinite(p.value)&&p.value>0)&&d.points[1].time>d.points[0].time;return false}
export function savedWorkspace(key){try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return {}}}
