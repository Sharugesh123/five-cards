/* eslint-disable */
import { T } from "../theme";
import { Panel, Btn } from "../components/ui";


// Tiny floating 💬 FAB — always visible, one tap to open
// ── Modals ────────────────────────────────────────────────────────────────────
export function RulesModal({onClose,limit,penalty}){
  const rules=[
    ["Goal",`Have the lowest hand total when someone calls SHOW. Reach ${limit} pts and you are eliminated. Last player standing wins.`],
    ["Points","A = 1 · 2–9 = face value · 10, J, Q, K = 10"],
    ["Wild card","One rank is revealed on the table each round. Every card of that rank in your hand is worth 0 pts and is marked with a gold ★."],
    ["Your turn","Tap the Stock or the Discard pile (green glow = where you draw from). Tap the card(s) to drop from your hand (gold glow). Then tap Swap."],
    ["Multi-drop","You may drop several cards of the same rank in one move."],
    ["Show",`If your total is the lowest, you score 0 and the others score their totals. If not, you get +${penalty||50} pts penalty.`],
    ["Timer","20 seconds per turn. If time runs out, your turn is skipped."],
  ];
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(2,12,8,.62)",backdropFilter:"blur(6px)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <Panel style={{maxWidth:440,width:"100%",maxHeight:"85vh",overflow:"hidden",display:"flex",flexDirection:"column"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"18px 20px 12px",borderBottom:`1px solid ${T.border}`}}>
          <span style={{fontFamily:T.display,fontWeight:800,fontSize:20,color:T.accent}}>How to play</span>
          <Btn variant="ghost" small onClick={onClose}>✕</Btn>
        </div>
        <div style={{overflowY:"auto",padding:"14px 20px 20px"}}>
          {rules.map(([t,b])=><div key={t} style={{marginBottom:14}}><div style={{fontWeight:700,fontSize:11,marginBottom:4,color:T.accent,letterSpacing:1.6,textTransform:"uppercase"}}>{t}</div><div style={{fontSize:13,color:T.muted,lineHeight:1.6}}>{b}</div></div>)}
        </div>
      </Panel>
    </div>
  );
}


export function HistoryModal({onClose,history,allPlayers,scores,scoreLimit}){
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(2,12,8,.66)",backdropFilter:"blur(6px)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <Panel style={{maxWidth:480,width:"100%",maxHeight:"85vh",overflow:"hidden",display:"flex",flexDirection:"column"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"16px 18px 12px",borderBottom:`1px solid ${T.border}`}}>
          <span style={{fontFamily:T.display,fontWeight:800,fontSize:20,color:T.accent}}>Points history</span>
          <Btn variant="ghost" small onClick={onClose}>✕</Btn>
        </div>
        <div style={{overflowY:"auto",padding:"14px 16px 18px"}}>
          {history&&history.length>0?(
            <div style={{overflowX:"auto"}}>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:12,minWidth:260}}>
                <thead>
                  <tr style={{borderBottom:"2px solid rgba(255,255,255,.08)"}}>
                    <th style={{textAlign:"left",padding:"6px 6px",fontWeight:700,color:T.muted,fontSize:10,textTransform:"uppercase"}}>Rnd</th>
                    {allPlayers.map(n=><th key={n} style={{textAlign:"center",padding:"6px 6px",fontWeight:700,color:T.muted,fontSize:10,textTransform:"uppercase",whiteSpace:"nowrap"}}>{n}</th>)}
                    <th style={{textAlign:"center",padding:"6px 6px",fontWeight:700,color:T.muted,fontSize:10,textTransform:"uppercase"}}>🏅</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h,i)=>(
                    <tr key={i} style={{borderBottom:"1px solid rgba(255,255,255,.05)",background:i%2?"rgba(255,255,255,.02)":"transparent"}}>
                      <td style={{padding:"8px 6px",fontWeight:700,fontFamily:T.mono,color:T.muted,fontSize:11}}>R{h.round}</td>
                      {allPlayers.map(name=>{const g=h.gained?.[name]??0;return<td key={name} style={{textAlign:"center",padding:"8px 6px",fontFamily:T.mono,fontSize:12,fontWeight:g>0?700:400,color:g===0?T.green:g>50?T.red:T.gold}}>{g===0?"0 ✓":`+${g}`}</td>;})}
                      <td style={{textAlign:"center",padding:"8px 6px",fontSize:11,fontWeight:700,color:T.accent,whiteSpace:"nowrap"}}>{h.winner}</td>
                    </tr>
                  ))}
                  <tr style={{borderTop:"2px solid rgba(255,255,255,.1)",background:"rgba(37,99,235,.04)"}}>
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
