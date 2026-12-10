/* eslint-disable */
import { useState, useEffect, useRef, useCallback } from "react";
import { vibrate } from "../utils/device";
import { SFX } from "../audio/sfx";
import { T, BASE_CSS } from "../theme";
import { makeDeck, shuffle, cardPts, handTotal } from "../game/deck";
import { MuteBtn, Btn, ScoreChip, TimerRing, Card, FanCards } from "../components/ui";
import { ChatBubble, ChatSidePanel } from "../components/chat";
import { RulesModal, HistoryModal } from "../components/modals";
import { EliminatedBanner, GameOverBanner } from "../components/banners";
import { RoundResult } from "../components/RoundResult";


// ── AI Game Screen ────────────────────────────────────────────────────────────
export function AIGameScreen({players,scoreLimit,penaltyPoints,onQuit,difficulty="normal",onResult}){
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
  useEffect(()=>{SFX.startMusic();SFX.deal();deal();return()=>SFX.stopMusic();},[]);// eslint-disable-line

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
      if(handTotal(hand,wc)<=(difficulty==="easy"?5:difficulty==="hard"?Math.max(4,12-hand.length):10)){handleClaim(currentPlayer,hand,wc);return;}
      // Pick draw source
      const topCard=p[p.length-1];
      const useTop=topCard&&cardPts(topCard,wc)<Math.max(...hand.map(c=>cardPts(c,wc)))&&(difficulty!=="easy"||Math.random()>.35);
      // Find worst group to drop
      const groups={};hand.forEach(c=>{(groups[c.rank]=groups[c.rank]||[]).push(c);});
      let bg=null,bp=-1;
      for(const g of Object.values(groups)){const gp=g.reduce((sum,c)=>sum+cardPts(c,wc),0);if(gp>bp){bp=gp;bg=g;}}
      if(difficulty==="easy"&&Math.random()<.3)bg=Object.values(groups)[Math.floor(Math.random()*Object.keys(groups).length)];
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
      setStock(ns);setPile(np);setHands(prev=>({...prev,[currentPlayer]:nh}));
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
    SFX.deal();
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

  const recordedResult=useRef(false);
  useEffect(()=>{if(gameWinner&&!recordedResult.current){recordedResult.current=true;onResult?.(gameWinner===YOU);}},[gameWinner]);
  if(gameWinner)return<GameOverBanner winner={gameWinner} onPlayAgain={()=>{setGameWinner(null);onQuit();}} onQuit={onQuit}/>;
  if(roundResult)return<RoundResult round={round} roundResult={roundResult} allPlayers={allPlayers} scores={scores} scoreLimit={scoreLimit} penaltyPoints={penaltyPoints} onNext={nextRound} canNext={true} history={history}/>;
  if(newlyElim.length>0)return<EliminatedBanner name={newlyElim[0]} onClose={()=>{const nr=round+1;setNewlyElim([]);setRound(nr);deal(active.filter(n=>!eliminated.includes(n)),nr);}}/>;

  return(
    <div className="classic-game" style={{minHeight:"100vh",background:T.bg,fontFamily:T.font,display:"flex",flexDirection:"column"}}>
      <style>{BASE_CSS}</style>
      {/* Header */}
      <div className="game-header" style={{background:T.surface,backdropFilter:"blur(16px)",borderBottom:"1px solid rgba(0,0,0,.07)",padding:"10px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",position:"sticky",top:0,zIndex:10}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontWeight:900,fontSize:16,letterSpacing:-.3}}>5 CARDS</span>
          <span style={{fontSize:11,color:T.muted,background:"rgba(0,0,0,.06)",borderRadius:20,padding:"2px 8px"}}>Round {round} · 🤖</span>
        </div>
        <div style={{display:"flex",gap:7,alignItems:"center"}}>
          {isMyTurn&&<TimerRing timeLeft={timeLeft}/>}
          <MuteBtn/>
          <Btn small variant="ghost" onClick={()=>setShowHistory(true)}>📜</Btn>
          <Btn small variant="ghost" onClick={()=>setShowRules(true)}>Rules</Btn>
          <Btn small variant="outline" onClick={onQuit}>Exit</Btn>
        </div>
      </div>
      {/* Score bar */}
      <div className="game-scores" style={{padding:"8px 12px",display:"flex",gap:6,overflowX:"auto"}}>
        {allPlayers.map(n=><ScoreChip key={n} name={n} score={scores[n]||0} limit={scoreLimit} isActive={active[turnIdx]===n} isElim={eliminated.includes(n)} isYou={n===YOU}/>)}
      </div>
      {/* ── Opponents row — horizontal across top ── */}
      <div className="game-opponents" style={{display:"flex",gap:8,justifyContent:"center",padding:"4px 12px 0",flexWrap:"wrap"}}>
        {active.filter(n=>n!==YOU).map(name=>{
          const h=hands[name]||[],isCur=currentPlayer===name;
          return(
            <div key={name} style={{background:isCur?"rgba(37,99,235,.08)":T.surface,backdropFilter:"blur(12px)",border:isCur?`1.5px solid ${T.accent}`:"1.5px solid rgba(0,0,0,.06)",borderRadius:12,padding:"7px 12px",textAlign:"center",boxShadow:T.shadow,minWidth:90}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:5,marginBottom:5}}>
                <span style={{fontSize:11}}>🤖</span>
                <span style={{fontWeight:700,fontSize:11,color:isCur?T.accent:T.ink,maxWidth:72,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{name}</span>
                {isCur&&<span style={{fontSize:9,color:T.accent,fontWeight:700,animation:"pulse 1s infinite"}}>▶</span>}
              </div>
              <FanCards count={Math.max(1,h.length||5)}/>
            </div>
          );
        })}
      </div>

      {/* ── Table: Wild + Stock + Discard — centred ── */}
      <div className="game-table" style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8,padding:"10px 12px"}}>
        {wildCard&&(
          <div style={{display:"inline-flex",alignItems:"center",gap:8,background:"rgba(245,158,11,.1)",border:"1px solid rgba(245,158,11,.3)",borderRadius:20,padding:"4px 14px"}}>
            <span style={{fontSize:14}}>🌟</span>
            <span style={{fontSize:12,fontWeight:700,color:T.gold}}>Wild · {wildCard.rank}s = 0 pts</span>
            <Card card={wildCard} small/>
          </div>
        )}
        <div style={{display:"flex",gap:28,alignItems:"flex-end",justifyContent:"center"}}>
          <div style={{textAlign:"center"}}>
            <div style={{fontSize:9,fontWeight:600,color:T.muted,marginBottom:5,textTransform:"uppercase",letterSpacing:.5}}>Stock ({stock.length})</div>
            {stock.length>0
              ?<Card card={stock[0]} faceDown glowGreen={isMyTurn&&drawFrom==="stock"} onClick={isMyTurn?selStock:undefined} badge={drawFrom==="stock"?"✓ Source":null}/>
              :<div style={{width:64,height:92,borderRadius:10,border:"2px dashed rgba(0,0,0,.1)"}}/>
            }
          </div>
          <div style={{textAlign:"center"}}>
            <div style={{fontSize:9,fontWeight:600,color:T.muted,marginBottom:5,textTransform:"uppercase",letterSpacing:.5}}>Discard</div>
            {pileTop
              ?<Card card={pileTop} glowGreen={isMyTurn&&drawFrom==="pile"} onClick={isMyTurn?selPile:undefined} badge={drawFrom==="pile"?"✓ Source":null}/>
              :<div style={{width:64,height:92,borderRadius:10,border:"2px dashed rgba(0,0,0,.1)"}}/>
            }
          </div>
        </div>
        {isMyTurn&&(
          <div style={{display:"flex",gap:5,alignItems:"center",background:"rgba(0,0,0,.04)",borderRadius:20,padding:"5px 14px"}}>
            {[["Source",drawFrom!=null],["Drop",dropIdxs.length>0],["Swap",readySwap]].map(([label,done],i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:3}}>
                <div style={{width:18,height:18,borderRadius:"50%",background:done?T.green:"rgba(0,0,0,.08)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,color:done?"#fff":T.muted,fontWeight:700,transition:"all .2s"}}>{done?"✓":i+1}</div>
                <span style={{fontSize:10,color:done?T.green:T.muted,fontWeight:done?700:400}}>{label}</span>
                {i<2&&<span style={{color:"rgba(0,0,0,.12)",fontSize:10}}>›</span>}
              </div>
            ))}
          </div>
        )}
        <div style={{fontSize:12,color:isMyTurn?T.accent:T.muted,fontWeight:isMyTurn?600:400,textAlign:"center",fontStyle:isMyTurn?"normal":"italic"}}>{msg}</div>
      </div>

      {/* ── My hand — pinned at bottom, no overflow ── */}
      <div className="game-hand" style={{position:"relative",background:T.surface,backdropFilter:"blur(16px)",borderTop:"1px solid rgba(0,0,0,.07)",padding:"10px 14px 14px",marginTop:"auto"}}>
        {myChatMsg&&(
          <div style={{position:"absolute",bottom:"100%",right:12,marginBottom:6,zIndex:20}}>
            <ChatBubble msg={myChatMsg.text} isMe={true} dying={myChatMsg.dying}/>
          </div>
        )}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <span style={{fontWeight:800,fontSize:13}}>You</span>
            <span style={{fontSize:11,fontFamily:T.mono,background:"rgba(0,0,0,.06)",borderRadius:6,padding:"2px 7px",color:T.ink}}>{handTotal(myHand,wildCard)} pts</span>
          </div>
          {isMyTurn
            ?<div style={{display:"flex",gap:7}}>
                <Btn small variant="green" onClick={doSwap} disabled={!readySwap}>⇄ SWAP</Btn>
                <Btn small variant="danger" onClick={doShow}>📢 SHOW</Btn>
              </div>
            :<span style={{fontSize:11,color:T.muted,fontStyle:"italic"}}>{isAI(currentPlayer)?`${currentPlayer} thinking...`:"Wait..."}</span>
          }
        </div>
        <div style={{display:"flex",gap:7,justifyContent:"safe center",flexWrap:"nowrap",overflowX:"auto",paddingTop:22,paddingBottom:8}}>
          {myHand.map((card,idx)=>(
            <Card key={card.id} card={card} selected={dropIdxs.includes(idx)} onClick={isMyTurn?()=>toggleDrop(idx):undefined} badge={dropIdxs.includes(idx)?"Drop":null}/>
          ))}
        </div>
      </div>

      {showRules&&<RulesModal onClose={()=>setShowRules(false)} limit={scoreLimit} penalty={penaltyPoints}/>}
      {showHistory&&<HistoryModal onClose={()=>setShowHistory(false)} history={history} allPlayers={allPlayers} scores={scores} scoreLimit={scoreLimit}/>}
      <ChatSidePanel
        open={chatOpen}
        onToggle={()=>setChatOpen(p=>!p)}
        onSend={sendLocalChat}
        chatLog={chatLog}
        myName="You"
      />
    </div>
  );
}
