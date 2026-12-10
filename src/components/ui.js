/* eslint-disable */
import { useState, useEffect, memo } from "react";
import { SFX } from "../audio/sfx";
import { T, BASE_CSS } from "../theme";


// ── Inject global CSS once ────────────────────────────────────────────────────
export function Styles(){
  useEffect(()=>{const s=document.createElement("style");s.textContent=BASE_CSS;document.head.appendChild(s);return()=>document.head.removeChild(s);},[]);
  return null;
}


// ── Shared UI components ──────────────────────────────────────────────────────
// ── Mute Button ───────────────────────────────────────────────────────────────
export function MuteBtn(){
  const [muted,setMuted]=useState(SFX.isMuted());
  return(
    <button onClick={()=>{const m=!muted;setMuted(m);SFX.setMuted(m);if(!m)SFX.startMusic();}}
      style={{background:"rgba(0,0,0,.06)",border:"none",borderRadius:9,
        padding:"7px 10px",cursor:"pointer",fontSize:14,
        color:muted?"#EF4444":"#111218",fontFamily:"inherit",
        transition:"all .15s",userSelect:"none",
      }}
      title={muted?"Unmute":"Mute"}
    >{muted?"🔇":"🔊"}</button>
  );
}


export const Panel=memo(({children,style={}})=>(
  <div style={{background:T.surface,backdropFilter:"blur(16px)",WebkitBackdropFilter:"blur(16px)",border:`1.5px solid ${T.border}`,borderRadius:16,boxShadow:T.shadow,...style}}>{children}</div>
));


export function Btn({children,onClick,variant="primary",disabled,small,style={}}){
  const base={border:"none",borderRadius:9,cursor:disabled?"not-allowed":"pointer",fontFamily:T.font,fontWeight:700,transition:"all .15s",userSelect:"none",opacity:disabled?.45:1,...style};
  const sz=small?{fontSize:12,padding:"7px 14px"}:{fontSize:14,padding:"11px 22px"};
  const v={primary:{background:T.accent,color:"#fff",boxShadow:"0 2px 8px rgba(37,99,235,.3)"},danger:{background:T.red,color:"#fff",boxShadow:"0 2px 8px rgba(239,68,68,.3)"},ghost:{background:"rgba(0,0,0,.06)",color:T.ink,boxShadow:"none"},outline:{background:"transparent",color:T.ink,border:"1.5px solid rgba(0,0,0,.12)",boxShadow:"none"},green:{background:T.green,color:"#fff",boxShadow:"0 2px 8px rgba(16,185,129,.3)"},gold:{background:T.gold,color:"#fff",boxShadow:"0 2px 8px rgba(245,158,11,.3)"}};
  return <button disabled={disabled} onClick={disabled?undefined:onClick} style={{...base,...sz,...v[variant]}}>{children}</button>;
}


