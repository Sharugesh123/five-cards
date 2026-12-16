
// ── Design tokens — "Royal Felt" card-room theme ──────────────────────────────
export const T = {
  bg: "transparent",                         // pages sit directly on the felt
  surface: "rgba(5,30,22,0.80)",             // dark glass panels
  surface2: "rgba(255,255,255,0.06)",
  border: "rgba(227,180,79,0.30)",           // gold hairline
  ink: "#F6EFDC",                            // warm cream text
  muted: "#93B7A5",                          // sage
  accent: "#E3B44F",                         // brass gold
  accentInk: "#2B1D04",                      // text on gold
  red: "#F0675C",
  green: "#4ADE9A",
  gold: "#E3B44F",
  suit_r: "#C41E3A",
  suit_b: "#161A22",
  paper: "#FBF6E9",                          // card stock
  shadow: "0 10px 30px rgba(0,0,0,0.38),0 2px 6px rgba(0,0,0,0.28)",
  glow_g: "0 0 0 2px #4ADE9A,0 0 22px rgba(74,222,154,.45),0 12px 24px rgba(0,0,0,.42)",
  glow_y: "0 0 0 2px #E3B44F,0 0 26px rgba(227,180,79,.55),0 14px 28px rgba(0,0,0,.48)",
  font: "'Inter',system-ui,-apple-system,'Segoe UI',sans-serif",
  display: "'Playfair Display',Georgia,'Times New Roman',serif",
  mono: "'JetBrains Mono',ui-monospace,Menlo,monospace",
};

// felt grain (tiny inline SVG noise)
const GRAIN = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

