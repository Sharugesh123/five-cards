/* eslint-disable */
import { useState } from "react";
import { T, BASE_CSS } from "../theme";
import { AI_NAMES } from "../game/constants";
import { RulesModal } from "../components/modals";
import { Panel, Btn, Card } from "../components/ui";
import { SFX } from "../audio/sfx";

const HERO=[
  {card:{id:"h1",rank:"K",suit:"♥"},rot:-16,x:-46,y:10,i:0},
  {card:{id:"h3",rank:"A",suit:"♦"},rot:16,x:46,y:10,i:1},
  {card:{id:"h2",rank:"5",suit:"♠"},rot:0,x:0,y:-4,i:2},
];

function Label({children}){
  return(
    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
      <span style={{fontSize:10,fontWeight:700,color:T.accent,letterSpacing:2.2,textTransform:"uppercase"}}>{children}</span>
      <div style={{flex:1,height:1,background:"linear-gradient(90deg,rgba(227,180,79,.4),transparent)"}}/>
    </div>
  );
}

function NumberField({label,value,onChange,quick,current,onQuick,color}){
  return(
    <div>
      <p style={{fontSize:11,color:T.muted,fontWeight:600,marginBottom:6}}>{label}</p>
      <input type="text" inputMode="numeric" value={value} onChange={onChange}
        style={{width:"100%",padding:"10px",borderRadius:12,border:`1px solid ${T.border}`,fontSize:20,fontWeight:700,color:T.ink,textAlign:"center",outline:"none",background:"rgba(0,0,0,.28)",fontFamily:T.mono,boxShadow:"inset 0 2px 6px rgba(0,0,0,.3)",marginBottom:8}}/>
      <div style={{display:"flex",gap:5}}>
        {quick.map(v=>{
          const on=current===v;
          return(
            <button key={v} className="btn" onClick={()=>{SFX.tap();onQuick(v);}}
              style={{flex:1,padding:"7px 0",borderRadius:9,border:"none",cursor:"pointer",fontSize:11,fontWeight:700,fontFamily:T.mono,
                background:on?color:"rgba(255,255,255,.07)",color:on?(color===T.red?"#fff":T.accentInk):T.muted,
                boxShadow:on?"0 2px 8px rgba(0,0,0,.3)":"none"}}>{v}</button>
          );
        })}
      </div>
    </div>
  );
}

