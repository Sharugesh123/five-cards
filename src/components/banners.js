/* eslint-disable */
import { useState, useEffect } from "react";
import { SFX } from "../audio/sfx";
import { T } from "../theme";
import { Card } from "../components/ui";


export const LOSER_MSGS=[
  "Better luck next time! 😢",
  "You gave it your all! 💪",
  "The cards weren't with you 🃏",
  "Revenge is a dish best served cold 🥶",
  "Even legends fall sometimes 😤",
  "Get back up and fight! ⚡",
  "Score limit hit — you're out! 💀",
];

export const RAIN_DROPS=Array.from({length:20},(_,i)=>({
  left:`${(i*5.2+Math.random()*4).toFixed(1)}%`,
  delay:`${(Math.random()*1.5).toFixed(2)}s`,
  dur:`${(1.2+Math.random()*.8).toFixed(2)}s`,
  emoji:["💀","😭","💔","😢","☠️"][i%5],
}));


export function EliminatedBanner({name,onClose}){
  const [phase,setPhase]=useState(0);
  const msg=LOSER_MSGS[Math.floor(Math.random()*LOSER_MSGS.length)];
  useEffect(()=>{
    const t1=setTimeout(()=>setPhase(1),80);
    const t2=setTimeout(()=>setPhase(2),500);
    return()=>{clearTimeout(t1);clearTimeout(t2);};
  },[]);

  return(
    <div style={{
      position:"fixed",inset:0,zIndex:300,
      background:"linear-gradient(145deg,#1a0000 0%,#2d0a0a 50%,#0a0000 100%)",
      display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
      overflow:"hidden",fontFamily:T.font,
      animation:"loserBg .3s ease both",
    }}>
      {/* Falling emoji rain */}
      {RAIN_DROPS.map((d,i)=>(
        <div key={i} style={{
          position:"absolute",top:"-30px",left:d.left,
          fontSize:18,
          animation:`confettiFall ${d.dur} ${d.delay} ease-in infinite`,
          opacity:.4,pointerEvents:"none",zIndex:1,
        }}>{d.emoji}</div>
      ))}

      {/* Red glow rings */}
      <div style={{position:"absolute",width:380,height:380,borderRadius:"50%",
        border:"1px solid rgba(239,68,68,.2)",
        animation:"ringPulse 1.8s ease-in-out infinite",pointerEvents:"none"}}/>
      <div style={{position:"absolute",width:260,height:260,borderRadius:"50%",
        border:"1px solid rgba(239,68,68,.35)",
        animation:"ringPulse 1.8s .3s ease-in-out infinite",pointerEvents:"none"}}/>

      {/* Main card */}
      <div style={{
        position:"relative",zIndex:10,
        background:"rgba(0,0,0,.6)",
        backdropFilter:"blur(24px)",WebkitBackdropFilter:"blur(24px)",
        border:"1.5px solid rgba(239,68,68,.3)",
        borderRadius:28,padding:"32px 28px 26px",
        textAlign:"center",width:"88%",maxWidth:340,
        boxShadow:"0 32px 80px rgba(239,68,68,.3),0 0 0 1px rgba(239,68,68,.1)",
        animation:phase>=1?"loserCard .55s cubic-bezier(.22,1,.36,1) both":"none",
      }}>
        {/* Skull */}
        <div style={{
          fontSize:72,lineHeight:1,marginBottom:4,
          animation:phase>=1?"skullDrop .6s cubic-bezier(.22,1,.36,1) both":"none",
          filter:"drop-shadow(0 0 20px rgba(239,68,68,.6))",
        }}>💀</div>

        {/* Crying emoji floating */}
        {phase>=2&&(
          <div style={{
            fontSize:22,marginBottom:6,
            animation:"cryFloat 2s ease-in-out infinite",
          }}>😭</div>
        )}

        {/* ELIMINATED text with glitch */}
        {phase>=1&&(
          <div style={{position:"relative",marginBottom:4}}>
            <div style={{
              fontSize:13,fontWeight:900,letterSpacing:6,
              textTransform:"uppercase",color:"#EF4444",
              animation:"shakeX .6s .3s ease both",
              textShadow:"0 0 20px rgba(239,68,68,.7)",
            }}>Eliminated</div>
          </div>
        )}

        {/* Player name */}
        {phase>=2&&(
          <div style={{
            fontSize:28,fontWeight:900,letterSpacing:-1,
            color:"#fff",fontFamily:T.display,marginBottom:6,
            animation:"winnerNameSlide .4s cubic-bezier(.22,1,.36,1) both",
            textShadow:"0 2px 12px rgba(239,68,68,.4)",
          }}>{name}</div>
        )}

        {/* Loser message */}
        {phase>=2&&(
          <div style={{
            fontSize:12,color:"rgba(255,255,255,.5)",
            marginBottom:22,animation:"msgFadeIn .5s .1s ease both",
            lineHeight:1.5,padding:"0 8px",
          }}>{msg}</div>
        )}

        {/* Continue button */}
        {phase>=2&&(
          <button onClick={()=>{SFX.tap();onClose();}} style={{
            width:"100%",padding:"13px",borderRadius:14,border:"none",
            background:"linear-gradient(135deg,#EF4444,#DC2626)",
            color:"#fff",fontSize:14,fontWeight:900,cursor:"pointer",
            fontFamily:T.font,letterSpacing:.3,
            boxShadow:"0 6px 24px rgba(239,68,68,.5)",
            animation:"msgFadeIn .4s .2s ease both",
            transition:"transform .1s",
          }}
          onPointerDown={e=>e.currentTarget.style.transform="scale(.96)"}
          onPointerUp={e=>e.currentTarget.style.transform=""}
          >Continue →</button>
        )}
      </div>
    </div>
  );
}