export const BASE_CSS = `
  *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;}
  html{background:var(--felt4,#041a12);}
  body{
    -webkit-user-select:none;user-select:none;touch-action:manipulation;
    font-variant-numeric:lining-nums;font-feature-settings:"lnum" 1;
    font-family:${T.font};color:${T.ink};overscroll-behavior:none;min-height:100vh;min-height:100dvh;
    background:radial-gradient(ellipse 130% 90% at 50% 22%,var(--felt1,#157352) 0%,var(--felt2,#0b4531) 38%,var(--felt3,#062a1e) 70%,var(--felt4,#031610) 100%);
    background-attachment:fixed;
  }
  body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;opacity:.10;mix-blend-mode:overlay;background-image:${GRAIN};}
  body::after{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(ellipse 85% 75% at 50% 45%,transparent 55%,rgba(0,0,0,.5) 100%);}
  button{font-family:inherit;}
  button:focus-visible,input:focus-visible{outline:2px solid ${T.accent};outline-offset:2px;}
  ::selection{background:rgba(227,180,79,.35);}
  ::-webkit-scrollbar{width:4px;height:4px;}::-webkit-scrollbar-track{background:transparent;}::-webkit-scrollbar-thumb{background:rgba(227,180,79,.35);border-radius:2px;}

  /* ── playing cards ── */
  .pcard{transform:translateY(var(--lift,0px));transition:transform .22s cubic-bezier(.22,1,.36,1),box-shadow .22s;will-change:transform;}
  .pcard.clickable{cursor:pointer;}
  .pcard.clickable:hover{transform:translateY(calc(var(--lift,0px) - 7px));}
  .pcard.clickable:active{transform:translateY(calc(var(--lift,0px) + 1px)) scale(.97);}
  .pcard-in{animation:dealIn .55s cubic-bezier(.2,.9,.25,1) backwards;animation-delay:var(--d,0s);}

  /* ── buttons ── */
  .btn{transition:transform .15s cubic-bezier(.22,1,.36,1),filter .15s,box-shadow .2s;}
  .btn:not(:disabled):hover{filter:brightness(1.08);transform:translateY(-1px);}
  .btn:not(:disabled):active{transform:translateY(1px) scale(.97);filter:brightness(.95);}

  /* ── new keyframes ── */
  @keyframes dealIn{0%{opacity:0;transform:translate(var(--fx,-70px),var(--fy,-90px)) rotate(var(--fr,-18deg)) scale(.7);}60%{opacity:1;}100%{opacity:1;transform:translateY(var(--lift,0px));}}
  @keyframes turnGlow{0%,100%{box-shadow:0 0 0 1.5px rgba(227,180,79,.9),0 0 14px rgba(227,180,79,.25);}50%{box-shadow:0 0 0 1.5px rgba(227,180,79,1),0 0 26px rgba(227,180,79,.55);}}
  @keyframes floatY{0%,100%{transform:translateY(0);}50%{transform:translateY(-6px);}}
  @keyframes goldSheen{0%{background-position:-200% 0;}100%{background-position:200% 0;}}
  @keyframes riseIn{0%{opacity:0;transform:translateY(22px) scale(.97);}100%{opacity:1;transform:none;}}
  @keyframes softPulse{0%,100%{opacity:.75;}50%{opacity:1;}}
  @keyframes pileLand{0%{transform:translateY(-26px) rotate(-6deg) scale(1.08);opacity:.2;}70%{transform:translateY(2px) rotate(1deg) scale(.99);opacity:1;}100%{transform:none;opacity:1;}}
  @keyframes badgePop{0%{transform:translateX(-50%) scale(.6);}60%{transform:translateX(-50%) scale(1.2);}100%{transform:translateX(-50%) scale(1);}}
  @keyframes stepPop{0%{transform:scale(.6);}60%{transform:scale(1.25);}100%{transform:scale(1);}}

  /* ── legacy keyframes (kept so every screen keeps animating) ── */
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
  @keyframes titleReveal{0%{opacity:0;letter-spacing:20px;filter:blur(8px);}100%{opacity:1;letter-spacing:1px;filter:blur(0);}}
  @keyframes subtitleFade{0%{opacity:0;transform:translateY(8px);}100%{opacity:1;transform:none;}}
  @keyframes btnPulse{0%,100%{box-shadow:0 8px 32px rgba(227,180,79,.5),0 0 0 0 rgba(227,180,79,.3);}50%{box-shadow:0 8px 40px rgba(227,180,79,.7),0 0 0 14px rgba(227,180,79,0);}}
  @keyframes splashFadeOut{0%{opacity:1;transform:scale(1);}100%{opacity:0;transform:scale(1.06);}}
  .fade-up{animation:fadeUp .4s cubic-bezier(.22,1,.36,1) both;}
  .pop{animation:pop .3s cubic-bezier(.22,1,.36,1) both;}
  @keyframes turnFlash{0%{opacity:0;transform:translate(-50%,-50%) scale(.7);}30%{opacity:1;transform:translate(-50%,-50%) scale(1.06);}70%{opacity:1;transform:translate(-50%,-50%) scale(1);}100%{opacity:0;transform:translate(-50%,-50%) scale(.95);}}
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
  @keyframes inputGlow{0%,100%{box-shadow:0 0 0 0 rgba(227,180,79,0);}50%{box-shadow:0 0 0 3px rgba(227,180,79,.35);}}
  @keyframes bubbleBounce{0%{transform:scale(0) translateY(10px);}55%{transform:scale(1.15) translateY(-4px);}80%{transform:scale(.95) translateY(1px);}100%{transform:scale(1) translateY(0);}}
  @keyframes bubbleFade{0%{opacity:1;transform:scale(1);}100%{opacity:0;transform:scale(.7) translateY(-12px);}}

  @media (prefers-reduced-motion: reduce){
    *,*::before,*::after{animation-duration:.01ms !important;animation-iteration-count:1 !important;transition-duration:.01ms !important;}
  }
`;

export const LAYOUT_CSS = `
  :root{--safe-t:env(safe-area-inset-top,0px);--safe-b:env(safe-area-inset-bottom,0px);--safe-l:env(safe-area-inset-left,0px);--safe-r:env(safe-area-inset-right,0px);}
  html,body,#root{height:100%;}
  input,textarea{user-select:text;-webkit-user-select:text;}
  .screen{height:100dvh;display:flex;flex-direction:column;padding:calc(10px + var(--safe-t)) calc(14px + var(--safe-r)) calc(10px + var(--safe-b)) calc(14px + var(--safe-l));overflow:hidden;}
  .scroll{overflow-y:auto;-webkit-overflow-scrolling:touch;}
  .grid-menu{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;}
  .rotate-overlay{display:none;}
  @media (orientation:portrait) and (max-width:820px){
    .game-lock .rotate-overlay{display:flex;position:fixed;inset:0;z-index:1000;background:#031610;color:#F6EFDC;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:24px;}
  }
  @media (max-height:430px){ .hide-short{display:none !important;} }
  .skip-link{position:absolute;left:-999px;top:0;background:#E3B44F;color:#2B1D04;padding:8px 12px;z-index:2000;}
  .skip-link:focus{left:8px;top:8px;}
  .sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;}
`;
