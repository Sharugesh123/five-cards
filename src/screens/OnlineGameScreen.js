/* eslint-disable */
import { useState, useEffect, useRef, useCallback } from "react";
import { dbListen, dbSet } from "../services/firebase";
import { vibrate } from "../utils/device";
import { SFX } from "../audio/sfx";
import { T, BASE_CSS } from "../theme";
import { makeDeck, shuffle, handTotal } from "../game/deck";
import { MuteBtn, Btn, ScoreChip, TimerRing, Card, FanCards } from "../components/ui";
import { VoicePanel } from "../components/VoicePanel";
import { ChatBubble, ChatSidePanel } from "../components/chat";
import { RulesModal, HistoryModal } from "../components/modals";
import { EliminatedBanner, GameOverBanner } from "../components/banners";
import { RoundResult } from "../components/RoundResult";


// ── Online Game Screen ────────────────────────────────────────────────────────
export function OnlineGameScreen({roomCode,myName,onQuit}){
  const [gs,setGs]=useState(null);
  const [drawFrom,setDrawFrom]=useState(null);
  const [dropIdxs,setDropIdxs]=useState([]);
  const [msg,setMsg]=useState("Connecting...");
  const [showRules,setShowRules]=useState(false);
  const [showHistory,setShowHistory]=useState(false);
  const [newlyElim,setNewlyElim]=useState([]);
  const [timeLeft,setTimeLeft]=useState(20);
  const [chatOpen,setChatOpen]=useState(false);
  const [chatMsgs,setChatMsgs]=useState({});
  const [chatLog,setChatLog]=useState([]);// ordered message history
  const chatTimersRef=useRef({});
  const unsubRef=useRef(null);
  const unsubChatRef=useRef(null);
  const prevTurnRef=useRef(null);
  const timerRef=useRef(null);
  const gsRef=useRef(null);// mirrors gs for optimistic writes
  const writingRef=useRef(false);// suppress echo during own writes
  const lastWriteTs=useRef(0);// timestamp of our last write — reject echoes of it
  // Use a ref-wrapped setter so the dbListen closure never goes stale
  const showChatBubble=useCallback((name,text)=>{
    clearTimeout(chatTimersRef.current[name+"_die"]);
    clearTimeout(chatTimersRef.current[name+"_clear"]);
    setChatMsgs(p=>({...p,[name]:{text,ts:Date.now(),dying:false}}));
    setChatLog(p=>[...p.slice(-49),{name,text,ts:Date.now()}]);// keep last 50
    chatTimersRef.current[name+"_die"]=setTimeout(()=>setChatMsgs(p=>p[name]?{...p,[name]:{...p[name],dying:true}}:p),2700);
    chatTimersRef.current[name+"_clear"]=setTimeout(()=>setChatMsgs(p=>{const n={...p};delete n[name];return n;}),3100);
  },[]);

  async function sendChat(text){
    showChatBubble(myName,text);
    SFX.chat();
    setChatOpen(false);
    try{await dbSet(`rooms/${roomCode}/chat/${myName.replace(/[^a-zA-Z0-9]/g,"_")}`,{name:myName,text,ts:Date.now()});}catch(_){}
  }

  // Fixed timer — uses a ref counter to avoid React batching issues
  const timeCountRef=useRef(0);
  function startTimer(){
    clearInterval(timerRef.current);
    timeCountRef.current=20;
    setTimeLeft(20);
    timerRef.current=setInterval(()=>{
      timeCountRef.current-=1;
      const t=timeCountRef.current;
      setTimeLeft(t);
      if(t===5)SFX.timerWarn();
      if(t<=0){
        clearInterval(timerRef.current);
        // Auto-skip: use ref for latest state, not stale closure
        const g=gsRef.current;
        if(!g||g.activePlayers?.[g.turnIdx]!==myName)return;
        vibrate([200,80,200]);
        const next=(g.turnIdx+1)%g.activePlayers.length;
        const skipUpdate={...g,turnIdx:next,lastAction:Date.now()};
        gsRef.current=skipUpdate;
        setGs({...skipUpdate});
        lastWriteTs.current=skipUpdate.lastAction;
        writingRef.current=true;setTimeout(()=>{writingRef.current=false;},1500);
        dbSet(`rooms/${roomCode}/gameState`,skipUpdate).catch(()=>{});
      }
    },1000);
  }

  useEffect(()=>{
    const unsub=dbListen(`rooms/${roomCode}/gameState`,g=>{
      if(!g)return;
      // Reject echo of our own write
      if(g.lastAction&&g.lastAction===lastWriteTs.current){gsRef.current=g;return;}
      if(writingRef.current){gsRef.current=g;return;}
      // If we already have a roundResult locally and incoming has same round+claimerName, skip to avoid double-trigger
      const prev=gsRef.current;
      if(prev?.roundResult&&g.roundResult&&
         prev.roundResult.claimerName===g.roundResult.claimerName&&
         prev.round===g.round){
        gsRef.current=g;return;// silently update ref but don't re-render round result
      }
      gsRef.current=g;
      setGs({...g});// spread forces React re-render
      const cp=g.activePlayers?.[g.turnIdx];
      const tk=`${g.round||1}_${g.turnIdx}`;
      // Detect our turn — no gate, start immediately
      if(cp!==myName||g.roundResult||g.gameWinner){prevTurnRef.current=null;clearInterval(timerRef.current);}
      if(cp===myName&&!g.roundResult&&!g.gameWinner&&prevTurnRef.current!==tk){
        prevTurnRef.current=tk;
        setDrawFrom(null);setDropIdxs([]);
        setMsg("Your turn! Pick source · drop · SWAP");
        vibrate([100,40,100]);
        SFX.yourTurn();
        startTimer();
      }
      if(g.roundResult?.justElim?.length>0&&!g.roundResult.shown)setNewlyElim(g.roundResult.justElim);
    });
    unsubRef.current=unsub;
    // Chat listener
    const seenTs={};
    const chatUnsub=dbListen(`rooms/${roomCode}/chat`,data=>{
      if(!data)return;
      Object.entries(data).forEach(([,e])=>{
        if(!e||!e.name||!e.text||e.name===myName)return;
        const k=e.name+(e.ts||"");
        if(seenTs[k])return;seenTs[k]=true;
        showChatBubble(e.name,e.text);
      });
    });
    unsubChatRef.current=chatUnsub;
    return()=>{if(unsubRef.current)unsubRef.current();if(unsubChatRef.current)unsubChatRef.current();clearInterval(timerRef.current);};
  },[roomCode,myName,showChatBubble]);// eslint-disable-line

  // Start background music when screen mounts
  useEffect(()=>{SFX.startMusic();return()=>SFX.stopMusic();},[]);// eslint-disable-line

  if(!gs)return(
    <div style={{minHeight:"100vh",background:T.bg,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:T.font}}>
      <style>{BASE_CSS}</style>
      <div style={{textAlign:"center"}}>
        <div style={{fontSize:40,marginBottom:12,animation:"pulse 1.5s infinite"}}>🃏</div>
        <div style={{fontWeight:700,color:T.muted}}>Connecting to room…</div><button onClick={onQuit}>Return home</button>
      </div>
    </div>
  );

  const {stock,pile,hands,scores,activePlayers,turnIdx,round,roundResult,gameWinner,eliminated,scoreLimit,wildCard,penalty}=gs;
  const currentPlayer=activePlayers[turnIdx];
  const isMyTurn=currentPlayer===myName;
  const myHand=hands?.[myName]||[];
  const pileTop=pile?.[pile.length-1]||null;
  const readySwap=isMyTurn&&drawFrom!==null&&dropIdxs.length>0;
  const allPlayers=[...activePlayers,...(eliminated||[])];
  const sl=scoreLimit||300;

  // pushGs: merge update into current gs then PUT the whole doc — avoids Firebase PATCH latency
  async function pushGs(u){
    const merged={...gsRef.current,...u,
      hands:u.hands?{...gsRef.current?.hands,...u.hands}:gsRef.current?.hands,
    };
    gsRef.current=merged;// optimistic local ref
    await dbSet(`rooms/${roomCode}/gameState`,merged);
  }
  function selStock(){if(!isMyTurn)return;SFX.tap();setDrawFrom(p=>p==="stock"?null:"stock");}
  function selPile(){if(!isMyTurn||!pile?.length)return;SFX.tap();setDrawFrom(p=>p==="pile"?null:"pile");}
  function toggleDrop(idx){if(!isMyTurn)return;SFX.tap();setDropIdxs(p=>{if(p.includes(idx))return p.filter(i=>i!==idx);if(p.length>0&&myHand[p[0]].rank!==myHand[idx].rank){setMsg("Same rank only for multi-drop!");return p;}return[...p,idx];});}

  function doSwap(){
    if(!drawFrom||!dropIdxs.length)return;
    const dropping=dropIdxs.map(i=>myHand[i]);
    let drew,ns=[...stock],np=[...pile];
    if(drawFrom==="stock"){drew=stock[0];ns=stock.slice(1);}
    else{drew=pile[pile.length-1];np=pile.slice(0,-1);}
    np=[...np,...dropping];
    clearInterval(timerRef.current);
    const next=(turnIdx+1)%activePlayers.length;
    const newHand=[...myHand.filter((_,i)=>!dropIdxs.includes(i)),drew];
    // Optimistic: update UI instantly, write to Firebase in background
    const now=Date.now();lastWriteTs.current=now;
    const update={stock:ns,pile:np,hands:{...hands,[myName]:newHand},turnIdx:next,lastAction:now};
    const merged={...gsRef.current,...update,hands:{...gsRef.current?.hands,[myName]:newHand}};
    gsRef.current=merged;
    setGs(merged);// instant UI update — no waiting for Firebase round-trip
    setDrawFrom(null);setDropIdxs([]);
    setMsg("");
    SFX.swap();
    writingRef.current=true;setTimeout(()=>{writingRef.current=false;},1500);
    dbSet(`rooms/${roomCode}/gameState`,merged).catch(()=>{});
  }

  function doShow(){
    if(!isMyTurn)return;
    clearInterval(timerRef.current);
    const wc=wildCard||null,pen=penalty||50;
    const results=activePlayers.map(n=>({name:n,hand:hands[n]||[],pts:handTotal(hands[n]||[],wc)}));
    const clPts=handTotal(myHand,wc),lowPts=Math.min(...results.map(r=>r.pts));
    const clWon=clPts===lowPts;
    const ns={...scores};
    if(clWon)results.forEach(r=>{if(r.name!==myName)ns[r.name]=(ns[r.name]||0)+r.pts;});
    else ns[myName]=(ns[myName]||0)+pen;
    const justElim=activePlayers.filter(n=>ns[n]>=sl&&!(eliminated||[]).includes(n));
    const newElim=[...(eliminated||[]),...justElim];
    const newActive=activePlayers.filter(n=>!newElim.includes(n));
    const winner=newActive.length<=1?newActive[0]||activePlayers[0]:null;
    const gained={};activePlayers.forEach(n=>{gained[n]=(ns[n]||0)-(scores[n]||0);});
    const hist=[...(gs.history||[]),{round:round||1,winner:clWon?myName:"❌",gained}];
    const now=Date.now();lastWriteTs.current=now;
    const update={scores:ns,eliminated:newElim,activePlayers:newActive,
      roundResult:{results,claimerName:myName,claimerWon:clWon,claimerPts:clPts,lowestPts:lowPts,justElim,newScores:ns,shown:false},
      history:hist,gameWinner:winner,lastAction:now};
    const merged={...gsRef.current,...update};
    gsRef.current=merged;
    setGs(merged);
    if(clWon)SFX.win();else SFX.fail();
    writingRef.current=true;setTimeout(()=>{writingRef.current=false;},2000);// hold longer to block echo
    dbSet(`rooms/${roomCode}/gameState`,merged).catch(()=>{});
  }

  function nextRound(){
    const ap=gs.activePlayers,nr=(round||1)+1,allP=gs.allPlayers||ap;
    const d=shuffle(makeDeck()),wc=d[0],dr=d.slice(1);
    const h={};let cur=0;for(const n of ap){h[n]=dr.slice(cur,cur+5);cur+=5;}
    const now=Date.now();lastWriteTs.current=now;
    const update={stock:dr.slice(cur+1),pile:[dr[cur]],wildCard:wc,hands:h,
      turnIdx:nr%ap.length,round:nr,roundResult:null,lastAction:now,allPlayers:allP};
    const merged={...gsRef.current,...update};
    gsRef.current=merged;
    setGs(merged);
    writingRef.current=true;setTimeout(()=>{writingRef.current=false;},2000);
    dbSet(`rooms/${roomCode}/gameState`,merged).catch(()=>{});
  }

  if(gameWinner)return<GameOverBanner winner={gameWinner} onPlayAgain={onQuit} onQuit={onQuit}/>;
  if(roundResult)return<RoundResult round={round} roundResult={roundResult} allPlayers={allPlayers} scores={scores} scoreLimit={sl} penaltyPoints={penalty||50} onNext={nextRound} canNext={isMyTurn||roundResult.claimerName===myName} history={gs.history||[]}/>;
  if(newlyElim.length>0)return<EliminatedBanner name={newlyElim[0]} onClose={()=>setNewlyElim([])}/>;
  const opponents=activePlayers.filter(n=>n!==myName);

  return(
    <div className="classic-game" style={{minHeight:"100vh",maxWidth:1100,margin:"0 auto",background:T.bg,fontFamily:T.font,display:"flex",flexDirection:"column",position:"relative"}}>
      <style>{BASE_CSS}</style>
      {/* ── YOUR TURN flash — non-blocking, auto-dismisses ── */}
      {isMyTurn&&timeLeft===20&&(
        <div style={{
          position:"fixed",top:"50%",left:"50%",
          transform:"translate(-50%,-50%)",
          zIndex:50,pointerEvents:"none",
          animation:"turnFlash .9s cubic-bezier(.22,1,.36,1) both",
          textAlign:"center",
        }}>
          <div style={{
            background:"linear-gradient(135deg,#2563EB,#1d4ed8)",
            borderRadius:20,padding:"14px 32px",
            boxShadow:"0 12px 48px rgba(37,99,235,.6),0 0 0 1px rgba(255,255,255,.15)",
          }}>
            <div style={{fontSize:11,color:"rgba(255,255,255,.7)",letterSpacing:3,textTransform:"uppercase",marginBottom:3}}>Your Turn</div>
            <div style={{fontSize:22,fontWeight:900,color:"#fff",letterSpacing:-.5}}>▶ Play Now!</div>
          </div>
        </div>
      )}
      {/* Header */}
      <div className="game-header" style={{background:T.surface,backdropFilter:"blur(16px)",borderBottom:"1px solid rgba(0,0,0,.07)",padding:"10px 14px",display:"flex",justifyContent:"space-between",alignItems:"center",position:"sticky",top:0,zIndex:10}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontWeight:900,fontSize:15,letterSpacing:-.3}}>5 CARDS</span>
          <span style={{fontSize:10,color:T.muted,background:"rgba(0,0,0,.06)",borderRadius:20,padding:"2px 7px"}}>R{round} · 🌐</span>
        </div>
        <div style={{display:"flex",gap:6,alignItems:"center"}}>
          {isMyTurn&&<TimerRing timeLeft={timeLeft}/>}
          <MuteBtn/>
          <Btn small variant="ghost" onClick={()=>setShowHistory(true)}>📜</Btn>
          <Btn small variant="ghost" onClick={()=>setShowRules(true)}>Rules</Btn>
          <Btn small variant="outline" onClick={onQuit}>Exit</Btn>
        </div>
      </div>
      {/* Score bar */}
      <div className="game-scores" style={{padding:"6px 10px",display:"flex",gap:5,overflowX:"auto"}}>
        {activePlayers.map(n=><ScoreChip key={n} name={n} score={scores?.[n]||0} limit={sl} isActive={currentPlayer===n} isElim={(eliminated||[]).includes(n)} isYou={n===myName}/>)}
      </div>
      {/* Opponents */}
      <div className="game-opponents" style={{display:"flex",gap:8,justifyContent:"center",padding:"6px 10px",flexWrap:"wrap"}}>
        {opponents.map(name=>{
          const h=hands?.[name]||[],isCur=currentPlayer===name,bubble=chatMsgs[name];
          return(
            <div key={name} style={{position:"relative",background:isCur?"rgba(37,99,235,.08)":T.surface,backdropFilter:"blur(12px)",border:isCur?`1.5px solid ${T.accent}`:"1.5px solid rgba(255,255,255,.9)",borderRadius:12,padding:"8px 10px",textAlign:"center",minWidth:80,boxShadow:T.shadow}}>
              {bubble&&<ChatBubble msg={bubble.text} isMe={false} dying={bubble.dying} name={name}/>}
              <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:5,marginBottom:6}}>
                <span style={{fontSize:12}}>👤</span>
                <span style={{fontWeight:700,fontSize:11,color:isCur?T.accent:T.ink,maxWidth:58,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{name}</span>
                {isCur&&<span style={{fontSize:9,color:T.accent,fontWeight:700,animation:"pulse 1s infinite"}}>▶</span>}
              </div>
              <FanCards count={h.length||5}/>
            </div>
          );
        })}
      </div>
      {/* Table — wild peeks from bottom */}
      <div className="game-table" style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10,padding:"4px 12px",position:"relative",minHeight:200}}>
        {wildCard&&(
          <div style={{display:"inline-flex",alignItems:"center",gap:8,background:"rgba(245,158,11,.1)",border:"1px solid rgba(245,158,11,.3)",borderRadius:20,padding:"4px 14px"}}>
            <span style={{fontSize:14}}>🌟</span>
            <span style={{fontSize:12,fontWeight:700,color:T.gold}}>Wild · {wildCard.rank}s = 0 pts</span>
            <Card card={wildCard} small/>
          </div>
        )}
        <div style={{display:"flex",gap:24,alignItems:"flex-end",justifyContent:"center"}}>
          <div style={{textAlign:"center"}}>
            <div style={{fontSize:9,fontWeight:600,color:T.muted,marginBottom:5,textTransform:"uppercase",letterSpacing:.5}}>Stock ({stock?.length||0})</div>
            {stock?.length>0?<Card card={stock[0]} faceDown glowGreen={isMyTurn&&drawFrom==="stock"} onClick={isMyTurn?selStock:undefined} badge={drawFrom==="stock"?"✓ Draw":null}/>:<div style={{width:64,height:92,borderRadius:10,border:"2px dashed rgba(0,0,0,.1)"}}/>}
          </div>
          <div style={{textAlign:"center"}}>
            <div style={{fontSize:9,fontWeight:600,color:T.muted,marginBottom:5,textTransform:"uppercase",letterSpacing:.5}}>Discard</div>
            {pileTop?<Card card={pileTop} glowGreen={isMyTurn&&drawFrom==="pile"} onClick={isMyTurn?selPile:undefined} badge={drawFrom==="pile"?"✓ Draw":null}/>:<div style={{width:64,height:92,borderRadius:10,border:"2px dashed rgba(0,0,0,.1)"}}/>}
          </div>
        </div>
        {isMyTurn&&(
          <div style={{display:"flex",gap:4,alignItems:"center",background:"rgba(0,0,0,.04)",borderRadius:20,padding:"6px 14px"}}>
            {[["Source",drawFrom!=null],["Drop",dropIdxs.length>0],["SWAP",readySwap]].map(([label,done],i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:3}}>
                <div style={{width:18,height:18,borderRadius:"50%",background:done?T.green:"rgba(0,0,0,.1)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,color:done?"#fff":T.muted,fontWeight:700,transition:"all .2s"}}>{done?"✓":i+1}</div>
                <span style={{fontSize:10,color:done?T.green:T.muted,fontWeight:done?700:400}}>{label}</span>
                {i<2&&<span style={{color:"rgba(0,0,0,.15)",fontSize:10}}>›</span>}
              </div>
            ))}
          </div>
        )}
        <div style={{fontSize:12,color:isMyTurn?T.accent:T.muted,fontWeight:isMyTurn?600:400,textAlign:"center",fontStyle:isMyTurn?"normal":"italic"}}>{isMyTurn?msg:`⏳ ${currentPlayer}'s turn...`}</div>
      </div>
      {/* My hand */}
      <div className="game-hand" style={{position:"relative",background:T.surface,backdropFilter:"blur(16px)",borderTop:"1px solid rgba(0,0,0,.07)",padding:"10px 12px 16px"}}>
        {chatMsgs[myName]&&(
          <div style={{position:"absolute",bottom:"100%",right:12,marginBottom:6,zIndex:20}}>
            <ChatBubble msg={chatMsgs[myName].text} isMe={true} dying={chatMsgs[myName].dying}/>
          </div>
        )}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <span style={{fontWeight:800,fontSize:13}}>You</span>
            <span style={{fontSize:11,fontFamily:T.mono,background:"rgba(0,0,0,.06)",borderRadius:6,padding:"2px 7px",color:T.ink}}>{handTotal(myHand,wildCard)} pts</span>
          </div>
          {isMyTurn?<div style={{display:"flex",gap:7}}><Btn small variant="green" onClick={doSwap} disabled={!readySwap}>⇄ SWAP</Btn><Btn small variant="danger" onClick={doShow}>📢 SHOW</Btn></div>:<span style={{fontSize:11,color:T.muted,fontStyle:"italic"}}>Waiting...</span>}
        </div>
        <div style={{display:"flex",gap:7,justifyContent:"safe center",flexWrap:"nowrap",overflowX:"auto",paddingTop:22,paddingBottom:8}}>
          {myHand.map((card,idx)=><Card key={card.id} card={card} selected={dropIdxs.includes(idx)} onClick={isMyTurn?()=>toggleDrop(idx):undefined} badge={dropIdxs.includes(idx)?"Drop":null}/>)}
        </div>
      </div>
      {showRules&&<RulesModal onClose={()=>setShowRules(false)} limit={sl} penalty={penalty||50}/>}
      {showHistory&&<HistoryModal onClose={()=>setShowHistory(false)} history={gs.history||[]} allPlayers={allPlayers} scores={scores} scoreLimit={sl}/>}
      {/* Carrom Pool chat — FloatingFAB + tray */}
      <VoicePanel roomCode={roomCode} myName={myName}/>
      <ChatSidePanel
        open={chatOpen}
        onToggle={()=>setChatOpen(p=>!p)}
        onSend={sendChat}
        chatLog={chatLog}
        myName={myName}
      />
    </div>
  );
}