// ── Confetti particle ────────────────────────────────────────────────────────
export const CONFETTI_COLORS=["#E3B44F","#FBE3A0","#4ADE9A","#F0675C","#F6EFDC","#C9902A","#8FD6B3","#E8A33C"];

export const CONFETTI=Array.from({length:60},(_,i)=>({
  id:i,
  color:CONFETTI_COLORS[i%CONFETTI_COLORS.length],
  left:`${Math.random()*100}%`,
  delay:`${(Math.random()*2).toFixed(2)}s`,
  dur:`${(2.5+Math.random()*2).toFixed(2)}s`,
  size:Math.random()>0.5?10:6,
  shape:Math.random()>0.5?"circle":"rect",
  rot:`${Math.floor(Math.random()*360)}deg`,
}));


export const WIN_MSGS=[
  "🔥 Absolute Legend!",
  "👑 Born to Win!",
  "💪 Unstoppable!",
  "🎯 Perfect Play!",
  "😎 Too Easy!",
  "🚀 Out of This World!",
  "⚡ Lightning Fast!",
  "🏅 Champion!",
  "🎪 Card Wizard!",
  "💎 Diamond Hands!",
];


export const STARS=Array.from({length:8},(_,i)=>({
  sx:`${Math.cos(i/8*Math.PI*2)*90}px`,
  sy:`${Math.sin(i/8*Math.PI*2)*90}px`,
  delay:`${i*0.08}s`,
  emoji:["⭐","✨","💫","🌟","⚡","🔥","💥","🎊"][i],
}));