// ── Home Screen ───────────────────────────────────────────────────────────────
export function HomeScreen({onPlayAI,onPlayFriends}){
  const [players,setPlayers]=useState(2);
  const [limit,setLimit]=useState(300);
  const [limInput,setLimInput]=useState("300");
  const [penalty,setPenalty]=useState(50);
  const [penInput,setPenInput]=useState("50");
  const [rules,setRules]=useState(false);

  const handleLim=e=>{const v=e.target.value.replace(/\D/g,"");setLimInput(v);const n=+v;if(n>=10&&n<=9999)setLimit(n);};
  const handlePen=e=>{const v=e.target.value.replace(/\D/g,"");setPenInput(v);const n=+v;if(n>=1&&n<=9999)setPenalty(n);};

  return(
    <div style={{minHeight:"100vh",fontFamily:T.font,color:T.ink,display:"flex",flexDirection:"column",alignItems:"center",padding:"0 18px 40px",overflowX:"hidden"}}>
      <style>{BASE_CSS}</style>

      {/* Hero */}
      <div style={{textAlign:"center",padding:"26px 0 18px",width:"100%"}}>
        <div style={{position:"relative",height:112,width:200,margin:"0 auto 4px",animation:"floatY 5s ease-in-out infinite"}}>
          {HERO.map(({card,rot,x,y,i})=>(
            <div key={card.id} style={{position:"absolute",left:"50%",top:0,marginLeft:-32,transform:`translate(${x}px,${y}px) rotate(${rot}deg)`,transformOrigin:"50% 120%",zIndex:i===2?3:1}}>
              <Card card={card} i={i+1}/>
            </div>
          ))}
        </div>
        <h1 style={{fontFamily:T.display,fontWeight:900,fontSize:42,margin:"8px 0 0",lineHeight:1,letterSpacing:.5,animation:"fadeUp .6s .1s both",
          background:"linear-gradient(180deg,#FBE3A0 0%,#E3B44F 55%,#B8861F 100%)",WebkitBackgroundClip:"text",backgroundClip:"text",WebkitTextFillColor:"transparent",filter:"drop-shadow(0 3px 6px rgba(0,0,0,.45))"}}>5 Cards</h1>
        <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:10,marginTop:10,animation:"fadeUp .6s .2s both"}}>
          <div style={{width:34,height:1,background:"linear-gradient(90deg,transparent,rgba(227,180,79,.6))"}}/>
          <span style={{fontSize:10,color:T.muted,letterSpacing:3.2,textTransform:"uppercase"}}>Swap · Claim · Survive</span>
          <div style={{width:34,height:1,background:"linear-gradient(270deg,transparent,rgba(227,180,79,.6))"}}/>
        </div>
      </div>

      <div style={{width:"100%",maxWidth:380,display:"flex",flexDirection:"column",gap:14,animation:"riseIn .6s .25s both"}}>

        {/* VS AI */}
        <Panel style={{padding:"16px 16px 18px"}}>
          <Label>Play vs AI</Label>
          <div style={{display:"flex",gap:8,justifyContent:"center",marginBottom:8}}>
            {[2,3,4,5,6].map(n=>{
              const on=players===n;
              return(
                <button key={n} className="btn" onClick={()=>{SFX.tap();setPlayers(n);}}
                  style={{width:46,height:46,borderRadius:"50%",cursor:"pointer",fontSize:17,fontWeight:800,fontFamily:T.display,
                    border:on?"2px solid #FBE3A0":`1px solid ${T.border}`,
                    background:on?"linear-gradient(180deg,#F2CC72,#D9A63C)":"rgba(0,0,0,.25)",color:on?T.accentInk:T.ink,
                    boxShadow:on?"0 4px 14px rgba(227,180,79,.45)":"none",transform:on?"scale(1.1)":"scale(1)"}}>
                  {n}
                </button>
              );
            })}
          </div>
          <p style={{fontSize:11,color:T.muted,textAlign:"center",marginBottom:14,minHeight:15}}>
            You vs {AI_NAMES.slice(0,players-1).join(" · ")}
          </p>
          <Btn onClick={()=>{SFX.tap();onPlayAI(players,limit,penalty);}} style={{width:"100%",fontSize:16,padding:"14px"}}>▶ Start game</Btn>
        </Panel>

        {/* Friends */}
        <Panel style={{padding:"16px 16px 18px"}}>
          <Label>Play with friends</Label>
          <p style={{fontSize:12,color:T.muted,marginBottom:12,lineHeight:1.5}}>Create a private room and share the code, or join one with a code.</p>
          <Btn variant="green" onClick={()=>{SFX.tap();onPlayFriends(limit,penalty);}} style={{width:"100%",fontSize:15,padding:"13px"}}>Create / Join room</Btn>
        </Panel>

        {/* Table rules */}
        <Panel style={{padding:"16px 16px 18px"}}>
          <Label>Table settings</Label>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
            <NumberField label="Elimination score" value={limInput} onChange={handleLim} quick={[100,200,300]} current={limit} onQuick={v=>{setLimit(v);setLimInput(String(v));}} color={T.accent}/>
            <NumberField label="Wrong-show penalty" value={penInput} onChange={handlePen} quick={[20,50,100]} current={penalty} onQuick={v=>{setPenalty(v);setPenInput(String(v));}} color={T.red}/>
          </div>
        </Panel>

        <div style={{textAlign:"center"}}>
          <button className="btn" onClick={()=>setRules(true)}
            style={{background:"none",border:"none",color:T.muted,fontSize:12,cursor:"pointer",fontFamily:T.font,padding:"6px 14px",letterSpacing:.5,textDecoration:"underline",textUnderlineOffset:4,textDecorationColor:"rgba(227,180,79,.4)"}}>
            How to play
          </button>
        </div>
      </div>
      {rules&&<RulesModal onClose={()=>setRules(false)} limit={limit} penalty={penalty}/>}
    </div>
  );
}
