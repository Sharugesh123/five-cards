/* eslint-disable */

// ── Firebase REST helpers ──────────────────────────────────────────────────────
export const FB = (process.env.REACT_APP_FIREBASE_URL || "https://five-cards-f8dcc-default-rtdb.firebaseio.com").replace(/\/$/, "");

export const AUTH = "?auth=";// no auth needed for public rules


// Adaptive poll: starts at 400ms, backs off to 1200ms when idle, snaps back on change
export function dbListen(key,cb){
  let stopped=false,lastJson=null,interval=400,idleCount=0,timer=null;
  async function poll(){
    if(stopped)return;
    try{
      const r=await fetch(`${FB}/${key}.json`);
      if(stopped)return;
      if(r.ok){
        const t=await r.text();
        if(t!==lastJson){
          lastJson=t;idleCount=0;interval=400;// snap fast on change
          try{cb(JSON.parse(t));}catch(_){}
        }else{
          idleCount++;
          // Back off gradually: 400→600→800→1000→1200 max
          if(idleCount>3)interval=Math.min(1200,interval+200);
        }
      }
    }catch(_){interval=Math.min(5000,interval*2);}// slow down on error
    if(!stopped)timer=setTimeout(poll,interval);
  }
  poll();
  return()=>{stopped=true;clearTimeout(timer);};
}


// Write helpers — fire-and-forget with optimistic local echo
export async function dbSet(key,data){
  const r=await fetch(`${FB}/${key}.json`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
  if(!r.ok)throw new Error(`Write ${r.status}`);
  return r.json();
}

export async function dbGet(key){
  const r=await fetch(`${FB}/${key}.json`);
  if(!r.ok)throw new Error(`Read ${r.status}`);
  return r.json();
}

// dbPush: PUT instead of PATCH for full game state (avoids Firebase merge overhead)
export async function dbMerge(key,u){
  const r=await fetch(`${FB}/${key}.json`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(u)});
  if(!r.ok)throw new Error(`Merge ${r.status}`);
  return r.json();
}
