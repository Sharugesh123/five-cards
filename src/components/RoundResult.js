/* eslint-disable */
import { useState, useEffect } from "react";
import { T, BASE_CSS } from "../theme";
import { Panel, Btn, Card } from "../components/ui";


export function TurnGate({playerName,onReady}){
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(17,18,24,.96)",backdropFilter:"blur(12px)",zIndex:250,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:T.font}}>
      <div style={{textAlign:"center",padding:"0 32px",animation:"fadeUp .4s both"}}>
        <div style={{fontSize:56,marginBottom:16}}>🃏</div>
        <div style={{fontWeight:900,fontSize:28,color:"#fff",marginBottom:6,letterSpacing:-.5}}>{playerName}'s Turn</div>
        <div style={{color:"rgba(255,255,255,.5)",fontSize:14,marginBottom:32}}>Hand the device to <strong style={{color:"rgba(255,255,255,.8)"}}>{playerName}</strong></div>
        <Btn onClick={onReady} style={{fontSize:15,padding:"13px 36px"}}>I'm Ready →</Btn>
      </div>
    </div>
  );
}


// ── Round Result ──────────────────────────────────────────────────────────────
export function RoundResult({round,roundResult,allPlayers,scores,scoreLimit,penaltyPoints,onNext,canNext,history}){
  const [tab,setTab]=useState("result");
  const AUTO=5;
  const [cd,setCd]=useState(AUTO);
  useEffect(()=>{
    if(!canNext)return;
    const t=setInterval(()=>setCd(p=>{if(p<=1){clearInterval(t);onNext();return 0;}return p-1;}),1000);
    return()=>clearInterval(t);
  },[canNext,onNext]);
  return(
    <div style={{minHeight:"100vh",background:T.bg,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:T.font,padding:16}}>
      <style>{BASE_CSS}</style>
      <div style={{maxWidth:480,width:"100%"}}>
        <div style={{textAlign:"center",marginBottom:14}}>
          <div style={{fontSize:36,marginBottom:4}}>{roundResult.claimerWon?"🎉":"😬"}</div>
          <div style={{fontFamily:T.display,fontWeight:900,fontSize:26,marginBottom:3,color:T.accent}}>Round {round}</div>
          <div style={{fontSize:13,color:roundResult.claimerWon?T.green:T.red,fontWeight:700}}>
            {roundResult.claimerWon?`${roundResult.claimerName} wins the round! (+0 pts) ✓`:`${roundResult.claimerName} wrong SHOW! (+${penaltyPoints} pts)`}
          </div>
        </div>
        <div style={{display:"flex",background:"rgba(0,0,0,.3)",borderRadius:12,padding:3,marginBottom:12,gap:3}}>
          {[["result","📊 This Round"],["history","📜 History"]].map(([t,label])=>(
            <button key={t} onClick={()=>setTab(t)} style={{flex:1,padding:"8px",borderRadius:8,border:"none",cursor:"pointer",fontSize:12,fontWeight:700,background:tab===t?"linear-gradient(180deg,#F2CC72,#D9A63C)":"transparent",color:tab===t?T.accentInk:T.muted,boxShadow:tab===t?"0 2px 8px rgba(0,0,0,.3)":"none",transition:"all .2s",fontFamily:T.font}}>{label}</button>
          ))}
        </div>
        {tab==="result"&&(
          <Panel style={{overflow:"hidden"}}>
            <div style={{padding:"14px 16px",borderBottom:"1px solid rgba(255,255,255,.06)"}}>
              <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:1,textTransform:"uppercase",marginBottom:10}}>Hands Revealed</div>
              {roundResult.results.map(r=>(
                <div key={r.name} style={{display:"flex",alignItems:"center",flexWrap:"nowrap",gap:3,marginBottom:8}}>
                  <span style={{fontSize:12,fontWeight:700,width:40,flexShrink:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",color:T.ink}}>{r.name}</span>
                  {r.hand.map((c,i)=><Card key={i} card={c} small/>)}
                  <span style={{fontFamily:T.mono,fontSize:11,fontWeight:700,marginLeft:3,whiteSpace:"nowrap",color:r.pts===0?T.green:r.pts<=10?T.green:T.red}}>{r.pts}pt</span>
                </div>
              ))}
            </div>
            <div style={{padding:"14px 16px"}}>
              <div style={{fontSize:10,fontWeight:700,color:T.muted,letterSpacing:1,textTransform:"uppercase",marginBottom:10}}>Scores</div>
              {allPlayers.map(name=>{
                const sc=roundResult.newScores?.[name]??scores?.[name]??0;
                // Points gained this round, from the round itself (the scores prop may already include them):
                // correct SHOW → caller 0, everyone else adds their hand total; wrong SHOW → caller adds the penalty.
                const gained=roundResult.claimerWon
                  ?(name===roundResult.claimerName?0:(roundResult.results.find(r=>r.name===name)?.pts??0))
                  :(name===roundResult.claimerName?penaltyPoints:0);
                const isElim=(roundResult.justElim||[]).includes(name);
                const pct=Math.min(100,(sc/scoreLimit)*100);
                return(
                  <div key={name} style={{marginBottom:10,opacity:isElim?.45:1}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:3}}>
                      <span style={{fontWeight:700,fontSize:13}}>{isElim?"💀 ":""}{name}{isElim&&<span style={{marginLeft:6,fontSize:9,background:T.red,color:"#fff",borderRadius:3,padding:"1px 5px",fontWeight:700}}>OUT</span>}</span>
                      <div style={{display:"flex",alignItems:"center",gap:8}}>
                        {gained>0&&<span style={{fontSize:11,color:T.red,fontWeight:700,fontFamily:T.mono}}>+{gained}</span>}
                        {gained===0&&<span style={{fontSize:11,color:T.green,fontWeight:700,fontFamily:T.mono}}>+0 ✓</span>}
                        <span style={{fontFamily:T.mono,fontSize:13,fontWeight:700,color:pct>80?T.red:T.ink}}>{sc}<span style={{fontSize:10,color:T.muted,fontWeight:400}}>/{scoreLimit}</span></span>
                      </div>
                    </div>
                    <div style={{height:5,background:"rgba(255,255,255,.06)",borderRadius:3}}><div style={{height:"100%",width:`${pct}%`,background:pct>80?T.red:pct>55?T.gold:T.green,borderRadius:3,transition:"width .6s"}}/></div>
                  </div>
                );
              })}
            </div>
          </Panel>
        )}
        {tab==="history"&&(
          <Panel style={{overflow:"hidden"}}>
            <div style={{padding:"14px 16px"}}>
              {history&&history.length>0?(
                <div style={{overflowX:"auto"}}>
                  <table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
                    <thead>
                      <tr style={{borderBottom:"2px solid rgba(255,255,255,.08)"}}>
                        <th style={{textAlign:"left",padding:"6px 4px",fontWeight:700,color:T.muted,fontSize:10,textTransform:"uppercase"}}>Rnd</th>
                        {allPlayers.map(n=><th key={n} style={{textAlign:"center",padding:"6px 4px",fontWeight:700,color:T.muted,fontSize:10,textTransform:"uppercase",whiteSpace:"nowrap"}}>{n}</th>)}
                        <th style={{textAlign:"center",padding:"6px 4px",fontWeight:700,color:T.muted,fontSize:10,textTransform:"uppercase"}}>🏅</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((h,i)=>(
                        <tr key={i} style={{borderBottom:"1px solid rgba(255,255,255,.05)"}}>
                          <td style={{padding:"6px 4px",fontWeight:700,fontFamily:T.mono,color:T.muted,fontSize:11}}>R{h.round}</td>
                          {allPlayers.map(name=>{const g=h.gained?.[name]??0;return<td key={name} style={{textAlign:"center",padding:"6px 4px",fontFamily:T.mono,fontSize:12,fontWeight:g>0?700:400,color:g===0?T.green:g>50?T.red:T.gold}}>{g===0?"0 ✓":`+${g}`}</td>;})}
                          <td style={{textAlign:"center",padding:"6px 4px",fontSize:11,fontWeight:700,color:T.accent,whiteSpace:"nowrap"}}>{h.winner}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ):<div style={{textAlign:"center",padding:"24px 0",color:T.muted,fontSize:13}}>No history yet</div>}
            </div>
          </Panel>
        )}
        <div style={{marginTop:16,textAlign:"center"}}>
          {canNext?(
            <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8}}>
              <div style={{position:"relative",width:72,height:72}}>
                <svg width={72} height={72} style={{transform:"rotate(-90deg)",position:"absolute",inset:0}}>
                  <circle cx={36} cy={36} r={30} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth={5}/>
                  <circle cx={36} cy={36} r={30} fill="none" stroke={T.accent} strokeWidth={5} strokeDasharray={2*Math.PI*30} strokeDashoffset={2*Math.PI*30*(1-cd/AUTO)} style={{transition:"stroke-dashoffset 1s linear"}}/>
                </svg>
                <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,fontWeight:900,color:T.accent,fontFamily:T.mono}}>{cd}</div>
              </div>
              <div style={{fontSize:12,color:T.muted,fontWeight:500}}>Next round starting...</div>
            </div>
          ):<div style={{fontSize:12,color:T.muted,fontStyle:"italic",padding:"12px 0"}}>⏳ Waiting for host...</div>}
        </div>
      </div>
    </div>
  );
}