export function GameOverBanner({winner,onPlayAgain,onQuit}){
  const [phase,setPhase]=useState(0);
  const [customMsg,setCustomMsg]=useState("");
  const [msgSent,setMsgSent]=useState(false);
  const [chosenMsg,setChosenMsg]=useState(WIN_MSGS[Math.floor(Math.random()*WIN_MSGS.length)]);
  const [showMsgBox,setShowMsgBox]=useState(false);

  useEffect(()=>{
    const t1=setTimeout(()=>setPhase(1),100);
    const t2=setTimeout(()=>setPhase(2),600);
    const t3=setTimeout(()=>setPhase(3),1100);
    return()=>{clearTimeout(t1);clearTimeout(t2);clearTimeout(t3);};
  },[]);

  function sendMsg(){
    if(!customMsg.trim())return;
    setChosenMsg(customMsg.trim());
    setMsgSent(true);
    setShowMsgBox(false);
    SFX.chat();
  }

  return(
    <div style={{
      position:"fixed",inset:0,zIndex:300,
      background:"linear-gradient(145deg,#031610 0%,#0b4531 50%,#052017 100%)",
      display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
      overflow:"hidden",fontFamily:T.font,
    }}>
      {/* Confetti rain */}
      {CONFETTI.map(c=>(
        <div key={c.id} style={{
          position:"absolute",
          left:c.left,top:"-20px",
          width:c.size,height:c.shape==="circle"?c.size:c.size*1.6,
          borderRadius:c.shape==="circle"?"50%":"2px",
          background:c.color,
          transform:`rotate(${c.rot})`,
          animation:`confettiFall ${c.dur} ${c.delay} ease-in infinite`,
          opacity:.9,
          zIndex:1,
          pointerEvents:"none",
        }}/>
      ))}

      {/* Background glow rings */}
      <div style={{position:"absolute",width:400,height:400,borderRadius:"50%",
        border:"1px solid rgba(227,180,79,.15)",
        animation:"ringPulse 2s ease-in-out infinite",pointerEvents:"none"}}/>
      <div style={{position:"absolute",width:280,height:280,borderRadius:"50%",
        border:"1px solid rgba(227,180,79,.25)",
        animation:"ringPulse 2s .4s ease-in-out infinite",pointerEvents:"none"}}/>

      {/* Main card */}
      <div style={{
        position:"relative",zIndex:10,
        background:"rgba(255,255,255,.06)",
        backdropFilter:"blur(24px)",WebkitBackdropFilter:"blur(24px)",
        border:"1.5px solid rgba(255,255,255,.15)",
        borderRadius:28,padding:"36px 32px 28px",
        textAlign:"center",width:"88%",maxWidth:360,
        boxShadow:"0 32px 80px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.08)",
      }}>

        {/* Star burst */}
        {phase>=2&&STARS.map((s,i)=>(
          <div key={i} style={{
            position:"absolute",top:"30%",left:"50%",fontSize:18,
            "--sx":s.sx,"--sy":s.sy,
            animation:`starBurst .8s ${s.delay} cubic-bezier(.22,1,.36,1) both`,
            pointerEvents:"none",zIndex:5,
          }}>{s.emoji}</div>
        ))}

        {/* Crown */}
        <div style={{
          fontSize:42,marginBottom:4,
          animation:phase>=1?"crownFloat 2.5s ease-in-out infinite":"none",
          opacity:phase>=1?1:0,
          transition:"opacity .3s",
        }}>👑</div>

        {/* Trophy */}
        <div style={{
          fontSize:80,lineHeight:1,marginBottom:8,
          animation:phase>=1?"trophyBounce .7s cubic-bezier(.22,1,.36,1) both":"none",
          filter:phase>=2?"drop-shadow(0 0 28px rgba(227,180,79,.8))":"none",
          transition:"filter .5s",
        }}>🏆</div>

        {/* WINNER label */}
        {phase>=1&&(
          <div style={{
            fontSize:12,fontWeight:800,letterSpacing:5,textTransform:"uppercase",
            color:"rgba(255,255,255,.5)",marginBottom:6,
            animation:"winnerNameSlide .5s cubic-bezier(.22,1,.36,1) both",
          }}>Winner</div>
        )}

        {/* Winner name — shimmer gradient */}
        {phase>=2&&(
          <div style={{
            fontSize:34,fontWeight:900,letterSpacing:-1,lineHeight:1,marginBottom:4,
            backgroundImage:"linear-gradient(90deg,#C9902A,#FBE3A0,#E3B44F,#F2CC72,#C9902A)",
            backgroundSize:"200% auto",
            WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",backgroundClip:"text",
            fontFamily:T.display,animation:"shimmerText 2s linear infinite, winnerNameSlide .5s .1s cubic-bezier(.22,1,.36,1) both",
          }}>{winner}</div>
        )}

        {/* Win message */}
        {phase>=3&&(
          <div style={{
            fontSize:14,fontWeight:700,color:"rgba(255,255,255,.75)",
            marginBottom:20,animation:"msgFadeIn .5s ease both",
            letterSpacing:.3,
          }}>{chosenMsg}</div>
        )}

        {/* Message box */}
        {showMsgBox&&(
          <div style={{marginBottom:16,animation:"msgFadeIn .25s ease both"}}>
            <div style={{
              display:"flex",gap:8,marginBottom:8,flexWrap:"wrap",justifyContent:"center",
            }}>
              {WIN_MSGS.slice(0,5).map(m=>(
                <button key={m} onClick={()=>{setChosenMsg(m);setShowMsgBox(false);SFX.chat();}}
                  style={{
                    fontSize:10,fontWeight:700,padding:"4px 10px",borderRadius:20,
                    border:"1px solid rgba(255,255,255,.2)",
                    background:"rgba(255,255,255,.08)",color:"rgba(255,255,255,.8)",
                    cursor:"pointer",fontFamily:T.font,whiteSpace:"nowrap",
                    transition:"background .12s",
                  }}
                  onPointerEnter={e=>e.currentTarget.style.background="rgba(227,180,79,.3)"}
                  onPointerLeave={e=>e.currentTarget.style.background="rgba(255,255,255,.08)"}
                >{m}</button>
              ))}
            </div>
            <div style={{display:"flex",gap:8}}>
              <input
                value={customMsg}
                onChange={e=>setCustomMsg(e.target.value)}
                onKeyDown={e=>e.key==="Enter"&&sendMsg()}
                placeholder="Type your message..."
                maxLength={40}
                style={{
                  flex:1,padding:"9px 12px",borderRadius:12,
                  border:"1.5px solid rgba(255,255,255,.2)",
                  background:"rgba(255,255,255,.08)",
                  color:"#fff",fontSize:12,fontFamily:T.font,outline:"none",
                }}
              />
              <button onClick={sendMsg} style={{
                padding:"9px 14px",borderRadius:12,border:"none",
                background:T.accent,color:"#2B1D04",fontWeight:700,fontSize:12,
                cursor:"pointer",fontFamily:T.font,
              }}>Send</button>
            </div>
          </div>
        )}

        {/* Action buttons */}
        {phase>=3&&(
          <div style={{display:"flex",flexDirection:"column",gap:10,animation:"msgFadeIn .5s .2s ease both"}}>
            <div style={{display:"flex",gap:10,justifyContent:"center"}}>
              <button onClick={()=>setShowMsgBox(p=>!p)} style={{
                flex:1,padding:"11px",borderRadius:14,border:"1.5px solid rgba(255,255,255,.2)",
                background:"rgba(255,255,255,.08)",color:"rgba(255,255,255,.85)",
                fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:T.font,
                transition:"background .15s",
              }}
              onPointerEnter={e=>e.currentTarget.style.background="rgba(255,255,255,.16)"}
              onPointerLeave={e=>e.currentTarget.style.background="rgba(255,255,255,.08)"}
              >💬 Message</button>
              <button onClick={onQuit} style={{
                flex:1,padding:"11px",borderRadius:14,border:"1.5px solid rgba(255,255,255,.2)",
                background:"rgba(255,255,255,.08)",color:"rgba(255,255,255,.85)",
                fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:T.font,
                transition:"background .15s",
              }}
              onPointerEnter={e=>e.currentTarget.style.background="rgba(255,255,255,.16)"}
              onPointerLeave={e=>e.currentTarget.style.background="rgba(255,255,255,.08)"}
              >🚪 Quit</button>
            </div>
            <button onClick={()=>{SFX.deal();onPlayAgain();}} style={{
              width:"100%",padding:"14px",borderRadius:14,border:"none",
              background:"linear-gradient(180deg,#F2CC72,#D9A63C)",
              color:"#2B1D04",fontSize:15,fontWeight:900,cursor:"pointer",
              fontFamily:T.font,letterSpacing:.3,
              boxShadow:"0 8px 28px rgba(227,180,79,.55)",
              animation:"btnPulse 2s ease-in-out infinite",
            }}>🎮 Play Again</button>
          </div>
        )}
      </div>

      {/* Tap anywhere note */}
      {phase>=3&&(
        <div style={{
          position:"absolute",bottom:24,fontSize:10,
          color:"rgba(255,255,255,.2)",letterSpacing:2,textTransform:"uppercase",
          animation:"msgFadeIn 1s .5s ease both",zIndex:10,
        }}>Tap Play Again to continue</div>
      )}
    </div>
  );
}