export const ScoreChip=memo(({name,score,limit,isActive,isElim,isYou})=>{
  const pct=Math.min(100,(score/limit)*100);
  const barColor=pct>80?T.red:pct>55?T.gold:T.green;
  return(
    <div style={{background:isActive?"rgba(37,99,235,.08)":isElim?"rgba(0,0,0,.03)":"rgba(255,255,255,.6)",border:isActive?`1.5px solid ${T.accent}`:"1.5px solid rgba(0,0,0,.06)",borderRadius:10,padding:"6px 10px",minWidth:68,flexShrink:0,opacity:isElim?.45:1,transition:"all .3s"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:3}}>
        <span style={{fontSize:10,fontWeight:700,color:isActive?T.accent:T.ink,maxWidth:52,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{isElim?"💀 ":isActive?"▶ ":""}{isYou?"You":name}</span>
        <span style={{fontSize:10,fontFamily:T.mono,fontWeight:500,color:pct>80?T.red:T.muted,marginLeft:3}}>{score}</span>
      </div>
      <div style={{height:3,background:"rgba(0,0,0,.06)",borderRadius:2,overflow:"hidden"}}>
        <div style={{height:"100%",width:`${pct}%`,background:barColor,borderRadius:2,transition:"width .5s"}}/>
      </div>
      <div style={{fontSize:8,color:T.muted,marginTop:1,textAlign:"right"}}>/{limit}</div>
    </div>
  );
});


export const TimerRing=memo(({timeLeft,total=20})=>{
  const r=20,circ=2*Math.PI*r,pct=Math.max(0,timeLeft/total);
  const color=timeLeft>15?T.green:timeLeft>7?T.gold:T.red;
  return(
    <svg width={48} height={48} style={{transform:"rotate(-90deg)",flexShrink:0}}>
      <circle cx={24} cy={24} r={r} fill="none" stroke="rgba(0,0,0,.07)" strokeWidth={4}/>
      <circle cx={24} cy={24} r={r} fill="none" stroke={color} strokeWidth={4} strokeDasharray={circ} strokeDashoffset={circ*(1-pct)} style={{transition:"stroke-dashoffset 1s linear,stroke .5s"}}/>
      <text x={24} y={24} textAnchor="middle" dominantBaseline="central" style={{fill:color,fontSize:11,fontWeight:700,fontFamily:T.mono,transform:"rotate(90deg)",transformOrigin:"24px 24px"}}>{timeLeft}</text>
    </svg>
  );
});


export const Card=memo(({card,faceDown,selected,glowGreen,small,onClick,badge})=>{
  if(!card)return null;
  const W=small?44:64,H=small?62:92;
  const isRed=card.suit==="♥"||card.suit==="♦";
  const sc=isRed?T.suit_r:T.suit_b;
  const shadow=selected?T.glow_y:glowGreen?T.glow_g:T.shadow;
  const ty=selected?-14:glowGreen?-6:0;
  const bg=faceDown?"linear-gradient(145deg,#1E3A8A 0%,#111827 100%)":"rgba(255,255,255,.82)";
  const bd=faceDown?"1.5px solid rgba(255,255,255,.12)":"1.5px solid rgba(255,255,255,.95)";
  const bf=faceDown?"none":"blur(12px)";
  return(
    <div className="card-shell" style={{position:"relative",display:"inline-block",flexShrink:0}}>
      {badge&&<div style={{position:"absolute",top:-18,left:"50%",transform:"translateX(-50%)",background:selected?T.gold:T.green,color:"#fff",fontSize:8,fontWeight:700,borderRadius:4,padding:"2px 7px",whiteSpace:"nowrap",zIndex:5,letterSpacing:.5}}>{badge}</div>}
      <div className={"classic-card "+(faceDown?"card-back":"card-front")} role={onClick?"button":undefined} tabIndex={onClick?0:undefined} aria-label={faceDown?"Face down card":`${card.rank} ${card.suit}`} aria-pressed={onClick?!!(selected||glowGreen):undefined} onKeyDown={e=>{if(onClick&&(e.key==="Enter"||e.key===" ")){e.preventDefault();onClick();}}} onClick={onClick} style={{width:W,height:H,borderRadius:10,background:bg,backdropFilter:bf,WebkitBackdropFilter:bf,border:bd,boxShadow:shadow,transform:`translateY(${ty}px)`,transition:"transform .18s cubic-bezier(.22,1,.36,1),box-shadow .18s",cursor:onClick?"pointer":"default",userSelect:"none",display:"flex",flexDirection:"column",justifyContent:"space-between",padding:small?"3px 4px":"5px 6px",overflow:"hidden",position:"relative"}}>
        {faceDown?(
          <div style={{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center"}}>
            <div style={{opacity:.25,display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:2}}>
              {["♠","♥","♦","♣","♣","♦","♥","♠"].map((s,i)=><div key={i} style={{fontSize:8,color:i%2?"#fff":"rgba(255,255,255,.5)",textAlign:"center"}}>{s}</div>)}
            </div>
          </div>
        ):(
          <>
            <div style={{fontSize:small?10:13,fontWeight:700,color:sc,lineHeight:1.1,fontFamily:T.mono}}>{card.rank}<br/><span style={{fontSize:small?9:10}}>{card.suit}</span></div>
            <div style={{fontSize:small?18:28,textAlign:"center",color:sc,lineHeight:1,opacity:.9}}>{card.suit}</div>
            <div style={{fontSize:small?10:13,fontWeight:700,color:sc,lineHeight:1.1,textAlign:"right",transform:"rotate(180deg)",fontFamily:T.mono}}>{card.rank}<br/><span style={{fontSize:small?9:10}}>{card.suit}</span></div>
          </>
        )}
      </div>
    </div>
  );
});


// ── Wild Card Peek — horizontal, 30% visible peeking from bottom ──────────────
// Card is 64×92px. Rotated 90deg → appears 92px wide, 64px tall.
// translateY(+45px) pushes it down so only ~30% (≈27px) is visible above the bottom edge.
export const WildCardPeek=memo(({card})=>{
  if(!card)return null;
  const isRed=card.suit==="♥"||card.suit==="♦";
  const sc=isRed?T.suit_r:T.suit_b;
  return(
    <div style={{position:"absolute",bottom:0,left:"50%",width:64,height:92,
      transform:"translateX(-50%) translateY(45px) rotate(90deg)",
      transformOrigin:"center center",
      borderRadius:10,background:"rgba(255,255,255,.9)",
      backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)",
      border:"1.5px solid rgba(255,255,255,.95)",
      boxShadow:`0 0 0 2.5px ${T.gold},0 8px 28px rgba(245,158,11,.35)`,
      display:"flex",flexDirection:"column",justifyContent:"space-between",
      padding:"5px 6px",overflow:"hidden",pointerEvents:"none",zIndex:4}}>
      <div style={{fontSize:13,fontWeight:700,color:sc,lineHeight:1.1,fontFamily:T.mono}}>{card.rank}<br/><span style={{fontSize:10}}>{card.suit}</span></div>
      <div style={{fontSize:28,textAlign:"center",color:sc,lineHeight:1,opacity:.9}}>{card.suit}</div>
      <div style={{fontSize:13,fontWeight:700,color:sc,lineHeight:1.1,textAlign:"right",transform:"rotate(180deg)",fontFamily:T.mono}}>{card.rank}<br/><span style={{fontSize:10}}>{card.suit}</span></div>
    </div>
  );
});


export const FanCards=memo(({count=5})=>{
  const c=Math.max(1,count),W=42,H=60;
  const tw=W+(c-1)*18+20;
  const angles=Array.from({length:c},(_,i)=>c===1?0:-20+(40/(c-1))*i);
  return(
    <div style={{position:"relative",height:H+28,width:tw,margin:"0 auto"}}>
      {angles.map((angle,i)=>(
        <div key={i} style={{position:"absolute",left:i*18,bottom:0,width:W,height:H,borderRadius:7,background:"#fff",border:"1.5px solid rgba(255,255,255,.15)",boxShadow:"0 4px 12px rgba(0,0,0,.25)",transform:`rotate(${angle}deg)`,transformOrigin:"50% 100%",overflow:"hidden",zIndex:i}}>
          <div style={{position:"absolute",inset:0,background:"#fff"}}/>
          <div style={{position:"absolute",inset:2,display:"grid",gridTemplateColumns:"repeat(4,1fr)",gridTemplateRows:"repeat(5,1fr)",gap:1,overflow:"hidden",borderRadius:5}}>
            {["♠","♥","♦","♣","♣","♦","♥","♠","♠","♥","♦","♣","♣","♦","♥","♠","♠","♥","♦","♣"].map((s,idx)=>(
              <div key={idx} style={{display:"flex",alignItems:"center",justifyContent:"center",fontSize:8,color:s==="♥"||s==="♦"?"#E11D48":"#111827",opacity:.85}}>{s}</div>
            ))}
          </div>
          <div style={{position:"absolute",inset:0,background:"linear-gradient(135deg,rgba(255,255,255,.18) 0%,transparent 60%)",borderRadius:7,pointerEvents:"none"}}/>
        </div>
      ))}
    </div>
  );
});
