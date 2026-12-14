/* eslint-disable */
import { useState, useEffect, useRef, useCallback } from "react";
import { dbListen, dbSet } from "../services/firebase";
import { vibrate } from "../utils/device";
import { SFX } from "../audio/sfx";
import { T, BASE_CSS } from "../theme";
import { GameShell, YourTurnFlash, GameHeader, OpponentSeat, TableCenter, HandDock } from "../components/table";
import { makeDeck, shuffle, handTotal } from "../game/deck";
import { MuteBtn, Btn, ScoreChip, TimerRing, Card, FanCards, CardBack } from "../components/ui";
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
      if(cp===myName&&prevTurnRef.current!==tk){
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

  // Sound for opponents' moves: the turn just passed on from someone else (same round)
  const oppMoveRef=useRef(null);
  useEffect(()=>{
    if(!gs||!gs.activePlayers)return;
    const prev=oppMoveRef.current;
    if(prev&&prev.round===gs.round&&prev.idx!==gs.turnIdx&&prev.who!==myName&&!gs.roundResult)SFX.swap();
    oppMoveRef.current={idx:gs.turnIdx,who:gs.activePlayers[gs.turnIdx],round:gs.round};
  },[gs?.turnIdx,gs?.round]);// eslint-disable-line

  // Start background music when screen mounts
  useEffect(()=>{SFX.startMusic();return()=>SFX.stopMusic();},[]);// eslint-disable-line

  if(!gs)return(
    <div style={{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:T.font,color:T.ink}}>
      <style>{BASE_CSS}</style>
      <div style={{textAlign:"center"}}>
        <div style={{animation:"floatY 1.6s ease-in-out infinite",display:"inline-block",filter:"drop-shadow(0 12px 12px rgba(0,0,0,.45))"}}><CardBack/></div>
        <div style={{fontFamily:T.display,fontWeight:700,fontSize:18,marginTop:16,color:T.accent}}>Dealing the cards…</div>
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
    <GameShell>
      <YourTurnFlash show={isMyTurn&&timeLeft===20}/>
      <GameHeader round={round} subtitle="Online" isMyTurn={isMyTurn} timeLeft={timeLeft} onHistory={()=>setShowHistory(true)} onRules={()=>setShowRules(true)} onQuit={onQuit}/>
      {/* Score bar */}
      <div style={{padding:"10px 12px 2px",display:"flex",gap:6,overflowX:"auto"}}>
        {activePlayers.map(n=><ScoreChip key={n} name={n} score={scores?.[n]||0} limit={sl} isActive={currentPlayer===n} isElim={(eliminated||[]).includes(n)} isYou={n===myName}/>)}
      </div>
      {/* Opponents */}
      <div style={{display:"flex",gap:10,justifyContent:"center",padding:"10px 12px 0",flexWrap:"wrap"}}>
        {opponents.map(name=>{
          const h=hands?.[name]||[];
          return <OpponentSeat key={name} name={name} count={h.length||5} isCur={currentPlayer===name} bubble={chatMsgs[name]}/>;
        })}
      </div>
      {/* Playmat */}
      <TableCenter wildCard={wildCard} stockCount={stock?.length||0} stockTop={stock?.[0]} pileTop={pileTop}
        isMyTurn={isMyTurn} drawFrom={drawFrom} onStock={selStock} onPile={selPile} sourceBadge="✓ Draw"
        steps={[["Source",drawFrom!=null],["Drop",dropIdxs.length>0],["Swap",readySwap]]}
        msg={isMyTurn?msg:`⏳ ${currentPlayer}'s turn...`}/>
      {/* Your hand */}
      <HandDock myHand={myHand} wildCard={wildCard} isMyTurn={isMyTurn} dropIdxs={dropIdxs}
        onToggle={toggleDrop} onSwap={doSwap} onShow={doShow} readySwap={readySwap}
        waitingLabel="Waiting..." bubble={chatMsgs[myName]}/>

      {showRules&&<RulesModal onClose={()=>setShowRules(false)} limit={sl} penalty={penalty||50}/>}
      {showHistory&&<HistoryModal onClose={()=>setShowHistory(false)} history={gs.history||[]} allPlayers={allPlayers} scores={scores} scoreLimit={sl}/>}
      <ChatSidePanel
        open={chatOpen}
        onToggle={()=>setChatOpen(p=>!p)}
        onSend={sendChat}
        chatLog={chatLog}
        myName={myName}
      />
    </GameShell>
  );
}
