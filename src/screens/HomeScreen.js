/* eslint-disable */
import { useState } from "react";
import { T, BASE_CSS } from "../theme";
import { AI_NAMES } from "../game/constants";
import { RulesModal } from "../components/modals";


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
    <div style={{minHeight:"100vh",background:T.bg,fontFamily:T.font,display:"flex",flexDirection:"column",alignItems:"center",padding:"0 20px 40px",overflowX:"hidden"}}>
      <style>{BASE_CSS}</style>

      {/* Hero — compact after splash */}
      <div style={{textAlign:"center",padding:"32px 0 24px",animation:"fadeUp .5s cubic-bezier(.22,1,.36,1) both"}}>
        <div style={{
          display:"inline-flex",alignItems:"center",justifyContent:"center",
          width:72,height:72,borderRadius:20,
          background:"linear-gradient(145deg,#1E3A8A,#2563EB)",
          boxShadow:"0 8px 28px rgba(37,99,235,.45),0 2px 8px rgba(0,0,0,.2)",
          marginBottom:12,position:"relative",overflow:"hidden",
        }}>
          <div style={{position:"absolute",inset:0,background:"linear-gradient(135deg,rgba(255,255,255,.18) 0%,transparent 60%)",borderRadius:20}}/>
          <span style={{
            fontSize:44,fontWeight:900,lineHeight:1,
            fontFamily:"'DM Sans',system-ui",letterSpacing:-2,
            background:"linear-gradient(160deg,#F59E0B,#FBBF24)",
            WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",backgroundClip:"text",
          }}>5</span>
          <span style={{position:"absolute",bottom:6,fontSize:14,color:"rgba(255,255,255,.9)"}}>♠</span>
        </div>
        <h1 style={{fontWeight:900,fontSize:30,color:T.ink,margin:0,letterSpacing:-1.5,lineHeight:1,animation:"fadeUp .5s .08s both"}}>5 CARDS</h1>
        <p style={{fontSize:10,color:T.muted,letterSpacing:3,textTransform:"uppercase",margin:"6px 0 0",animation:"fadeUp .5s .16s both"}}>Swap · Claim · Survive</p>
      </div>

      <div style={{width:"100%",maxWidth:380}}>

        {/* Settings — no box, just two inline fields */}
        <p style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:1.5,textTransform:"uppercase",marginBottom:10}}>⚙️ Game Settings</p>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:28}}>
          {/* Elim score */}
          <div>
            <p style={{fontSize:10,color:T.muted,fontWeight:600,marginBottom:5}}>💀 Elim score</p>
            <input type="text" inputMode="numeric" value={limInput} onChange={handleLim}
              style={{width:"100%",padding:"10px",borderRadius:10,border:`1.5px solid rgba(0,0,0,.1)`,fontSize:20,fontWeight:800,color:T.ink,textAlign:"center",outline:"none",background:"#fff",fontFamily:T.mono,boxSizing:"border-box",boxShadow:"0 2px 8px rgba(0,0,0,.06)",marginBottom:6}}/>
            <div style={{display:"flex",gap:4}}>
              {[100,200,300].map(v=>(
                <button key={v} onClick={()=>{setLimit(v);setLimInput(String(v));}}
                  style={{flex:1,padding:"6px 0",borderRadius:7,border:"none",cursor:"pointer",fontSize:11,fontWeight:700,
                    background:limit===v?T.accent:"rgba(0,0,0,.06)",color:limit===v?"#fff":T.muted,transition:"background .15s"}}>
                  {v}
                </button>
              ))}
            </div>
          </div>
          {/* Penalty */}
          <div>
            <p style={{fontSize:10,color:T.muted,fontWeight:600,marginBottom:5}}>⚠️ Wrong show</p>
            <input type="text" inputMode="numeric" value={penInput} onChange={handlePen}
              style={{width:"100%",padding:"10px",borderRadius:10,border:`1.5px solid rgba(0,0,0,.1)`,fontSize:20,fontWeight:800,color:T.ink,textAlign:"center",outline:"none",background:"#fff",fontFamily:T.mono,boxSizing:"border-box",boxShadow:"0 2px 8px rgba(0,0,0,.06)",marginBottom:6}}/>
            <div style={{display:"flex",gap:4}}>
              {[20,50,100].map(v=>(
                <button key={v} onClick={()=>{setPenalty(v);setPenInput(String(v));}}
                  style={{flex:1,padding:"6px 0",borderRadius:7,border:"none",cursor:"pointer",fontSize:11,fontWeight:700,
                    background:penalty===v?T.red:"rgba(0,0,0,.06)",color:penalty===v?"#fff":T.muted,transition:"background .15s"}}>
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Divider */}
        <div style={{height:1,background:"rgba(0,0,0,.07)",marginBottom:24}}/>

        {/* VS AI */}
        <p style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:1.5,textTransform:"uppercase",marginBottom:12}}>🤖 Play vs AI</p>
        <div style={{display:"flex",gap:8,justifyContent:"center",marginBottom:10}}>
          {[2,3,4,5,6].map(n=>(
            <button key={n} onClick={()=>setPlayers(n)}
              style={{width:46,height:46,borderRadius:12,border:"none",cursor:"pointer",fontSize:17,fontWeight:900,
                background:players===n?T.accent:"#fff",color:players===n?"#fff":T.ink,
                boxShadow:players===n?"0 4px 12px rgba(37,99,235,.4)":"0 2px 6px rgba(0,0,0,.08)",
                transform:players===n?"scale(1.12)":"scale(1)",transition:"all .15s"}}>
              {n}
            </button>
          ))}
        </div>
        <p style={{fontSize:11,color:T.muted,textAlign:"center",marginBottom:14}}>
          {AI_NAMES.slice(0,players-1).join(" · ")}
        </p>
        <button onClick={()=>onPlayAI(players,limit,penalty)}
          style={{width:"100%",padding:"15px",borderRadius:14,border:"none",cursor:"pointer",
            background:T.accent,color:"#fff",fontSize:16,fontWeight:800,fontFamily:T.font,
            boxShadow:"0 6px 20px rgba(37,99,235,.35)",marginBottom:28,letterSpacing:.2}}>
          ▶ Start vs AI
        </button>

        {/* Divider */}
        <div style={{height:1,background:"rgba(0,0,0,.07)",marginBottom:24}}/>

        {/* Friends */}
        <p style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:1.5,textTransform:"uppercase",marginBottom:12}}>👫 Play with Friends</p>
        <button onClick={()=>onPlayFriends(limit,penalty)}
          style={{width:"100%",padding:"15px",borderRadius:14,border:"none",cursor:"pointer",
            background:T.green,color:"#fff",fontSize:16,fontWeight:800,fontFamily:T.font,
            boxShadow:"0 6px 20px rgba(16,185,129,.35)",marginBottom:28,letterSpacing:.2}}>
          🌐 Create / Join Room
        </button>

        {/* Rules */}
        <div style={{textAlign:"center"}}>
          <button onClick={()=>setRules(true)}
            style={{background:"none",border:"none",color:T.muted,fontSize:12,cursor:"pointer",fontFamily:T.font,padding:"4px 12px"}}>
            📋 View Rules
          </button>
        </div>

      </div>
      {rules&&<RulesModal onClose={()=>setRules(false)} limit={limit} penalty={penalty}/>}
    </div>
  );
}
