/* eslint-disable */
import { useState, useEffect, useRef, useCallback } from "react";
import { vibrate } from "../utils/device";
import { SFX } from "../audio/sfx";
import { T, BASE_CSS } from "../theme";
import { GameShell, YourTurnFlash, GameHeader, OpponentSeat, TableCenter, HandDock } from "../components/table";
import { makeDeck, shuffle, cardPts, handTotal } from "../game/deck";
import { MuteBtn, Btn, ScoreChip, TimerRing, Card, FanCards, CardBack } from "../components/ui";
import { ChatBubble, ChatSidePanel } from "../components/chat";
import { RulesModal, HistoryModal } from "../components/modals";
import { EliminatedBanner, GameOverBanner } from "../components/banners";
import { RoundResult } from "../components/RoundResult";


// ── AI Game Screen ────────────────────────────────────────────────────────────
export function AIGameScreen({players,scoreLimit,penaltyPoints,onQuit}){
  const allPlayers=players,YOU=players[0];
  const isAI=useCallback(n=>n!==YOU,[YOU]);

  const [stock,setStock]=useState([]);
  const [pile,setPile]=useState([]);
  const [hands,setHands]=useState({});
  const [scores,setScores]=useState(()=>Object.fromEntries(allPlayers.map(p=>[p,0])));
  const [eliminated,setEliminated]=useState([]);
  const [active,setActive]=useState(allPlayers);
  const [round,setRound]=useState(1);
  const [turnIdx,setTurnIdx]=useState(0);
  const [drawFrom,setDrawFrom]=useState(null);
  const [dropIdxs,setDropIdxs]=useState([]);
  const [msg,setMsg]=useState("");
  const [showRules,setShowRules]=useState(false);
  const [showHistory,setShowHistory]=useState(false);
  const [roundResult,setRoundResult]=useState(null);
  const [newlyElim,setNewlyElim]=useState([]);
  const [gameWinner,setGameWinner]=useState(null);
  const [wildCard,setWildCard]=useState(null);
  const [history,setHistory]=useState([]);
  const [timeLeft,setTimeLeft]=useState(30);
  const [chatOpen,setChatOpen]=useState(false);
  const [myChatMsg,setMyChatMsg]=useState(null);
  const [chatLog,setChatLog]=useState([]);
  const myChatTimer=useRef(null);

  function sendLocalChat(text){
    clearTimeout(myChatTimer.current);
    setMyChatMsg({text,dying:false});
    setChatLog(p=>[...p.slice(-49),{name:"You",text,ts:Date.now()}]);
    myChatTimer.current=setTimeout(()=>setMyChatMsg(p=>p?{...p,dying:true}:p),2700);
    setTimeout(()=>setMyChatMsg(null),3100);
  }

  const aiTimerRef=useRef(null);
  const turnTimerRef=useRef(null);
  // Refs mirror state to avoid stale closures in setTimeout/AI logic
  const stockRef=useRef([]),pileRef=useRef([]),handsRef=useRef({});
  const wildRef=useRef(null),activeRef=useRef(allPlayers),turnIdxRef=useRef(0);
  const rrRef=useRef(null),gwRef=useRef(null);

  useEffect(()=>{stockRef.current=stock;},[stock]);
  useEffect(()=>{pileRef.current=pile;},[pile]);
  useEffect(()=>{handsRef.current=hands;},[hands]);
  useEffect(()=>{wildRef.current=wildCard;},[wildCard]);
  useEffect(()=>{activeRef.current=active;},[active]);
  useEffect(()=>{turnIdxRef.current=turnIdx;},[turnIdx]);
  useEffect(()=>{rrRef.current=roundResult;},[roundResult]);
  useEffect(()=>{gwRef.current=gameWinner;},[gameWinner]);

  function startTurnTimer(){clearInterval(turnTimerRef.current);setTimeLeft(20);vibrate([100,50,100]);turnTimerRef.current=setInterval(()=>setTimeLeft(p=>{if(p===5)SFX.timerWarn();if(p<=1){clearInterval(turnTimerRef.current);return 0;}return p-1;}),1000);}
  useEffect(()=>()=>{clearInterval(turnTimerRef.current);clearTimeout(aiTimerRef.current);},[]);

  function deal(ap,roundNum){
    const a=ap||activeRef.current;
    if(!a||!a.length)return;
    const d=shuffle(makeDeck()),wc=d[0],dr=d.slice(1);
    const h={};let cur=0;for(const n of a){h[n]=dr.slice(cur,cur+5);cur+=5;}
    const si=(roundNum||1)%a.length;
    setWildCard(wc);setStock(dr.slice(cur+1));setPile([dr[cur]]);setHands(h);
    setTurnIdx(si);setDrawFrom(null);setDropIdxs([]);setRoundResult(null);
    setMsg(a[si]===YOU?"Pick source · select drop · SWAP":`${a[si]}'s turn...`);
    if(a[si]===YOU){startTurnTimer();SFX.yourTurn();}
  }
  useEffect(()=>{SFX.startMusic();deal();return()=>SFX.stopMusic();},[]);// eslint-disable-line

  // Timer expiry: auto-skip immediately, no popup
  useEffect(()=>{
    if(timeLeft!==0||rrRef.current||gwRef.current)return;
    const cur=activeRef.current[turnIdxRef.current];
    if(cur!==YOU)return;
    clearInterval(turnTimerRef.current);
    // Auto-skip to next player
    const a=activeRef.current,idx=turnIdxRef.current;
    const next=(idx+1)%a.length;
    setTurnIdx(next);setDrawFrom(null);setDropIdxs([]);
    setMsg(a[next]===YOU?"Pick source · select drop · SWAP":`${a[next]}'s turn...`);
    if(a[next]===YOU)startTurnTimer();
    vibrate([200,100,200]);
  },[timeLeft]);// eslint-disable-line

  const currentPlayer=active[turnIdx];
  const isMyTurn=currentPlayer===YOU;

  // AI turn — reads from refs to avoid stale closures
  useEffect(()=>{
    if(rrRef.current||gwRef.current)return;
    if(!isAI(currentPlayer))return;
    const hand=handsRef.current[currentPlayer];
    if(!hand||!hand.length)return;
    aiTimerRef.current=setTimeout(()=>{
      if(rrRef.current||gwRef.current)return;
      const wc=wildRef.current,p=pileRef.current,s=stockRef.current,a=activeRef.current,tidx=turnIdxRef.current;
      // Decide: SHOW if hand is very low
      if(handTotal(hand,wc)<=10){handleClaim(currentPlayer,hand,wc);return;}
      // Pick draw source
      const topCard=p[p.length-1];
      const useTop=topCard&&cardPts(topCard,wc)<Math.max(...hand.map(c=>cardPts(c,wc)));
      // Find worst group to drop
      const groups={};hand.forEach(c=>{(groups[c.rank]=groups[c.rank]||[]).push(c);});
      let bg=null,bp=-1;
      for(const g of Object.values(groups)){const gp=g.reduce((sum,c)=>sum+cardPts(c,wc),0);if(gp>bp){bp=gp;bg=g;}}
      if(!bg)return;
      let drew,ns=[...s],np=[...p];
      if(useTop&&topCard){drew=topCard;np=p.slice(0,-1);}
      else{
        if(!s.length){
          // Reshuffle discard into stock when empty
          if(p.length>1){const sh=shuffle(p.slice(0,-1));ns=sh.slice(1);np=[p[p.length-1]];drew=sh[0];}
          else return;
        }else{drew=s[0];ns=s.slice(1);}
      }
      const di=new Set(bg.map(c=>c.id));
      const nh=[...hand.filter(c=>!di.has(c.id)),drew];
      np=[...np,...bg];
      setStock(ns);setPile(np);setHands(prev=>({...prev,[currentPlayer]:nh}));SFX.swap();
      const next=(tidx+1)%a.length;
      setTurnIdx(next);setDrawFrom(null);setDropIdxs([]);
      setMsg(a[next]===YOU?"Pick source · select drop · SWAP":`${a[next]}'s turn...`);
      if(a[next]===YOU)startTurnTimer();
    },1200);
    return()=>clearTimeout(aiTimerRef.current);
  },[turnIdx,roundResult]);// eslint-disable-line

  function handleClaim(claimerName,claimerHand,wc){
    const wcard=wc!==undefined?wc:wildRef.current;
    const a=activeRef.current,h=handsRef.current;
    const results=a.map(n=>({name:n,hand:n===claimerName?claimerHand:(h[n]||[]),pts:n===claimerName?handTotal(claimerHand,wcard):handTotal(h[n]||[],wcard)}));
    const lowPts=Math.min(...results.map(r=>r.pts));
    const clPts=results.find(r=>r.name===claimerName)?.pts??Infinity;
    const clWon=clPts===lowPts;
    // Use functional update to avoid reading stale scores
    setScores(prev=>{
      const ns={...prev};
      if(clWon)results.forEach(r=>{if(r.name!==claimerName)ns[r.name]=(ns[r.name]||0)+r.pts;});
      else ns[claimerName]=(ns[claimerName]||0)+penaltyPoints;
      const gained={};allPlayers.forEach(n=>{gained[n]=(ns[n]||0)-(prev[n]||0);});
      setHistory(hist=>[...hist,{round,winner:clWon?claimerName:"❌",gained}]);
      const justElim=a.filter(n=>ns[n]>=scoreLimit&&!eliminated.includes(n));
      const newElim=[...eliminated,...justElim];
      const newActive=a.filter(n=>!newElim.includes(n));
      if(justElim.length>0){setEliminated(newElim);setActive(newActive);SFX.eliminated();}
      if(newActive.length<=1){setGameWinner(newActive[0]||a[0]);SFX.gameWin();}
      if(clWon&&claimerName===YOU)SFX.win();else if(!clWon&&claimerName===YOU)SFX.fail();
      setRoundResult({results,claimerName,claimerWon:clWon,claimerPts:clPts,lowestPts:lowPts,newScores:ns,justElim});
      return ns;
    });
    clearInterval(turnTimerRef.current);
  }

  function nextRound(){
    if(roundResult?.justElim?.length>0){setNewlyElim(roundResult.justElim);setRoundResult(null);}
    else{const nr=round+1;setRoundResult(null);setRound(nr);deal(null,nr);}
  }

  const selStock=useCallback(()=>{if(!isMyTurn)return;SFX.tap();setDrawFrom(p=>p==="stock"?null:"stock");},[isMyTurn]);
  const selPile=useCallback(()=>{if(!isMyTurn||!pileRef.current.length)return;SFX.tap();setDrawFrom(p=>p==="pile"?null:"pile");},[isMyTurn]);

  function toggleDrop(idx){
    if(!isMyTurn)return;
    SFX.tap();
    const hand=handsRef.current[YOU];
    setDropIdxs(p=>{
      if(p.includes(idx))return p.filter(i=>i!==idx);
      if(p.length>0&&hand[p[0]]?.rank!==hand[idx]?.rank){setMsg("Same rank only for multi-drop!");return p;}
      return[...p,idx];
    });
  }

  function doSwap(){
    if(!drawFrom||!dropIdxs.length)return;
    const hand=handsRef.current[YOU];if(!hand)return;
    const s=stockRef.current,p=pileRef.current;
    const dropping=dropIdxs.map(i=>hand[i]);
    let drew,ns=[...s],np=[...p];
    if(drawFrom==="stock"){
      if(!s.length){if(p.length>1){const sh=shuffle(p.slice(0,-1));ns=sh.slice(1);np=[p[p.length-1]];drew=sh[0];}else return;}
      else{drew=s[0];ns=s.slice(1);}
    }else{
      if(!p.length)return;drew=p[p.length-1];np=p.slice(0,-1);
    }
    np=[...np,...dropping];
    const kept=hand.filter((_,i)=>!dropIdxs.includes(i));
    setStock(ns);setPile(np);setHands(prev=>({...prev,[YOU]:[...kept,drew]}));
    clearInterval(turnTimerRef.current);
    const a=activeRef.current,tidx=turnIdxRef.current;
    const next=(tidx+1)%a.length;
    SFX.swap();
    setTurnIdx(next);setDrawFrom(null);setDropIdxs([]);
    setMsg(a[next]===YOU?"Pick source · select drop · SWAP":`${a[next]}'s turn...`);
    if(a[next]===YOU){startTurnTimer();SFX.yourTurn();}
  }

  function doShow(){if(!isMyTurn)return;clearInterval(turnTimerRef.current);handleClaim(YOU,handsRef.current[YOU],wildRef.current);}

  const myHand=hands[YOU]||[];
  const pileTop=pile[pile.length-1]||null;
  const readySwap=isMyTurn&&drawFrom!==null&&dropIdxs.length>0;

  if(gameWinner)return<GameOverBanner winner={gameWinner} onPlayAgain={()=>{setGameWinner(null);onQuit();}} onQuit={onQuit}/>;
  if(roundResult)return<RoundResult round={round} roundResult={roundResult} allPlayers={allPlayers} scores={scores} scoreLimit={scoreLimit} penaltyPoints={penaltyPoints} onNext={nextRound} canNext={true} history={history}/>;
  if(newlyElim.length>0)return<EliminatedBanner name={newlyElim[0]} onClose={()=>{const nr=round+1;setNewlyElim([]);setRound(nr);deal(active.filter(n=>!eliminated.includes(n)),nr);}}/>;

  return(
    <GameShell>
      <YourTurnFlash show={isMyTurn&&timeLeft===20}/>
      <GameHeader round={round} subtitle="vs AI" isMyTurn={isMyTurn} timeLeft={timeLeft} onHistory={()=>setShowHistory(true)} onRules={()=>setShowRules(true)} onQuit={onQuit}/>
      {/* Score bar */}
      <div style={{padding:"10px 12px 2px",display:"flex",gap:6,overflowX:"auto"}}>
        {allPlayers.map(n=><ScoreChip key={n} name={n} score={scores[n]||0} limit={scoreLimit} isActive={active[turnIdx]===n} isElim={eliminated.includes(n)} isYou={n===YOU}/>)}
      </div>
      {/* Opponents */}
      <div style={{display:"flex",gap:10,justifyContent:"center",padding:"10px 12px 0",flexWrap:"wrap"}}>
        {active.filter(n=>n!==YOU).map(name=>{
          const h=hands[name]||[];
          return <OpponentSeat key={name} name={name} count={Math.max(1,h.length||5)} isCur={currentPlayer===name} isAI/>;
        })}
      </div>
      {/* Playmat */}
      <TableCenter wildCard={wildCard} stockCount={stock.length} stockTop={stock[0]} pileTop={pileTop}
        isMyTurn={isMyTurn} drawFrom={drawFrom} onStock={selStock} onPile={selPile}
        steps={[["Source",drawFrom!=null],["Drop",dropIdxs.length>0],["Swap",readySwap]]} msg={msg}/>
      {/* Your hand */}
      <HandDock myHand={myHand} wildCard={wildCard} isMyTurn={isMyTurn} dropIdxs={dropIdxs}
        onToggle={toggleDrop} onSwap={doSwap} onShow={doShow} readySwap={readySwap}
        waitingLabel={isAI(currentPlayer)?`${currentPlayer} thinking...`:"Wait..."} bubble={myChatMsg}/>

      {showRules&&<RulesModal onClose={()=>setShowRules(false)} limit={scoreLimit} penalty={penaltyPoints}/>}
      {showHistory&&<HistoryModal onClose={()=>setShowHistory(false)} history={history} allPlayers={allPlayers} scores={scores} scoreLimit={scoreLimit}/>}
      <ChatSidePanel
        open={chatOpen}
        onToggle={()=>setChatOpen(p=>!p)}
        onSend={sendLocalChat}
        chatLog={chatLog}
        myName="You"
      />
    </GameShell>
  );
}
