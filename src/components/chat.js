/* eslint-disable */
import { useState, useEffect, useRef, memo } from "react";
import { SFX } from "../audio/sfx";
import { T } from "../theme";
import { Panel } from "../components/ui";


// ── Chat system ───────────────────────────────────────────────────────────────
// ── Carrom Pool-style Chat ────────────────────────────────────────────────────
// Two rows: top = emojis (instant tap), bottom = phrases (scroll)
// ── Chat Data ─────────────────────────────────────────────────────────────────
export const CHAT_EMOJIS=[
  ["👋","😂","🔥","😱","😤","🙏"],
  ["👏","😎","🤣","💪","😬","🏆"],
  ["❤️","💀","🎯","⚡","🎉","😅"],
];

export const CHAT_PHRASES=[
  {s:"GG! 🏆",   l:"GG! Well played 🏆"},
  {s:"Nice 👌",  l:"Nice one! 👌"},
  {s:"Lucky 😏", l:"Lucky! 😏"},
  {s:"Ez 😎",    l:"Too easy 😎"},
  {s:"Oops 😅",  l:"Oops! 😅"},
  {s:"Hurry ⏰", l:"Hurry up! ⏰"},
  {s:"Noice 🎉", l:"Noice! 🎉"},
  {s:"Rekt 💀",  l:"Get rekt 💀"},
  {s:"Pog 🔥",   l:"That was POG 🔥"},
  {s:"Help 😭",  l:"Someone help me 😭"},
];


// ── Styled Chat Bubble ────────────────────────────────────────────────────────
export const ChatBubble=memo(({msg,isMe,dying,name})=>{
  if(!msg)return null;
  const isEmoji=/^\p{Emoji}+$/u.test(msg.trim())&&msg.trim().length<=4;
  return(
    <div style={{
      position:"absolute",
      bottom:"calc(100% + 8px)",
      ...(isMe?{right:0}:{left:0}),
      zIndex:30,pointerEvents:"none",
      animation:dying?"bubbleFade .25s ease-in both":"bubbleBounce .35s cubic-bezier(.22,1,.36,1) both",
    }}>
      {/* Name tag above bubble */}
      {!isMe&&name&&(
        <div style={{
          fontSize:9,fontWeight:800,color:"rgba(255,255,255,.6)",
          marginBottom:3,paddingLeft:4,letterSpacing:.5,
          textShadow:"0 1px 4px rgba(0,0,0,.5)",
        }}>{name}</div>
      )}
      <div style={{
        background:isMe
          ?"linear-gradient(135deg,#E3B44F 0%,#B8861F 100%)"
          :"rgba(255,255,255,.96)",
        color:isMe?"#2B1D04":"#111218",
        borderRadius:isMe?"18px 18px 4px 18px":"18px 18px 18px 4px",
        padding:isEmoji?"6px 10px":"8px 13px",
        fontSize:isEmoji?30:12,
        fontWeight:isEmoji?400:700,
        maxWidth:170,
        lineHeight:isEmoji?1:1.4,
        whiteSpace:isEmoji?"nowrap":"pre-wrap",
        wordBreak:"break-word",
        boxShadow:isMe
          ?"0 6px 24px rgba(227,180,79,.5),0 2px 6px rgba(0,0,0,.25),inset 0 1px 0 rgba(255,255,255,.2)"
          :"0 4px 16px rgba(0,0,0,.2),0 1px 4px rgba(0,0,0,.1),inset 0 1px 0 rgba(255,255,255,.9)",
        border:isMe?"none":"1.5px solid rgba(255,255,255,.9)",
        backdropFilter:isMe?"none":"blur(8px)",
        letterSpacing:isMe&&!isEmoji?".2px":0,
        position:"relative",
        overflow:"hidden",
      }}>
        {/* Shimmer overlay for my messages */}
        {isMe&&(
          <div style={{
            position:"absolute",inset:0,
            background:"linear-gradient(90deg,transparent,rgba(255,255,255,.08),transparent)",
            backgroundSize:"200% 100%",
            animation:"shimmerText 2s linear infinite",
            pointerEvents:"none",
          }}/>
        )}
        {msg}
      </div>
    </div>
  );
});


