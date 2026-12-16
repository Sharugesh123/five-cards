import { useState, useEffect, memo, createContext, useContext } from "react";
import { SFX } from "../audio/sfx";
import { T, BASE_CSS, LAYOUT_CSS } from "../theme";
import { SKINS, avatarOf } from "../catalog";

export const SkinCtx = createContext("skin-classic");


// ── Inject global CSS once ────────────────────────────────────────────────────
export function Styles(){
  useEffect(()=>{const s=document.createElement("style");s.textContent=BASE_CSS+LAYOUT_CSS;document.head.appendChild(s);return()=>document.head.removeChild(s);},[]);
  return null;
}


// ── Mute button ───────────────────────────────────────────────────────────────
export function MuteBtn(){
  const [muted,setMuted]=useState(false);
  return(
    <button className="btn" onClick={()=>{const m=!muted;setMuted(m);SFX.setMuted(m);if(!m)SFX.startMusic();}}
      aria-label={muted?"Unmute":"Mute"}
      style={{background:T.surface2,border:`1px solid ${T.border}`,borderRadius:10,
        width:34,height:34,cursor:"pointer",fontSize:15,display:"flex",alignItems:"center",justifyContent:"center",
        color:muted?T.red:T.ink,userSelect:"none"}}
      title={muted?"Unmute":"Mute"}
    >{muted?"🔇":"🔊"}</button>
  );
}


// ── Panel — dark glass with a gold hairline ───────────────────────────────────
export const Panel=memo(({children,style={}})=>(
  <div style={{
    background:`linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,0) 40%),${T.surface}`,
    backdropFilter:"blur(14px)",WebkitBackdropFilter:"blur(14px)",
    border:`1px solid ${T.border}`,borderRadius:18,
    boxShadow:`${T.shadow},inset 0 1px 0 rgba(255,255,255,.06)`,
    ...style}}>{children}</div>
));


// ── Button ────────────────────────────────────────────────────────────────────
export function Btn({children,onClick,variant="primary",disabled,small,style={}}){
  const base={border:"none",borderRadius:small?10:12,cursor:disabled?"not-allowed":"pointer",fontFamily:T.font,
    fontWeight:700,letterSpacing:.2,userSelect:"none",opacity:disabled?.4:1,...style};
  const sz=small?{fontSize:12,padding:"8px 14px"}:{fontSize:14,padding:"12px 22px"};
  const v={
    primary:{background:"linear-gradient(180deg,#F2CC72 0%,#D9A63C 100%)",color:T.accentInk,boxShadow:"0 4px 14px rgba(227,180,79,.35),inset 0 1px 0 rgba(255,255,255,.45)"},
    gold:{background:"linear-gradient(180deg,#F2CC72 0%,#D9A63C 100%)",color:T.accentInk,boxShadow:"0 4px 14px rgba(227,180,79,.35),inset 0 1px 0 rgba(255,255,255,.45)"},
    green:{background:"linear-gradient(180deg,#6BEBB0 0%,#2FBF7C 100%)",color:"#05241A",boxShadow:"0 4px 14px rgba(74,222,154,.3),inset 0 1px 0 rgba(255,255,255,.4)"},
    danger:{background:"linear-gradient(180deg,#F58A80 0%,#D9473B 100%)",color:"#fff",boxShadow:"0 4px 14px rgba(240,103,92,.32),inset 0 1px 0 rgba(255,255,255,.3)"},
    ghost:{background:T.surface2,color:T.ink,boxShadow:"inset 0 0 0 1px rgba(255,255,255,.08)"},
    outline:{background:"transparent",color:T.ink,boxShadow:`inset 0 0 0 1.5px ${T.border}`},
  };
  return <button className="btn" disabled={disabled} onClick={disabled?undefined:onClick} style={{...base,...sz,...v[variant]}}>{children}</button>;
}


