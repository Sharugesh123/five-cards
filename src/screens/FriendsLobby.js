/* eslint-disable */
import { useState, useEffect, useRef } from "react";
import { dbListen, dbSet, dbGet, dbMerge } from "../services/firebase";
import { T, BASE_CSS } from "../theme";
import { genCode, makeDeck, shuffle } from "../game/deck";
import { Panel, Btn } from "../components/ui";


// ── Friends Lobby ─────────────────────────────────────────────────────────────
export function FriendsLobby({scoreLimit,penalty,onStart,onBack}){
  const [myName,setMyName]=useState("");
  const [joinCode,setJoinCode]=useState("");
  const [room,setRoom]=useState(null);
  const [myCode,setMyCode]=useState("");
  const [error,setError]=useState("");
  const [maxP,setMaxP]=useState(4);
  const [loading,setLoading]=useState(false);
  const [tab,setTab]=useState("create");
  const unsubRef=useRef(null);
  // Use ref so stale closure in dbListen always reads current name
  const nameRef=useRef("");
  useEffect(()=>{nameRef.current=myName;},[myName]);

  async function createRoom(){
    const nm=nameRef.current.trim();
    if(!nm){setError("Enter your name first!");return;}
    setError("");setLoading(true);
    try{
      const c=genCode();
      await dbSet(`rooms/${c}`,{code:c,host:nm,players:[nm],maxPlayers:maxP,scoreLimit,penalty,started:false,createdAt:Date.now()});
      setMyCode(c);listenToRoom(c);
    }catch(e){setError("Failed: "+(e?.message||"unknown"));}
    setLoading(false);
  }

  async function joinRoom(){
    const nm=nameRef.current.trim();
    if(!nm){setError("Enter your name first!");return;}
    const c=joinCode.trim().toUpperCase();
    if(c.length!==5){setError("Room code must be 5 characters!");return;}
    setError("");setLoading(true);
    try{
      const r=await dbGet(`rooms/${c}`);
      if(!r){setError("Room not found!");setLoading(false);return;}
      if(r.started){setError("Game already started!");setLoading(false);return;}
      if(r.players.length>=r.maxPlayers){setError("Room is full!");setLoading(false);return;}
      if(r.players.includes(nm)){setError("Name already taken!");setLoading(false);return;}
      await dbMerge(`rooms/${c}`,{players:[...r.players,nm]});
      setMyCode(c);listenToRoom(c);
    }catch(e){setError("Failed: "+(e?.message||"unknown"));}
    setLoading(false);
  }

  function listenToRoom(c){
    if(unsubRef.current)unsubRef.current();
    unsubRef.current=dbListen(`rooms/${c}`,data=>{
      if(!data)return;
      setRoom(data);
      if(data.started)onStart(data.players,data.scoreLimit,c,nameRef.current.trim());
    });
  }

  async function startGame(){
    if(!room||room.players.length<2){setError("Need at least 2 players!");return;}
    const ap=room.players;
    const d=shuffle(makeDeck());
    const wc=d[0],dr=d.slice(1);
    const hands={};let cur=0;
    for(const n of ap){hands[n]=dr.slice(cur,cur+5);cur+=5;}
    const gs={stock:dr.slice(cur+1),pile:[dr[cur]],wildCard:wc,hands,
      scores:Object.fromEntries(ap.map(p=>[p,0])),history:[],
      eliminated:[],activePlayers:ap,allPlayers:ap,penalty:room.penalty||50,
      turnIdx:0,round:1,roundResult:null,gameWinner:null,lastAction:Date.now()};
    await dbSet(`rooms/${room.code}/gameState`,gs);
    await dbMerge(`rooms/${room.code}`,{started:true});
  }

  useEffect(()=>()=>{if(unsubRef.current)unsubRef.current();},[]);
  const isHost=room&&room.host===nameRef.current.trim();
  const inp={width:"100%",padding:"13px 14px",borderRadius:10,border:`1px solid ${T.border}`,fontSize:15,fontWeight:500,color:T.ink,outline:"none",background:"rgba(0,0,0,.3)",fontFamily:T.font,boxSizing:"border-box"};

  if(room)return(
    <div style={{minHeight:"100vh",background:T.bg,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:T.font,padding:20}}>
      <style>{BASE_CSS}</style>
      <div style={{width:"100%",maxWidth:420}}>
        <div style={{fontFamily:T.display,fontWeight:900,fontSize:30,marginBottom:20,textAlign:"center",color:T.accent}}>Room Lobby</div>
        <Panel style={{padding:"20px",textAlign:"center",marginBottom:14}}>
          <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:2,textTransform:"uppercase",marginBottom:6}}>Room Code</div>
          <div style={{fontSize:48,fontWeight:900,letterSpacing:12,fontFamily:T.mono,color:T.accent,marginBottom:4}}>{myCode}</div>
          <div style={{fontSize:12,color:T.muted}}>Share with friends 📲</div>
        </Panel>
        <Panel style={{padding:"18px 20px",marginBottom:14}}>
          <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:1,textTransform:"uppercase",marginBottom:10}}>Players ({room.players.length}/{room.maxPlayers})</div>
          {room.players.map((p,i)=>(
            <div key={p} style={{display:"flex",alignItems:"center",gap:10,padding:"11px 12px",borderRadius:10,marginBottom:6,background:p===nameRef.current.trim()?"rgba(227,180,79,.06)":"rgba(255,255,255,.03)",border:p===nameRef.current.trim()?`1.5px solid ${T.accent}`:"1.5px solid transparent"}}>
              <span style={{fontSize:18}}>{i===0?"👑":"👤"}</span>
              <span style={{fontWeight:600,fontSize:14,flex:1}}>{p}</span>
              {p===nameRef.current.trim()&&<span style={{fontSize:10,color:T.accent,fontWeight:700,background:"rgba(227,180,79,.1)",borderRadius:4,padding:"2px 6px"}}>You</span>}
              {i===0&&p!==nameRef.current.trim()&&<span style={{fontSize:10,color:T.gold,fontWeight:700}}>Host</span>}
            </div>
          ))}
          {Array(room.maxPlayers-room.players.length).fill(0).map((_,i)=>(
            <div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"11px 12px",borderRadius:10,marginBottom:6,border:"1.5px dashed rgba(255,255,255,.08)",background:"rgba(255,255,255,.02)"}}>
              <span style={{fontSize:18,opacity:.3}}>⏳</span>
              <span style={{fontSize:13,color:T.muted}}>Waiting for player...</span>
            </div>
          ))}
        </Panel>
        {isHost
          ?<Btn onClick={startGame} disabled={room.players.length<2} style={{width:"100%",fontSize:15,padding:"15px"}}>{room.players.length>=2?"🚀 Start Game!":"Need at least 2 players..."}</Btn>
          :<Panel style={{padding:"14px 20px",textAlign:"center"}}><div style={{color:T.muted,fontSize:13}}>⏳ Waiting for <strong>{room.host}</strong> to start...</div></Panel>}
        {error&&<div style={{marginTop:10,padding:"10px 14px",borderRadius:10,background:"rgba(239,68,68,.08)",border:"1px solid rgba(239,68,68,.2)",color:T.red,fontSize:13,fontWeight:600}}>⚠️ {error}</div>}
      </div>
    </div>
  );

  return(
    <div style={{minHeight:"100vh",background:T.bg,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:T.font,padding:20}}>
      <style>{BASE_CSS}</style>
      <div style={{width:"100%",maxWidth:420}}>
        <button onClick={onBack} style={{background:"none",border:"none",color:T.muted,fontSize:13,cursor:"pointer",fontFamily:T.font,marginBottom:24,padding:0}}>← Back</button>
        <div style={{fontFamily:T.display,fontWeight:900,fontSize:32,marginBottom:2,color:T.accent}}>Play with friends</div>
        <div style={{color:T.muted,fontSize:13,marginBottom:20}}>Real online · any device 🌐</div>
        <Panel style={{padding:"16px 18px",marginBottom:14}}>
          <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:1,textTransform:"uppercase",marginBottom:8}}>Your Name</div>
          <input value={myName} onChange={e=>{setMyName(e.target.value);setError("");}} placeholder="Enter your name..." style={inp} autoFocus/>
        </Panel>
        <div style={{display:"flex",background:"rgba(0,0,0,.3)",borderRadius:12,padding:4,marginBottom:14,gap:4}}>
          {["create","join"].map(t=><button key={t} onClick={()=>{setTab(t);setError("");}} style={{flex:1,padding:"10px",borderRadius:9,border:"none",cursor:"pointer",fontSize:13,fontWeight:700,background:tab===t?"linear-gradient(180deg,#F2CC72,#D9A63C)":"transparent",color:tab===t?T.accentInk:T.muted,boxShadow:tab===t?"0 2px 8px rgba(0,0,0,.3)":"none",transition:"all .2s",fontFamily:T.font}}>{t==="create"?"➕ Create Room":"🔑 Join Room"}</button>)}
        </div>
        {tab==="create"&&(
          <Panel style={{padding:"18px 20px"}}>
            <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:1,textTransform:"uppercase",marginBottom:10}}>Max Players</div>
            <div style={{display:"flex",gap:8,marginBottom:18}}>
              {[2,3,4,5,6].map(n=><button key={n} onClick={()=>setMaxP(n)} style={{flex:1,padding:"11px",borderRadius:10,border:"none",cursor:"pointer",fontSize:17,fontWeight:700,background:maxP===n?"linear-gradient(180deg,#F2CC72,#D9A63C)":"rgba(255,255,255,.06)",color:maxP===n?T.accentInk:T.ink,transition:"all .15s"}}>{n}</button>)}
            </div>
            <button onClick={createRoom} disabled={loading} style={{width:"100%",padding:"15px",borderRadius:10,border:"none",cursor:loading?"not-allowed":"pointer",background:"linear-gradient(180deg,#F2CC72,#D9A63C)",color:T.accentInk,fontSize:16,fontWeight:800,fontFamily:T.font,opacity:loading?.6:1,boxShadow:"0 4px 14px rgba(227,180,79,.4)"}}>{loading?"⏳ Creating...":"🚀 Create Room"}</button>
          </Panel>
        )}
        {tab==="join"&&(
          <Panel style={{padding:"18px 20px"}}>
            <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:1,textTransform:"uppercase",marginBottom:8}}>Room Code</div>
            <input value={joinCode} onChange={e=>{setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,""));setError("");}} onKeyDown={e=>e.key==="Enter"&&joinRoom()} maxLength={5} placeholder="A1B2C" style={{...inp,fontSize:28,fontWeight:900,letterSpacing:10,textAlign:"center",fontFamily:T.mono,marginBottom:14}}/>
            <button onClick={joinRoom} disabled={loading} style={{width:"100%",padding:"15px",borderRadius:10,border:"none",cursor:loading?"not-allowed":"pointer",background:"linear-gradient(180deg,#6BEBB0,#2FBF7C)",color:"#05241A",fontSize:16,fontWeight:800,fontFamily:T.font,opacity:loading?.6:1,boxShadow:"0 4px 14px rgba(16,185,129,.4)"}}>{loading?"⏳ Joining...":"🔑 Join Room"}</button>
          </Panel>
        )}
        {error&&<div style={{marginTop:12,padding:"12px 14px",borderRadius:10,background:"rgba(239,68,68,.08)",border:"1.5px solid rgba(239,68,68,.25)",color:T.red,fontSize:13,fontWeight:600,textAlign:"center"}}>⚠️ {error}</div>}
      </div>
    </div>
  );
}
