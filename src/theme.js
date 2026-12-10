/* eslint-disable */


// ── Design tokens ─────────────────────────────────────────────────────────────
export const T={bg:"#F4F5F7",surface:"rgba(255,255,255,0.72)",border:"rgba(255,255,255,0.9)",ink:"#111218",muted:"#6B7280",accent:"#2563EB",red:"#EF4444",green:"#10B981",gold:"#F59E0B",suit_r:"#E11D48",suit_b:"#1E3A8A",shadow:"0 8px 32px rgba(0,0,0,0.10),0 1.5px 4px rgba(0,0,0,0.06)",glow_g:"0 0 0 2.5px #10B981,0 8px 24px rgba(16,185,129,0.25)",glow_y:"0 0 0 2.5px #F59E0B,0 8px 24px rgba(245,158,11,0.25)",font:"'DM Sans',system-ui,sans-serif",mono:"'DM Mono',monospace"};


export const BASE_CSS=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,500;0,9..40,700;0,9..40,900;1,9..40,400&family=DM+Mono:wght@400;500&display=swap');
  *{box-sizing:border-box;margin:0;padding:0;}
  body{background:#F4F5F7;font-family:'DM Sans',system-ui,sans-serif;color:#111218;overscroll-behavior:none;}
  ::-webkit-scrollbar{width:4px;}::-webkit-scrollbar-track{background:transparent;}::-webkit-scrollbar-thumb{background:#ddd;border-radius:2px;}
  @keyframes fadeUp{from{opacity:0;transform:translateY(16px);}to{opacity:1;transform:none;}}
  @keyframes pop{0%{transform:scale(.85);}60%{transform:scale(1.06);}100%{transform:none;}}
  @keyframes pulse{0%,100%{opacity:1;}50%{opacity:.5;}}
  @keyframes bubbleIn{0%{opacity:0;transform:scale(.45) translateY(14px);}55%{transform:scale(1.12) translateY(-3px);}100%{opacity:1;transform:scale(1) translateY(0);}}
  @keyframes bubbleOut{0%{opacity:1;transform:scale(1);}100%{opacity:0;transform:scale(.65) translateY(-16px);}}
  @keyframes chatSlide{from{opacity:0;transform:translateY(100%);}to{opacity:1;transform:translateY(0);}}
  @keyframes splashBg{0%{opacity:0;}100%{opacity:1;}}
  @keyframes logoFloat{0%{transform:translateY(0px) rotate(-2deg);}50%{transform:translateY(-12px) rotate(2deg);}100%{transform:translateY(0px) rotate(-2deg);}}
  @keyframes cardFlyIn{0%{opacity:0;transform:var(--from);}70%{opacity:1;}100%{opacity:1;transform:translateY(0) rotate(var(--rot)) scale(1);}}
  @keyframes shimmer{0%{background-position:200% center;}100%{background-position:-200% center;}}
  @keyframes particlePop{0%{opacity:1;transform:translate(0,0) scale(1);}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(0);}}
  @keyframes suitSpin{0%{transform:rotate(0deg) scale(0);opacity:0;}40%{opacity:1;}100%{transform:rotate(360deg) scale(1);opacity:1;}}
  @keyframes titleReveal{0%{opacity:0;letter-spacing:20px;filter:blur(8px);}100%{opacity:1;letter-spacing:-3px;filter:blur(0);}}
  @keyframes subtitleFade{0%{opacity:0;transform:translateY(8px);}100%{opacity:1;transform:none;}}
  @keyframes btnPulse{0%,100%{box-shadow:0 8px 32px rgba(37,99,235,.5),0 0 0 0 rgba(37,99,235,.3);}50%{box-shadow:0 8px 40px rgba(37,99,235,.7),0 0 0 14px rgba(37,99,235,0);}}
  @keyframes splashFadeOut{0%{opacity:1;transform:scale(1);}100%{opacity:0;transform:scale(1.06);}}
  .fade-up{animation:fadeUp .4s cubic-bezier(.22,1,.36,1) both;}
  .pop{animation:pop .3s cubic-bezier(.22,1,.36,1) both;}
  @keyframes turnFlash{0%{opacity:0;transform:translate(-50%,-50%) scale(.7);}30%{opacity:1;transform:translate(-50%,-50%) scale(1.06);}70%{opacity:1;transform:translate(-50%,-50%) scale(1);}100%{opacity:0;transform:translate(-50%,-50%) scale(.95);}}
  /* bubble animations now handled inline via bubbleBounce/bubbleFade */
  @keyframes confettiFall{0%{transform:translateY(-20px) rotate(0deg) scale(1);opacity:1;}100%{transform:translateY(110vh) rotate(720deg) scale(.5);opacity:0;}}
  @keyframes trophyBounce{0%{transform:scale(0) rotate(-20deg);}50%{transform:scale(1.2) rotate(8deg);}70%{transform:scale(.92) rotate(-4deg);}100%{transform:scale(1) rotate(0deg);}}
  @keyframes winnerNameSlide{0%{opacity:0;transform:translateY(30px) scale(.8);}60%{transform:translateY(-6px) scale(1.04);}100%{opacity:1;transform:translateY(0) scale(1);}}
  @keyframes crownFloat{0%,100%{transform:translateY(0) rotate(-6deg);}50%{transform:translateY(-10px) rotate(6deg);}}
  @keyframes starBurst{0%{opacity:0;transform:translate(-50%,-50%) scale(0) rotate(0deg);}50%{opacity:1;}100%{opacity:0;transform:translate(var(--sx),var(--sy)) scale(1.5) rotate(180deg);}}
  @keyframes msgFadeIn{0%{opacity:0;transform:translateY(12px);}100%{opacity:1;transform:none;}}
  @keyframes shimmerText{0%{background-position:200% center;}100%{background-position:-200% center;}}
  @keyframes ringPulse{0%{transform:scale(.95);opacity:.6;}50%{transform:scale(1.05);opacity:1;}100%{transform:scale(.95);opacity:.6;}}
  @keyframes skullDrop{0%{transform:translateY(-60px) rotate(-20deg) scale(.4);opacity:0;}55%{transform:translateY(8px) rotate(8deg) scale(1.15);}75%{transform:translateY(-4px) rotate(-4deg) scale(.95);}100%{transform:translateY(0) rotate(0deg) scale(1);opacity:1;}}
  @keyframes shakeX{0%,100%{transform:translateX(0);}15%{transform:translateX(-10px);}30%{transform:translateX(10px);}45%{transform:translateX(-8px);}60%{transform:translateX(8px);}75%{transform:translateX(-5px);}90%{transform:translateX(5px);}}
  @keyframes loserBg{0%{opacity:0;}100%{opacity:1;}}
  @keyframes loserCard{0%{opacity:0;transform:scale(.7) translateY(40px);}60%{transform:scale(1.03) translateY(-6px);}100%{opacity:1;transform:scale(1) translateY(0);}}
  @keyframes glitchText{0%,100%{clip-path:inset(0 0 0 0);}20%{clip-path:inset(10% 0 60% 0);transform:translateX(-4px);}40%{clip-path:inset(40% 0 20% 0);transform:translateX(4px);}60%{clip-path:inset(70% 0 5% 0);transform:translateX(-2px);}80%{clip-path:inset(20% 0 70% 0);transform:translateX(2px);}}
  @keyframes cryFloat{0%,100%{transform:translateY(0) scale(1);}50%{transform:translateY(-8px) scale(1.1);}}
  @keyframes slideInLeft{from{transform:translateX(-100%);opacity:0;}to{transform:translateX(0);opacity:1;}}
  @keyframes slideOutLeft{from{transform:translateX(0);opacity:1;}to{transform:translateX(-100%);opacity:0;}}
  @keyframes msgAppear{0%{opacity:0;transform:translateX(-16px) scale(.92);}100%{opacity:1;transform:none;}}
  @keyframes tabPulse{0%,100%{transform:translateX(0) scaleY(1);}50%{transform:translateX(2px) scaleY(1.04);}}
  @keyframes emojiPop{0%{transform:scale(0) rotate(-30deg);opacity:0;}60%{transform:scale(1.3) rotate(6deg);}100%{transform:scale(1) rotate(0deg);opacity:1;}}
  @keyframes chipSlide{0%{opacity:0;transform:translateX(20px);}100%{opacity:1;transform:none;}}
  @keyframes trayUp{0%{opacity:0;transform:translateY(100%);}100%{opacity:1;transform:translateY(0);}}
  @keyframes inputGlow{0%,100%{box-shadow:0 0 0 0 rgba(37,99,235,0);}50%{box-shadow:0 0 0 3px rgba(37,99,235,.35);}}
  @keyframes bubbleBounce{0%{transform:scale(0) translateY(10px);}55%{transform:scale(1.15) translateY(-4px);}80%{transform:scale(.95) translateY(1px);}100%{transform:scale(1) translateY(0);}}
  @keyframes bubbleFade{0%{opacity:1;transform:scale(1);}100%{opacity:0;transform:scale(.7) translateY(-12px);}}
`;