// ── Score chip ────────────────────────────────────────────────────────────────
export const ScoreChip=memo(({name,score,limit,isActive,isElim,isYou})=>{
  const pct=Math.min(100,(score/limit)*100);
  const barColor=pct>80?`linear-gradient(90deg,#F0675C,#FF8F82)`:pct>55?`linear-gradient(90deg,#C9902A,#F2CC72)`:`linear-gradient(90deg,#2FBF7C,#6BEBB0)`;
  return(
    <div style={{
      background:isActive?"rgba(227,180,79,.14)":"rgba(255,255,255,.05)",
      border:`1px solid ${isActive?T.accent:"rgba(255,255,255,.08)"}`,
      animation:isActive?"turnGlow 2s ease-in-out infinite":"none",
      borderRadius:12,padding:"6px 10px",minWidth:72,flexShrink:0,opacity:isElim?.4:1,transition:"all .3s"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4,gap:6}}>
        <span style={{fontSize:10,fontWeight:700,color:isActive?T.accent:T.ink,maxWidth:54,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{isElim?"💀 ":isActive?"▶ ":""}{isYou?"You":name}</span>
        <span style={{fontSize:10,fontFamily:T.mono,fontWeight:700,color:pct>80?T.red:T.ink}}>{score}</span>
      </div>
      <div style={{height:3,background:"rgba(255,255,255,.1)",borderRadius:2,overflow:"hidden"}}>
        <div style={{height:"100%",width:`${pct}%`,background:barColor,borderRadius:2,transition:"width .6s cubic-bezier(.22,1,.36,1)"}}/>
      </div>
      <div style={{fontSize:8,color:T.muted,marginTop:2,textAlign:"right",fontFamily:T.mono}}>/{limit}</div>
    </div>
  );
});


// ── Turn timer ────────────────────────────────────────────────────────────────
export const TimerRing=memo(({timeLeft,total=20})=>{
  const r=18,circ=2*Math.PI*r,pct=Math.max(0,timeLeft/total);
  const color=timeLeft>15?T.green:timeLeft>7?T.gold:T.red;
  return(
    <svg width={44} height={44} viewBox="0 0 44 44" style={{transform:"rotate(-90deg)",flexShrink:0,filter:`drop-shadow(0 0 6px ${color}66)`,animation:timeLeft<=5?"softPulse .6s infinite":"none"}}>
      <circle cx={22} cy={22} r={r} fill="rgba(0,0,0,.25)" stroke="rgba(255,255,255,.12)" strokeWidth={3.5}/>
      <circle cx={22} cy={22} r={r} fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ*(1-pct)} style={{transition:"stroke-dashoffset 1s linear,stroke .5s"}}/>
      <text x={22} y={22} textAnchor="middle" dominantBaseline="central" style={{fill:T.ink,fontSize:12,fontWeight:700,fontFamily:T.mono,transform:"rotate(90deg)",transformOrigin:"22px 22px"}}>{timeLeft}</text>
    </svg>
  );
});


// ── Playing cards ─────────────────────────────────────────────────────────────
const PIPS={
  "2":[[.5,0],[.5,1]],
  "3":[[.5,0],[.5,.5],[.5,1]],
  "4":[[0,0],[1,0],[0,1],[1,1]],
  "5":[[0,0],[1,0],[.5,.5],[0,1],[1,1]],
  "6":[[0,0],[1,0],[0,.5],[1,.5],[0,1],[1,1]],
  "7":[[0,0],[1,0],[.5,.25],[0,.5],[1,.5],[0,1],[1,1]],
  "8":[[0,0],[1,0],[.5,.25],[0,.5],[1,.5],[.5,.75],[0,1],[1,1]],
  "9":[[0,0],[1,0],[0,.333],[1,.333],[.5,.5],[0,.667],[1,.667],[0,1],[1,1]],
  "10":[[0,0],[1,0],[.5,.167],[0,.333],[1,.333],[0,.667],[1,.667],[.5,.833],[0,1],[1,1]],
};
const FACE=new Set(["J","Q","K"]);

// Card back: crimson with a gold lattice and a "5" medallion
export const CardBack=memo(({w=64,h=92,style={},skin})=>{
  const ctxSkin=useContext(SkinCtx);
  const sk=SKINS[skin||ctxSkin]||SKINS["skin-classic"];
  const m=Math.round(w*.2);
  return(
    <div style={{width:w,height:h,borderRadius:Math.round(w*.15),position:"relative",overflow:"hidden",
      background:`repeating-linear-gradient(45deg,${sk.line} 0 1px,transparent 1px ${Math.max(4,Math.round(w*.1))}px),repeating-linear-gradient(-45deg,${sk.line} 0 1px,transparent 1px ${Math.max(4,Math.round(w*.1))}px),linear-gradient(150deg,${sk.back[0]} 0%,${sk.back[1]} 100%)`,
      border:"1px solid rgba(0,0,0,.5)",boxShadow:"inset 0 0 0 1px rgba(255,255,255,.08)",...style}}>
      <div style={{position:"absolute",inset:Math.max(3,Math.round(w*.07)),borderRadius:Math.round(w*.09),border:`1px solid ${sk.accent}bf`}}/>
      <div style={{position:"absolute",left:"50%",top:"50%",width:m+8,height:m+8,transform:"translate(-50%,-50%) rotate(45deg)",background:sk.back[1],border:`1px solid ${sk.accent}e6`,boxShadow:`0 0 0 2px ${sk.back[1]}e6`}}/>
      <div style={{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-50%)",fontFamily:T.display,fontWeight:800,fontSize:Math.round(w*.26),color:sk.accent,lineHeight:1,textShadow:"0 1px 0 rgba(0,0,0,.4)"}}>5</div>
    </div>
  );
});

export const Card=memo(({card,faceDown,selected,glowGreen,small,onClick,badge,i=0,delay,wild,noAnim})=>{
  if(!card)return null;
  const W=small?44:64,H=small?62:92;
  const lift=selected?-16:glowGreen?-8:0;
  const shadow=selected?T.glow_y:glowGreen?T.glow_g:"0 8px 16px rgba(0,0,0,.38),0 1px 3px rgba(0,0,0,.35)";
  const cls=`pcard${noAnim?"":" pcard-in"}${onClick?" clickable":""}`;
  const vars={"--lift":`${lift}px`,"--d":`${delay!=null?delay:Math.min(i,8)*0.07}s`,"--fx":"-60px","--fy":"-80px","--fr":"-14deg"};
  const wrap=(inner)=>(
    <div style={{position:"relative",display:"inline-block",flexShrink:0}}>
      {badge&&<div style={{position:"absolute",top:-22,left:"50%",transform:"translateX(-50%)",background:selected?"linear-gradient(180deg,#F2CC72,#D9A63C)":"linear-gradient(180deg,#6BEBB0,#2FBF7C)",color:selected?T.accentInk:"#05241A",fontSize:9,fontWeight:800,borderRadius:20,padding:"3px 9px",whiteSpace:"nowrap",zIndex:5,letterSpacing:.6,boxShadow:"0 3px 8px rgba(0,0,0,.35)",animation:"badgePop .3s both"}}>{badge}</div>}
      <div className={cls} onClick={onClick} style={{...vars,width:W,height:H,borderRadius:Math.round(W*.15),boxShadow:shadow,userSelect:"none"}}>{inner}</div>
    </div>
  );
  if(faceDown)return wrap(<CardBack w={W} h={H} style={{boxShadow:"none"}}/>);

  const isRed=card.suit==="♥"||card.suit==="♦";
  const sc=isRed?T.suit_r:T.suit_b;
  const rk=card.rank,rs=small?11:13,ss=small?9:10;
  const idx=(rot)=>(
    <div style={{position:"absolute",[rot?"right":"left"]:small?4:4,[rot?"bottom":"top"]:small?3:4,transform:rot?"rotate(180deg)":"none",textAlign:"center",lineHeight:1,color:sc,width:small?12:14}}>
      <div style={{fontFamily:T.display,fontWeight:800,fontSize:rk==="10"?rs-2:rs,letterSpacing:rk==="10"?-1:0}}>{rk}</div>
      <div style={{fontSize:ss,marginTop:1}}>{card.suit}</div>
    </div>
  );
  let center;
  if(small||rk==="A"){
    center=<div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:small?20:34,color:sc,paddingTop:small?4:0,lineHeight:1}}>{card.suit}</div>;
  }else if(FACE.has(rk)){
    center=(
      <div style={{position:"absolute",left:19,right:19,top:13,bottom:13,borderRadius:3,border:`1px solid ${sc}55`,background:`linear-gradient(135deg,${sc}14,transparent 55%,${sc}0d)`,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:1}}>
        <div style={{fontFamily:T.display,fontWeight:900,fontSize:25,color:sc,lineHeight:1}}>{rk}</div>
        <div style={{fontSize:14,color:sc,lineHeight:1}}>{card.suit}</div>
      </div>
    );
  }else{
    center=(
      <div style={{position:"absolute",left:22,right:22,top:13,bottom:13}}>
        {(PIPS[rk]||[]).map(([x,y],k)=>(
          <span key={k} style={{position:"absolute",left:`${x*100}%`,top:`${y*100}%`,transform:`translate(-50%,-50%)${y>.5?" rotate(180deg)":""}`,fontSize:12,lineHeight:1,color:sc}}>{card.suit}</span>
        ))}
      </div>
    );
  }
  return wrap(
    <div style={{width:"100%",height:"100%",borderRadius:Math.round(W*.15),position:"relative",overflow:"hidden",
      background:"linear-gradient(160deg,#FFFEFA 0%,#F7EFDB 100%)",border:"1px solid rgba(70,50,15,.28)",boxShadow:"inset 0 0 0 2px rgba(255,255,255,.55)"}}>
      {idx(false)}{center}{idx(true)}
      {wild&&!small&&<div title="Wild: worth 0" style={{position:"absolute",top:3,right:4,fontSize:10,color:"#C9902A",lineHeight:1,textShadow:"0 0 4px rgba(227,180,79,.8)"}}>★</div>}
      <div style={{position:"absolute",inset:0,background:"linear-gradient(125deg,rgba(255,255,255,.35) 0%,transparent 38%)",pointerEvents:"none"}}/>
    </div>
  );
});


