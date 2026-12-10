/* eslint-disable */
import { T } from "../theme";
import { Panel, Btn } from "../components/ui";


// Tiny floating 💬 FAB — always visible, one tap to open
// ── Modals ────────────────────────────────────────────────────────────────────
export function RulesModal({onClose,limit,penalty}){
  const rules=[["🎯 Goal",`Lowest hand total when SHOW is called. Reach ${limit} pts → eliminated. Last player wins.`],["🃏 Points","A=1 · 2–9=face value · 10/J/Q/K=10"],["🌟 Wild","One rank revealed each round — all those cards = 0 pts. Peeks sideways from the table bottom."],["↕ Turn","Tap Stock or Discard (green glow = source). Tap hand card (yellow glow = drop). Tap SWAP."],["♊ Multi-Drop","Drop multiple cards of the same rank in one move."],["📢 SHOW",`Correct → 0 pts for you; others score their totals. Wrong → +${penalty||50} pts penalty for you.`],["⏱ Timer","30s per turn. Extend by 10s or skip."]];
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.45)",backdropFilter:"blur(6px)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <Panel style={{maxWidth:440,width:"100%",maxHeight:"85vh",overflow:"hidden",display:"flex",flexDirection:"column"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"18px 20px 12px",borderBottom:"1px solid rgba(0,0,0,.06)"}}>
          <span style={{fontWeight:900,fontSize:17,letterSpacing:-.3}}>Rules</span>
          <Btn variant="ghost" small onClick={onClose}>✕</Btn>
        </div>
        <div style={{overflowY:"auto",padding:"14px 20px 20px"}}>
          {rules.map(([t,b])=><div key={t} style={{marginBottom:14}}><div style={{fontWeight:700,fontSize:12,marginBottom:3,color:T.accent}}>{t}</div><div style={{fontSize:13,color:T.muted,lineHeight:1.6}}>{b}</div></div>)}
        </div>
      </Panel>
    </div>
  );
}


export function HistoryModal({onClose,history,allPlayers,scores,scoreLimit}){
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.5)",backdropFilter:"blur(6px)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <Panel style={{maxWidth:480,width:"100%",maxHeight:"85vh",overflow:"hidden",display:"flex",flexDirection:"column"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"16px 18px 12px",borderBottom:"1px solid rgba(0,0,0,.06)"}}>
          <span style={{fontWeight:900,fontSize:16,letterSpacing:-.3}}>📜 Points History</span>
          <Btn variant="ghost" small onClick={onClose}>✕</Btn>
        </div>
        <div style={{overflowY:"auto",padding:"14px 16px 18px"}}>
          {history&&history.length>0?(
            <div style={{overflowX:"auto"}}>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:12,minWidth:260}}>
                <thead>
                  <tr style={{borderBottom:"2px solid rgba(0,0,0,.08)"}}>
                    <th style={{textAlign:"left",padding:"6px 6px",fontWeight:700,color:T.muted,fontSize:10,textTransform:"uppercase"}}>Rnd</th>
                    {allPlayers.map(n=><th key={n} style={{textAlign:"center",padding:"6px 6px",fontWeight:700,color:T.muted,fontSize:10,textTransform:"uppercase",whiteSpace:"nowrap"}}>{n}</th>)}
                    <th style={{textAlign:"center",padding:"6px 6px",fontWeight:700,color:T.muted,fontSize:10,textTransform:"uppercase"}}>🏅</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h,i)=>(
                    <tr key={i} style={{borderBottom:"1px solid rgba(0,0,0,.05)",background:i%2?"rgba(0,0,0,.02)":"transparent"}}>
                      <td style={{padding:"8px 6px",fontWeight:700,fontFamily:T.mono,color:T.muted,fontSize:11}}>R{h.round}</td>
                      {allPlayers.map(name=>{const g=h.gained?.[name]??0;return<td key={name} style={{textAlign:"center",padding:"8px 6px",fontFamily:T.mono,fontSize:12,fontWeight:g>0?700:400,color:g===0?T.green:g>50?T.red:T.gold}}>{g===0?"0 ✓":`+${g}`}</td>;})}
                      <td style={{textAlign:"center",padding:"8px 6px",fontSize:11,fontWeight:700,color:T.accent,whiteSpace:"nowrap"}}>{h.winner}</td>
                    </tr>
                  ))}
                  <tr style={{borderTop:"2px solid rgba(0,0,0,.1)",background:"rgba(37,99,235,.04)"}}>
                    <td style={{padding:"8px 6px",fontWeight:900,fontSize:12,color:T.ink}}>Total</td>
                    {allPlayers.map(name=>{const sc=scores?.[name]??0,pct=Math.min(100,(sc/scoreLimit)*100);return<td key={name} style={{textAlign:"center",padding:"8px 6px",fontFamily:T.mono,fontWeight:900,fontSize:13,color:pct>80?T.red:pct>55?T.gold:T.green}}>{sc}</td>;})}
                    <td/>
                  </tr>
                </tbody>
              </table>
            </div>
          ):(
            <div style={{textAlign:"center",padding:"32px 20px"}}>
              <div style={{fontSize:32,marginBottom:8}}>📊</div>
              <div style={{color:T.muted,fontSize:13}}>No rounds played yet</div>
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
