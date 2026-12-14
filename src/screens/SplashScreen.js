/* eslint-disable */
import { useState, useEffect } from "react";
import { SFX } from "../audio/sfx";
import { T, BASE_CSS } from "../theme";
import { Card } from "../components/ui";


// ── Splash Screen ─────────────────────────────────────────────────────────────
export const SPLASH_CARDS=[
  {suit:"♠",rank:"5",rot:-18,from:"translate(-160px,-80px) rotate(-40deg) scale(.3)"},
  {suit:"♥",rank:"K",rot:8,from:"translate(160px,-80px) rotate(40deg) scale(.3)"},
  {suit:"♦",rank:"A",rot:-6,from:"translate(-180px,60px) rotate(-30deg) scale(.3)"},
  {suit:"♣",rank:"J",rot:14,from:"translate(180px,60px) rotate(35deg) scale(.3)"},
  {suit:"♥",rank:"7",rot:-22,from:"translate(0px,-180px) rotate(20deg) scale(.3)"},
];

export const PARTICLES=Array.from({length:16},(_,i)=>({
  dx:`${Math.cos(i/16*Math.PI*2)*80}px`,
  dy:`${Math.sin(i/16*Math.PI*2)*80}px`,
  color:i%4===0?"#E3B44F":i%4===1?"#FBE3A0":i%4===2?"#4ADE9A":"#F6EFDC",
  delay:`${(i*0.04).toFixed(2)}s`,
}));


export function SplashScreen({onDone}){
  const [phase,setPhase]=useState(0);
  // phase 0=shuffle, 1=cards fly in, 2=logo + title, 3=fading out
  useEffect(()=>{
    SFX.shuffle();
    const t1=setTimeout(()=>{setPhase(1);SFX.deal();},850);
    const t2=setTimeout(()=>setPhase(2),1500);
    const t3=setTimeout(()=>setPhase(3),2700);
    const t4=setTimeout(()=>onDone(),3150);
    return()=>{clearTimeout(t1);clearTimeout(t2);clearTimeout(t3);clearTimeout(t4);};
  },[onDone]);

  return(
    <div style={{
      position:"fixed",inset:0,zIndex:999,
      background:"radial-gradient(ellipse 130% 90% at 50% 30%,#157352 0%,#0b4531 40%,#052017 80%,#031610 100%)",
      display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
      animation:phase===3?"splashFadeOut .45s cubic-bezier(.22,1,.36,1) forwards":"splashBg .3s ease both",
      overflow:"hidden",fontFamily:T.font,
    }}>
      <style>{BASE_CSS}</style>
      {/* vignette */}
      <div style={{position:"absolute",inset:0,background:"radial-gradient(ellipse 85% 75% at 50% 45%,transparent 50%,rgba(0,0,0,.55) 100%)",pointerEvents:"none"}}/>

      {/* Faint suit symbols behind */}
      {["♠","♥","♦","♣"].map((s,i)=>(
        <div key={s} style={{
          position:"absolute",
          fontSize:phase>=1?84:0,
          color:"rgba(227,180,79,.10)",
          top:["8%","72%","18%","62%"][i],
          left:["6%","75%","78%","4%"][i],
          animation:phase>=1?`suitSpin ${1+i*.15}s cubic-bezier(.22,1,.36,1) ${i*.08}s both`:"none",
          userSelect:"none",pointerEvents:"none",
        }}>{s}</div>
      ))}

      {/* Flying cards arc */}
      <div style={{position:"relative",width:320,height:200,marginBottom:14}}>
        {SPLASH_CARDS.map((c,i)=>(
          <div key={i} style={{
            position:"absolute",
            left:`${40+i*52}px`,top:`${i%2===0?24:50}px`,
            "--from":c.from,"--rot":`${c.rot}deg`,
            animation:phase>=1?`cardFlyIn .6s cubic-bezier(.22,1,.36,1) ${i*.07}s both`:"none",
            transform:phase<1?c.from:`translateY(${i%2===0?0:10}px) rotate(${c.rot}deg)`,
            opacity:phase>=1?1:0,
            zIndex:i,
            filter:"drop-shadow(0 12px 16px rgba(0,0,0,.45))",
          }}>
            <Card card={{id:`s${i}`,rank:c.rank,suit:c.suit}} noAnim/>
          </div>
        ))}
      </div>

      {/* Big "5" */}
      <div style={{position:"relative",marginBottom:2}}>
        {phase>=2&&PARTICLES.map((p,i)=>(
          <div key={i} style={{
            position:"absolute",top:"50%",left:"50%",
            width:6,height:6,borderRadius:"50%",
            background:p.color,
            "--dx":p.dx,"--dy":p.dy,
            animation:`particlePop .7s ease-out ${p.delay} both`,
            pointerEvents:"none",
          }}/>
        ))}
        <div style={{
          fontSize:116,fontWeight:900,lineHeight:1,
          fontFamily:T.display,
          backgroundImage:"linear-gradient(100deg,#B8861F 0%,#FBE3A0 30%,#E3B44F 50%,#FBE3A0 70%,#B8861F 100%)",
          backgroundSize:"200% auto",
          WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",
          backgroundClip:"text",
          animation:phase>=2
            ?"shimmer 2.4s linear infinite, logoFloat 3s ease-in-out .5s infinite"
            :phase>=1?"pop .5s cubic-bezier(.22,1,.36,1) both":"none",
          filter:phase>=2?"drop-shadow(0 0 22px rgba(227,180,79,.45))":"drop-shadow(0 4px 10px rgba(0,0,0,.4))",
          opacity:phase>=1?1:0,
        }}>5</div>
      </div>

      {phase>=2&&(
        <div style={{
          fontFamily:T.display,fontSize:34,fontWeight:900,color:T.ink,
          letterSpacing:.5,lineHeight:1,
          animation:"titleReveal .5s cubic-bezier(.22,1,.36,1) both",
          textShadow:"0 2px 20px rgba(227,180,79,.4)",
        }}>Cards</div>
      )}
      {phase>=2&&(
        <div style={{
          fontSize:11,color:T.muted,
          letterSpacing:4,textTransform:"uppercase",marginTop:10,
          animation:"subtitleFade .5s .2s ease both",
        }}>Swap · Claim · Survive</div>
      )}

      <div onClick={()=>onDone()} style={{
        position:"absolute",bottom:32,
        fontSize:11,color:"rgba(246,239,220,.35)",
        letterSpacing:2,textTransform:"uppercase",cursor:"pointer",
        animation:"subtitleFade 1s 1s ease both",
      }}>Tap to skip</div>
    </div>
  );
}