// ── Opponent hand: fan of card backs ──────────────────────────────────────────
export const FanCards=memo(({count=5,skin})=>{
  const c=Math.max(1,count),W=40,H=58,step=16;
  const tw=W+(c-1)*step+8;
  const angles=Array.from({length:c},(_,i)=>c===1?0:-18+(36/(c-1))*i);
  return(
    <div style={{position:"relative",height:H+8,width:tw,margin:"0 auto"}}>
      {angles.map((angle,i)=>{
        const lift=Math.abs(angle)*0.35;
        return(
          <div key={i} style={{position:"absolute",left:4+i*step,bottom:lift,transform:`rotate(${angle}deg)`,transformOrigin:"50% 120%",zIndex:i,filter:"drop-shadow(0 4px 5px rgba(0,0,0,.45))"}}>
            <CardBack w={W} h={H} skin={skin}/>
          </div>
        );
      })}
    </div>
  );
});


export const Avatar=({id,size=36,ring})=>(
  <div aria-hidden style={{width:size,height:size,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:size*.55,background:"rgba(255,255,255,.08)",boxShadow:ring?`0 0 0 2px ${ring}`:`inset 0 0 0 1px ${T.border}`,flexShrink:0}}>{avatarOf(id)}</div>
);

export function Modal({title,onClose,children,width=520}){
  useEffect(()=>{const h=e=>{if(e.key==="Escape")onClose?.();};window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h);},[onClose]);
  return(
    <div role="dialog" aria-modal="true" aria-label={title} onClick={e=>{if(e.target===e.currentTarget)onClose?.();}}
      style={{position:"fixed",inset:0,background:"rgba(2,12,8,.66)",backdropFilter:"blur(6px)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:"calc(12px + var(--safe-t)) 12px 12px"}}>
      <Panel style={{maxWidth:width,width:"100%",maxHeight:"92dvh",display:"flex",flexDirection:"column",overflow:"hidden"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 18px 10px",borderBottom:`1px solid ${T.border}`}}>
          <h2 style={{fontFamily:T.display,fontWeight:800,fontSize:20,color:T.accent}}>{title}</h2>
          {onClose&&<Btn variant="ghost" small onClick={onClose}>✕</Btn>}
        </div>
        <div className="scroll" style={{padding:"14px 18px 18px"}}>{children}</div>
      </Panel>
    </div>
  );
}

export const inputStyle={width:"100%",padding:"12px 14px",borderRadius:10,border:`1px solid ${T.border}`,fontSize:15,fontWeight:500,color:T.ink,outline:"none",background:"rgba(0,0,0,.3)",fontFamily:T.font};

export function Field({label,children}){
  return <label style={{display:"block",marginBottom:12}}><span style={{display:"block",fontSize:11,fontWeight:700,letterSpacing:1.2,textTransform:"uppercase",color:T.muted,marginBottom:5}}>{label}</span>{children}</label>;
}

export function Toast({msg,kind="info",onDone}){
  useEffect(()=>{if(!msg)return;const t=setTimeout(()=>onDone?.(),3800);return()=>clearTimeout(t);},[msg,onDone]);
  if(!msg)return null;
  return <div role="status" aria-live="polite" style={{position:"fixed",left:"50%",bottom:"calc(18px + var(--safe-b))",transform:"translateX(-50%)",zIndex:500,maxWidth:"92vw",
    background:kind==="error"?"linear-gradient(180deg,#F58A80,#D9473B)":"linear-gradient(180deg,#F2CC72,#D9A63C)",color:kind==="error"?"#fff":T.accentInk,fontWeight:700,fontSize:13,padding:"10px 18px",borderRadius:12,boxShadow:T.shadow,animation:"riseIn .3s both"}}>{msg}</div>;
}