// ── Chat FAB ──────────────────────────────────────────────────────────────────
// ── Carrom Pool Left Slide Chat Panel ────────────────────────────────────────
export function ChatSidePanel({onSend,chatLog,myName,open,onToggle}){
  const [tab,setTab]=useState("emoji");
  const [customText,setCustomText]=useState("");
  const inputRef=useRef(null);
  const logRef=useRef(null);

  useEffect(()=>{
    if(tab==="custom"&&open&&inputRef.current)
      setTimeout(()=>inputRef.current?.focus(),100);
  },[tab,open]);

  // Auto-scroll message log to bottom
  useEffect(()=>{
    if(logRef.current)logRef.current.scrollTop=logRef.current.scrollHeight;
  },[chatLog,open]);

  function send(text){
    if(!text.trim())return;
    onSend(text);
    SFX.chat();
    setCustomText("");
  }

  const TABS=[
    {id:"emoji",icon:"😊"},
    {id:"phrase",icon:"💬"},
    {id:"custom",icon:"✏️"},
  ];

  return(
    <>
      {/* Dim backdrop — only when open, tap to close */}
      {open&&(
        <div onClick={onToggle} style={{
          position:"fixed",inset:0,zIndex:138,
          background:"rgba(0,0,0,.35)",
          backdropFilter:"blur(2px)",
        }}/>
      )}

      {/* Left slide panel */}
      <div style={{
        position:"fixed",top:0,left:0,bottom:0,
        width:240,zIndex:139,
        background:"linear-gradient(180deg,rgba(4,26,19,.97),rgba(2,15,11,.99))",
        backdropFilter:"blur(28px)",WebkitBackdropFilter:"blur(28px)",
        borderRight:"1.5px solid rgba(255,255,255,.08)",
        boxShadow:"8px 0 40px rgba(0,0,0,.7)",
        display:"flex",flexDirection:"column",
        transform:open?"translateX(0)":"translateX(-100%)",
        transition:"transform .22s cubic-bezier(.22,1,.36,1)",
        overflow:"hidden",
      }}>

        {/* Panel header */}
        <div style={{
          padding:"52px 14px 10px",
          borderBottom:"1px solid rgba(255,255,255,.07)",
          background:"linear-gradient(180deg,rgba(227,180,79,.18),transparent)",
        }}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <div style={{
                width:8,height:8,borderRadius:"50%",flexShrink:0,
                background:"#10B981",
                boxShadow:"0 0 8px rgba(16,185,129,.8)",
                animation:"ringPulse 1.5s infinite",
              }}/>
              <span style={{fontSize:13,fontWeight:900,color:"#fff",letterSpacing:.3}}>Chat</span>
            </div>
            <button onClick={onToggle} style={{
              background:"rgba(255,255,255,.08)",border:"none",borderRadius:"50%",
              width:26,height:26,cursor:"pointer",color:"rgba(255,255,255,.6)",
              fontSize:13,display:"flex",alignItems:"center",justifyContent:"center",
            }}>✕</button>
          </div>
        </div>

        {/* Live message log */}
        <div ref={logRef} style={{
          flex:1,overflowY:"auto",padding:"10px 10px 6px",
          display:"flex",flexDirection:"column",gap:7,
          scrollbarWidth:"thin",scrollbarColor:"rgba(255,255,255,.1) transparent",
        }}>
          {(!chatLog||chatLog.length===0)&&(
            <div style={{
              textAlign:"center",marginTop:20,
              fontSize:11,color:"rgba(255,255,255,.2)",lineHeight:1.7,
            }}>
              <div style={{fontSize:28,marginBottom:6}}>💬</div>
              No messages yet<br/>Say something!
            </div>
          )}
          {(chatLog||[]).map((m,i)=>{
            const isMe=m.name===myName;
            const isEmoji=/^\p{Emoji}+$/u.test((m.text||"").trim())&&m.text.trim().length<=4;
            return(
              <div key={i} style={{
                display:"flex",
                flexDirection:isMe?"row-reverse":"row",
                alignItems:"flex-end",gap:6,
                animation:`msgAppear .25s ${Math.min(i*0.05,.3)}s ease both`,
              }}>
                {/* Avatar dot */}
                <div style={{
                  width:22,height:22,borderRadius:"50%",flexShrink:0,
                  background:isMe
                    ?"linear-gradient(135deg,#E3B44F,#B8861F)"
                    :"linear-gradient(135deg,#374151,#1f2937)",
                  display:"flex",alignItems:"center",justifyContent:"center",
                  fontSize:10,fontWeight:800,color:"#2B1D04",
                  boxShadow:isMe?"0 2px 8px rgba(227,180,79,.4)":"none",
                }}>{(m.name||"?")[0].toUpperCase()}</div>
                <div style={{maxWidth:148}}>
                  {!isMe&&(
                    <div style={{
                      fontSize:9,fontWeight:700,
                      color:"rgba(255,255,255,.35)",
                      marginBottom:2,paddingLeft:4,letterSpacing:.3,
                    }}>{m.name}</div>
                  )}
                  <div style={{
                    background:isMe
                      ?"linear-gradient(135deg,#E3B44F,#B8861F)"
                      :"rgba(255,255,255,.09)",
                    border:isMe?"none":"1px solid rgba(255,255,255,.1)",
                    borderRadius:isMe?"14px 14px 3px 14px":"14px 14px 14px 3px",
                    padding:isEmoji?"4px 8px":"7px 10px",
                    fontSize:isEmoji?22:11,
                    fontWeight:700,
                    color:isMe?"#2B1D04":"rgba(255,255,255,.88)",
                    lineHeight:isEmoji?1:1.4,
                    wordBreak:"break-word",
                    boxShadow:isMe?"0 3px 12px rgba(227,180,79,.35)":"none",
                  }}>{m.text}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Tab switcher */}
        <div style={{
          display:"flex",
          borderTop:"1px solid rgba(255,255,255,.07)",
          borderBottom:"1px solid rgba(255,255,255,.07)",
        }}>
          {TABS.map(({id,icon})=>(
            <button key={id} onClick={()=>setTab(id)} style={{
              flex:1,padding:"8px 0",border:"none",cursor:"pointer",
              background:tab===id?"rgba(227,180,79,.25)":"transparent",
              color:tab===id?"#fff":"rgba(255,255,255,.35)",
              fontSize:18,
              borderBottom:tab===id?"2px solid #E3B44F":"2px solid transparent",
              transition:"all .12s",
            }}>{icon}</button>
          ))}
        </div>

        {/* Send area */}
        <div style={{padding:"10px 10px 16px",flexShrink:0}}>

          {/* EMOJI */}
          {tab==="emoji"&&(
            <div>
              {CHAT_EMOJIS.map((row,ri)=>(
                <div key={ri} style={{display:"flex",justifyContent:"space-around",marginBottom:ri<2?6:0}}>
                  {row.map((e,ei)=>(
                    <button key={e}
                      onPointerDown={ev=>{ev.currentTarget.style.transform="scale(.78)";ev.currentTarget.style.background="rgba(227,180,79,.4)";}}
                      onPointerUp={ev=>{ev.currentTarget.style.transform="";ev.currentTarget.style.background="rgba(255,255,255,.07)";send(e);}}
                      onPointerLeave={ev=>{ev.currentTarget.style.transform="";ev.currentTarget.style.background="rgba(255,255,255,.07)";}}
                      style={{
                        fontSize:22,background:"rgba(255,255,255,.07)",
                        border:"1px solid rgba(255,255,255,.08)",
                        borderRadius:10,width:38,height:38,cursor:"pointer",
                        display:"flex",alignItems:"center",justifyContent:"center",
                        transition:"transform .07s",
                        WebkitTapHighlightColor:"transparent",
                        animation:`emojiPop .25s ${(ri*6+ei)*0.025}s ease both`,
                      }}>{e}</button>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* PHRASES */}
          {tab==="phrase"&&(
            <div style={{display:"flex",flexDirection:"column",gap:5}}>
              {CHAT_PHRASES.map(({s,l},i)=>(
                <button key={s}
                  onPointerDown={ev=>{ev.currentTarget.style.background="rgba(227,180,79,.5)";ev.currentTarget.style.transform="scale(.97)";}}
                  onPointerUp={ev=>{ev.currentTarget.style.background="rgba(255,255,255,.07)";ev.currentTarget.style.transform="";send(l);}}
                  onPointerLeave={ev=>{ev.currentTarget.style.background="rgba(255,255,255,.07)";ev.currentTarget.style.transform="";}}
                  style={{
                    padding:"7px 10px",borderRadius:10,textAlign:"left",
                    background:"rgba(255,255,255,.07)",border:"1px solid rgba(255,255,255,.09)",
                    color:"rgba(255,255,255,.8)",fontSize:11,fontWeight:700,
                    cursor:"pointer",fontFamily:T.font,
                    transition:"background .07s,transform .07s",
                    animation:`chipSlide .2s ${i*0.035}s ease both`,
                  }}>{s}</button>
              ))}
            </div>
          )}

          {/* CUSTOM */}
          {tab==="custom"&&(
            <div style={{animation:"chipSlide .15s ease both"}}>
              <div style={{display:"flex",gap:6,marginBottom:8}}>
                <input
                  ref={inputRef}
                  value={customText}
                  onChange={e=>setCustomText(e.target.value)}
                  onKeyDown={e=>e.key==="Enter"&&send(customText)}
                  maxLength={50}
                  placeholder="Type here..."
                  style={{
                    flex:1,padding:"9px 10px",borderRadius:10,
                    background:"rgba(255,255,255,.08)",
                    border:"1.5px solid rgba(227,180,79,.4)",
                    color:"#fff",fontSize:12,fontFamily:T.font,
                    outline:"none",caretColor:"#F2CC72",
                  }}
                />
                <button onClick={()=>send(customText)} style={{
                  padding:"9px 12px",borderRadius:10,border:"none",
                  background:customText.trim()?"linear-gradient(135deg,#E3B44F,#B8861F)":"rgba(255,255,255,.08)",
                  color:customText.trim()?"#2B1D04":"rgba(255,255,255,.3)",
                  fontWeight:800,fontSize:12,cursor:"pointer",fontFamily:T.font,
                  transition:"all .12s",
                }}>↑</button>
              </div>
              <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
                {["GG!","Noice 🎉","Ez 😎","Let's go 🔥","Oops 😅","Rekt 💀"].map(q=>(
                  <button key={q} onClick={()=>send(q)} style={{
                    padding:"4px 9px",borderRadius:16,fontSize:10,fontWeight:700,
                    background:"rgba(255,255,255,.06)",border:"1px solid rgba(255,255,255,.1)",
                    color:"rgba(255,255,255,.55)",cursor:"pointer",fontFamily:T.font,
                    WebkitTapHighlightColor:"transparent",
                  }}>{q}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Slide-out tab — always visible on left edge */}
      <div onClick={onToggle} style={{
        position:"fixed",
        top:"50%",left:open?240:0,
        transform:"translateY(-50%)",
        zIndex:140,cursor:"pointer",
        transition:"left .22s cubic-bezier(.22,1,.36,1)",
        display:"flex",flexDirection:"column",alignItems:"center",
        animation:"tabPulse 2.5s ease-in-out infinite",
      }}>
        <div style={{
          background:"linear-gradient(180deg,#E3B44F,#B8861F)",
          borderRadius:"0 12px 12px 0",
          padding:"12px 7px",
          boxShadow:"4px 0 20px rgba(227,180,79,.55)",
          display:"flex",flexDirection:"column",alignItems:"center",gap:4,
          borderLeft:"none",
          border:"1.5px solid rgba(255,255,255,.35)",
          borderLeft:"none",
        }}>
          <span style={{fontSize:18,lineHeight:1}}>💬</span>
          <span style={{
            fontSize:9,fontWeight:900,color:"rgba(43,29,4,.85)",
            letterSpacing:1,textTransform:"uppercase",
            writingMode:"vertical-rl",textOrientation:"mixed",
            transform:"rotate(180deg)",
          }}>Chat</span>
          <span style={{fontSize:12,color:"rgba(43,29,4,.65)"}}>{open?"◀":"▶"}</span>
        </div>
      </div>
    </>
  );
}
