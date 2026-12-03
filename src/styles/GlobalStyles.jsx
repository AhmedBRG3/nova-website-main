// ─────────────────────────────────────────
//  GlobalStyles
//  Every CSS var, class, and keyframe
//  animation the components rely on lives
//  here as one injected <style> block —
//  including the black / red / cream palette
//  and the realistic YBE scene animations (barrier
//  bounce physics, headlight cones, exhaust
//  puffs, product turntable spin, sweeping
//  spotlights, screen shine sweeps, car creep,
//  hover-intensify).
//
//  Render <GlobalStyles /> once, near the
//  top of <App />.
// ─────────────────────────────────────────
export default function GlobalStyles() {
  return (
    <style>{`
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{
  --void:#060504;--deep:#0C0907;--card:#16110C;
  /* Type: Newsreader (editorial serif) for headlines, Inter for text and for the small
     tracked capitals (labels, buttons, menu). Change a font here and it changes everywhere. */
  --serif:'Newsreader','Iowan Old Style','Palatino Linotype',Georgia,serif;
  --sans:'Inter',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;
  --label:'Inter',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;
  --pulse:#EC2027;--hot:#FF3B41;--ember:#FF6B4A;
  --silver:#B8AC8C;--mist:#E8DCC0;--light:#F3EAD3;
  --cream:#F3EAD3;--gold:#E8C77E;--ink-rgb:243,234,211;
  --e:cubic-bezier(.16,1,.3,1);
  --e2:cubic-bezier(.83,0,.17,1);
}
html{scroll-behavior:auto}
body{font-family:var(--sans);font-feature-settings:'cv11','ss03';-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;background:var(--void);color:var(--light);overflow-x:hidden;cursor:none}
::selection{background:rgba(236,32,39,.35);color:#F3EAD3}

/* ═══ ACCESSIBILITY ═══
   The custom cursor replaces the native pointer, so keyboard users need
   their own clear, on-brand focus indicator — :focus-visible keeps it from
   showing on mouse clicks, matching the site's no-visible-focus-ring feel
   for pointer users while still being fully keyboard-navigable. */
a:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible,[tabindex]:focus-visible{
  outline:2px solid var(--hot);outline-offset:3px;border-radius:4px;
}
.skip-link{position:fixed;top:-100px;left:1rem;z-index:2000;background:var(--pulse);color:#F3EAD3;padding:.75rem 1.25rem;border-radius:8px;text-decoration:none;font-size:.85rem;font-weight:500;transition:top .25s var(--e)}
.skip-link:focus{top:1rem}

/* ═══ LIGHT SECTIONS ═══
   Alternates every other section to a light theme by re-scoping
   the same shared vars/rgba-overlays components already use — the
   red/orange brand accents stay constant across both themes. */
.light-section{
  --void:#0A0806;--deep:#100C09;--card:#1A140E;
  --silver:#B8AC8C;--mist:#E8DCC0;--light:#F3EAD3;
  --ink-rgb:243,234,211;
  background:var(--void);color:var(--light);
}

/* ═══ PRELOADER ═══
   Film-leader countdown. The screen is two black halves behind the
   content; on .done they part vertically like a curtain. */
#preloader{position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;transition:opacity .01s linear 1.25s}
#preloader::before,#preloader::after{content:'';position:absolute;left:0;right:0;height:50.5%;background:#030202;z-index:-1;transition:transform 1.15s var(--e2)}
#preloader::before{top:0;border-bottom:1px solid rgba(236,32,39,.5)}
#preloader::after{bottom:0}
#preloader.done{opacity:0;pointer-events:none}
#preloader.done::before{transform:translateY(-100%)}
#preloader.done::after{transform:translateY(100%)}
#preloader>*{transition:opacity .45s ease,transform .6s var(--e)}
#preloader.done>*{opacity:0!important;transform:scale(.94)}
.pre-top{position:absolute;top:2.2rem;left:0;right:0;text-align:center;font-family:var(--label);font-size:10px;letter-spacing:.5em;text-transform:uppercase;color:rgba(243,234,211,.35);opacity:0;animation:preIn .8s var(--e) .1s forwards}
.pre-logo{opacity:0;animation:preIn .8s var(--e) .1s forwards}
.pre-reel{position:relative;width:160px;height:160px;display:flex;align-items:center;justify-content:center;opacity:0;animation:preIn .8s var(--e) .25s forwards}
.pre-reel-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.pre-ring-bg{fill:none;stroke:rgba(243,234,211,.12);stroke-width:1}
.pre-ring{fill:none;stroke:var(--pulse);stroke-width:1.6;stroke-linecap:round;transition:stroke-dashoffset .25s ease;filter:drop-shadow(0 0 6px rgba(236,32,39,.6))}
.pre-cross{stroke:rgba(243,234,211,.16);stroke-width:.6}
.pre-count-wrap{display:flex;align-items:baseline;gap:3px;position:relative}
#preCount{font-family:var(--serif);font-size:48px;font-weight:400;color:#F3EAD3;line-height:1;font-variant-numeric:tabular-nums}
.pre-pct{font-family:var(--label);font-size:13px;color:var(--pulse)}
.pre-tag{position:absolute;bottom:2.2rem;left:0;right:0;text-align:center;font-family:var(--label);font-size:10px;letter-spacing:.5em;text-transform:uppercase;color:rgba(243,234,211,.3);opacity:0;animation:preIn .8s var(--e) .45s forwards}
@keyframes preIn{to{opacity:1}}

/* ═══ GRAIN ═══ */
#grain{position:fixed;inset:-100px;z-index:900;pointer-events:none;opacity:.045;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 300 300' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");animation:grain 7s steps(8) infinite}
@keyframes grain{0%,100%{transform:translate(0,0)}12%{transform:translate(-3%,2%)}25%{transform:translate(2%,-4%)}37%{transform:translate(-4%,-1%)}50%{transform:translate(3%,3%)}62%{transform:translate(-2%,4%)}75%{transform:translate(4%,-2%)}87%{transform:translate(-3%,-3%)}}

/* ═══ CURSOR ═══ */
#cur{position:fixed;width:9px;height:9px;background:#F3EAD3;border-radius:50%;pointer-events:none;z-index:9999;transform:translate(-50%,-50%);mix-blend-mode:difference;transition:width .35s var(--e),height .35s var(--e),opacity .35s}
#cur-ring{position:fixed;width:42px;height:42px;border:1px solid rgba(243,234,211,.35);border-radius:50%;pointer-events:none;z-index:9998;transform:translate(-50%,-50%);transition:width .3s var(--e),height .3s var(--e),border-color .3s,background .3s;mix-blend-mode:difference;display:flex;align-items:center;justify-content:center}
#cur-label{font-size:9px;letter-spacing:.2em;color:#F3EAD3;opacity:0;transition:opacity .3s;text-transform:uppercase;font-weight:500}
body.hov #cur{width:44px;height:44px;opacity:.14}
body.hov #cur-ring{width:56px;height:56px;border-color:rgba(243,234,211,.85)}
body.cur-view #cur{opacity:0}
body.cur-view #cur-ring{width:76px;height:76px;background:rgba(236,32,39,.9);border-color:transparent;mix-blend-mode:normal}
body.cur-view #cur-label{opacity:1}

/* ═══ PROGRESS ═══ */
#pbar{position:fixed;top:0;left:0;right:0;height:2px;z-index:950;background:rgba(243,234,211,.04)}
#pbar-fill{height:100%;width:0;background:linear-gradient(90deg,var(--pulse),var(--hot),var(--ember));transform-origin:left;box-shadow:0 0 12px rgba(236,32,39,.5)}

/* ═══ NAV ═══ */
/* Scoped to .site-nav (not the bare nav element) so other <nav> landmarks
   (page links, related pages) stay in normal flow instead of becoming a
   second fixed bar over the menu. */
.site-nav{position:fixed;top:0;left:0;right:0;z-index:800;padding:1.4rem 3rem;display:flex;align-items:center;justify-content:space-between;transition:background .6s,backdrop-filter .6s,padding .6s;opacity:0;transform:translateY(-16px)}
body.loaded .site-nav{opacity:1;transform:none;transition:opacity .9s var(--e) .9s,transform .9s var(--e) .9s,background .6s,padding .6s}
.site-nav.sc{background:rgba(10,8,8,.82);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);padding:1rem 3rem;border-bottom:.5px solid rgba(243,234,211,.05)}
.nav-logo{display:flex;align-items:center;text-decoration:none}
.nav-links{display:flex;gap:2.5rem;list-style:none}
.nav-links a{color:var(--silver);text-decoration:none;font-size:.76rem;letter-spacing:.12em;text-transform:uppercase;transition:color .3s;position:relative;padding:4px 0}
.nav-links a::after{content:'';position:absolute;bottom:0;left:0;width:100%;height:1px;background:var(--hot);transform:scaleX(0);transform-origin:right;transition:transform .45s var(--e)}
.nav-links a:hover{color:#F3EAD3}
.nav-links a:hover::after{transform:scaleX(1);transform-origin:left}
.nav-links a[aria-current=page],.nav-links a[aria-current=true]{color:#F3EAD3}
.nav-links a[aria-current=page]::after,.nav-links a[aria-current=true]::after{transform:scaleX(1)}
.nav-mobile a[aria-current=page],.nav-mobile a[aria-current=true]{color:var(--hot)}
.nav-cta{padding:.55rem 1.6rem;border:1px solid rgba(243,234,211,.2);border-radius:50px;color:#F3EAD3;text-decoration:none;font-size:.76rem;letter-spacing:.08em;transition:background .35s,border-color .35s,box-shadow .35s;display:inline-block}
.nav-cta:hover{background:var(--pulse);border-color:var(--pulse);box-shadow:0 0 24px rgba(236,32,39,.4)}
.nav-toggle{display:none;flex-direction:column;justify-content:center;gap:5px;width:36px;height:36px;background:none;border:none;padding:0;cursor:pointer;z-index:820}
.nav-toggle span{display:block;width:100%;height:1.5px;background:#F3EAD3;border-radius:2px;transition:transform .35s var(--e),opacity .35s var(--e)}
.nav-toggle.open span:nth-child(1){transform:translateY(6.5px) rotate(45deg)}
.nav-toggle.open span:nth-child(2){opacity:0}
.nav-toggle.open span:nth-child(3){transform:translateY(-6.5px) rotate(-45deg)}
.nav-mobile{position:fixed;inset:0;background:rgba(10,8,8,.97);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);z-index:790;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.75rem;opacity:0;visibility:hidden;transform:translateY(-12px);transition:opacity .4s var(--e),transform .4s var(--e),visibility 0s linear .4s}
.nav-mobile.open{opacity:1;visibility:visible;transform:none;transition:opacity .4s var(--e),transform .4s var(--e)}
.nav-mobile ul{list-style:none;display:flex;flex-direction:column;align-items:center;gap:2rem}
.nav-mobile a{color:#F3EAD3;text-decoration:none;font-family:var(--serif);font-size:1.9rem;font-weight:400}
.nav-mobile-cta{padding:.85rem 2.2rem;background:var(--pulse);color:#F3EAD3;border-radius:50px;text-decoration:none;font-size:.85rem;letter-spacing:.06em}
body.nav-open{overflow:hidden}

/* ═══ HERO ═══ */
#hero{position:relative;height:100vh;display:flex;align-items:center;justify-content:center;overflow:hidden}
#three-canvas{position:absolute;inset:0;z-index:0;pointer-events:none}
.hero-vignette{position:absolute;inset:0;z-index:1;background:radial-gradient(ellipse 70% 60% at 50% 45%,transparent 40%,rgba(10,8,8,.7) 100%);pointer-events:none}
.hero-content{position:relative;z-index:2;text-align:center;max-width:1100px;padding:0 2rem;will-change:transform,opacity}
.hero-eyebrow{font-size:.66rem;letter-spacing:.45em;text-transform:uppercase;color:var(--hot);margin-bottom:1.6rem;opacity:0;transform:translateY(14px)}
body.loaded .hero-eyebrow{opacity:1;transform:none;transition:opacity 1s var(--e) 1s,transform 1s var(--e) 1s}
.hero-title{font-family:var(--serif);font-size:clamp(3rem,7.2vw,7.6rem);font-weight:400;line-height:.98;letter-spacing:-.02em;color:#F3EAD3;perspective:600px;text-shadow:0 4px 30px rgba(0,0,0,.65),0 2px 10px rgba(0,0,0,.5)}
.hero-title .ln{display:block;overflow:hidden;padding-bottom:.06em;margin-bottom:-.06em}
.hero-title .word{display:inline-block;white-space:nowrap}
.hero-title .ch{display:inline-block;opacity:0;transform:translateY(75%) rotate(5deg);transform-origin:bottom left;transition:opacity .9s var(--e),transform .9s var(--e);will-change:transform}
body.loaded .hero-title .ch{opacity:1;transform:none}
.shimmer{font-style:italic;background:linear-gradient(110deg,var(--pulse) 20%,var(--gold) 40%,var(--hot) 55%,var(--pulse) 80%);background-size:220% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:shim 4.5s ease-in-out infinite}
.iei-big-word.shimmer{font-style:normal;font-family:var(--serif);font-weight:400;letter-spacing:-.02em}
/* Elegant accent-word treatment — layers over .shimmer so the gradient is untouched,
   just swaps the typeface for the quoted signature words across each section */
.shimmer.accent-serif{font-family:var(--serif);font-weight:300;letter-spacing:0}
@keyframes shim{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
.hero-sub{font-size:.98rem;color:var(--silver);margin-top:1.5rem;font-weight:300;letter-spacing:.04em;line-height:1.75;opacity:0;transform:translateY(16px)}
body.loaded .hero-sub{opacity:1;transform:none;transition:opacity 1s var(--e) 1.9s,transform 1s var(--e) 1.9s}
.hero-btns{display:flex;gap:1rem;justify-content:center;margin-top:2rem;opacity:0;transform:translateY(16px)}
body.loaded .hero-btns{opacity:1;transform:none;transition:opacity 1s var(--e) 2.1s,transform 1s var(--e) 2.1s}
.btn-p{padding:.9rem 2.6rem;background:var(--pulse);color:#F3EAD3;border:none;border-radius:50px;font-size:.84rem;font-weight:500;letter-spacing:.03em;cursor:none;text-decoration:none;display:inline-block;position:relative;overflow:hidden;transition:box-shadow .4s,background .4s;will-change:transform}
.btn-p::before{content:'';position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(243,234,211,.22) 50%,transparent 70%);transform:translateX(-110%);transition:transform .7s var(--e)}
.btn-p:hover{box-shadow:0 8px 40px rgba(236,32,39,.45);background:var(--hot)}
.btn-p:hover::before{transform:translateX(110%)}
.btn-g{padding:.9rem 2.6rem;background:rgba(243,234,211,.02);color:var(--mist);border:1px solid rgba(243,234,211,.18);border-radius:50px;font-size:.84rem;cursor:none;text-decoration:none;display:inline-block;transition:border-color .35s,color .35s,background .35s;will-change:transform}
.btn-g:hover{border-color:var(--hot);color:#F3EAD3;background:rgba(236,32,39,.08)}
.scroll-ind{position:absolute;bottom:2.2rem;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:.55rem;z-index:2;opacity:0}
body.loaded .scroll-ind{opacity:1;transition:opacity 1s ease 2.6s}
.scroll-ind span{font-size:.6rem;letter-spacing:.28em;text-transform:uppercase;color:var(--silver)}
.scroll-line{width:1px;height:52px;background:linear-gradient(to bottom,var(--hot),transparent);animation:sp 2.2s var(--e) infinite}
@keyframes sp{0%{transform:scaleY(0);transform-origin:top;opacity:1}45%{transform:scaleY(1);transform-origin:top}55%{transform:scaleY(1);transform-origin:bottom}100%{transform:scaleY(0);transform-origin:bottom;opacity:.6}}

/* ═══ REVEALS ═══ */
.rv{opacity:0;transform:translateY(56px);transition:opacity 1.1s var(--e),transform 1.1s var(--e)}
.rv.in{opacity:1;transform:none}
.rv-clip{clip-path:inset(0 0 100% 0);transition:clip-path 1.2s var(--e)}
.rv-clip.in{clip-path:inset(0 0 0% 0)}
.rv-scale{opacity:0;transform:scale(.92) translateY(30px);transition:opacity 1s var(--e),transform 1.2s var(--e)}
.rv-scale.in{opacity:1;transform:none}
.rv-l{opacity:0;transform:translateX(-50px);transition:opacity 1s var(--e),transform 1s var(--e)}
.rv-l.in{opacity:1;transform:none}
.rv-r{opacity:0;transform:translateX(50px);transition:opacity 1s var(--e),transform 1s var(--e)}
.rv-r.in{opacity:1;transform:none}

/* ═══ SHARED 3D BACKDROP ═══ */
.ico-bg-canvas{position:absolute;inset:0;z-index:0;opacity:.55;pointer-events:none}

/* ═══ STORY SHARED ═══ */
.story-deco{position:absolute;font-family:var(--serif);font-weight:500;color:transparent;-webkit-text-stroke:1px rgba(var(--ink-rgb),.03);user-select:none;pointer-events:none;line-height:1;top:50%;left:50%;transform:translate(-50%,-50%);will-change:transform}

#story-wrapper{overflow-x:clip}
/* ═══ IEI (block 1) ═══ */
.iei-block{position:relative;min-height:100vh;background:var(--void);display:flex;align-items:center;justify-content:center;overflow:hidden}
.iei-orb{position:absolute;border-radius:50%;filter:blur(95px);pointer-events:none;will-change:transform}
.iei-orb1{width:540px;height:540px;background:radial-gradient(circle,rgba(236,32,39,.2),transparent 70%);top:-90px;left:-110px}
.iei-orb2{width:430px;height:430px;background:radial-gradient(circle,rgba(255,107,74,.12),transparent 70%);bottom:-70px;right:-90px}
.iei-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(var(--ink-rgb),.022) 1px,transparent 1px),linear-gradient(90deg,rgba(var(--ink-rgb),.022) 1px,transparent 1px);background-size:80px 80px;mask-image:radial-gradient(ellipse 80% 80% at 50% 50%,black,transparent);-webkit-mask-image:radial-gradient(ellipse 80% 80% at 50% 50%,black,transparent)}
.iei-rule{position:absolute;left:0;right:0;height:.5px;background:linear-gradient(90deg,transparent,rgba(var(--ink-rgb),.06) 20%,rgba(var(--ink-rgb),.06) 80%,transparent)}
.iei-rule-top{top:0}.iei-rule-bot{bottom:0}
.iei-badge{position:absolute;top:36px;right:36px;z-index:3;padding:6px 16px;border:.5px solid rgba(var(--ink-rgb),.1);border-radius:50px;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:rgba(var(--ink-rgb),.3)}
.iei-content{position:relative;z-index:2;width:100%;max-width:1100px;padding:100px 40px;display:grid;grid-template-columns:1fr 1fr;gap:80px;align-items:center}
.iei-eyebrow{font-size:11px;letter-spacing:.35em;text-transform:uppercase;color:var(--pulse);margin-bottom:28px;position:relative;display:inline-block}
.iei-eyebrow::after{content:'';position:absolute;bottom:-8px;left:0;width:100%;height:1px;background:linear-gradient(90deg,var(--pulse),transparent);transform:scaleX(0);transform-origin:left;transition:transform 1s var(--e) .5s}
.rv.in .iei-eyebrow::after{transform:scaleX(1)}
.iei-word-stack{display:flex;flex-direction:column;gap:6px}
.iei-big-word{font-family:var(--serif);font-size:clamp(48px,7vw,88px);font-weight:400;line-height:1;letter-spacing:-.02em;color:var(--light);display:flex;align-items:center;gap:14px;opacity:0;transform:translateX(-44px) perspective(600px) rotateY(20deg);transition:opacity 1s var(--e),transform 1s var(--e)}
.rv.in .iei-big-word{opacity:1;transform:none}
.rv.in .iei-w1{transition-delay:.1s}.rv.in .iei-w2{transition-delay:.24s}.rv.in .iei-w3{transition-delay:.38s}
.iei-dot{width:8px;height:8px;border-radius:50%;background:var(--pulse);flex-shrink:0;opacity:.6;animation:dotPulse 2.4s ease-in-out infinite}
.iei-w2 .iei-dot{animation-delay:.4s}.iei-w3 .iei-dot{animation-delay:.8s}
@keyframes dotPulse{0%,100%{transform:scale(1);opacity:.5}50%{transform:scale(1.5);opacity:1}}
.iei-dot-white{background:var(--light)}
.iei-body{font-size:15px;line-height:1.75;color:rgba(var(--ink-rgb),.4);font-weight:300;margin-top:36px;max-width:380px}
.iei-right{display:flex;flex-direction:column;gap:14px}
.iei-card{background:rgba(var(--ink-rgb),.025);border:.5px solid rgba(var(--ink-rgb),.08);border-radius:20px;padding:26px 28px;display:flex;align-items:flex-start;gap:18px;position:relative;overflow:hidden;transition:border-color .4s,background .4s,transform .5s var(--e),box-shadow .5s;will-change:transform}
.iei-card::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,rgba(236,32,39,.5),transparent);opacity:0;transition:opacity .4s}
.iei-card:hover{border-color:rgba(236,32,39,.3);background:rgba(236,32,39,.045);transform:translateX(6px) scale(1.015);box-shadow:0 12px 40px rgba(0,0,0,.35)}
.iei-card:hover::before{opacity:1}
.iei-card-icon{width:44px;height:44px;border-radius:12px;background:rgba(236,32,39,.1);border:.5px solid rgba(236,32,39,.2);display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:background .4s,transform .4s var(--e)}
.iei-card:hover .iei-card-icon{background:rgba(236,32,39,.2);transform:rotate(-6deg) scale(1.08)}
.iei-card-icon svg{width:20px;height:20px;stroke:var(--pulse);fill:none;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.iei-card-label{font-size:10px;letter-spacing:.25em;text-transform:uppercase;color:var(--hot);opacity:.7;margin-bottom:5px}
.iei-card-title{font-family:var(--serif);font-size:22px;font-weight:400;color:var(--light);margin-bottom:7px;line-height:1.2}
.iei-card-desc{font-size:13px;color:rgba(var(--ink-rgb),.38);font-weight:300;line-height:1.6}

/* ═══ SMS (block 2) ═══ */
.sms-block{position:relative;min-height:100vh;background:var(--deep);display:flex;align-items:center;justify-content:center;overflow:hidden}
.sms-orb{position:absolute;border-radius:50%;filter:blur(105px);pointer-events:none;will-change:transform}
.sms-orb1{width:620px;height:620px;background:radial-gradient(circle,rgba(236,32,39,.13),transparent 70%);top:50%;left:-160px;transform:translateY(-50%)}
.sms-orb2{width:360px;height:360px;background:radial-gradient(circle,rgba(255,107,74,.08),transparent 70%);bottom:-90px;right:70px}
.sms-content{position:relative;z-index:2;width:100%;max-width:1100px;padding:100px 40px;display:grid;grid-template-columns:1fr 1fr;gap:80px;align-items:start}
.sms-eyebrow{font-size:11px;letter-spacing:.35em;text-transform:uppercase;color:var(--pulse);margin-bottom:32px}
.sms-headline{display:flex;flex-direction:column;gap:4px;margin-bottom:32px}
.sms-h-plain{font-family:var(--serif);font-size:clamp(42px,6.5vw,82px);font-weight:400;line-height:1;letter-spacing:-.02em;color:#F3EAD3}
.sms-h-sm{font-size:clamp(28px,4vw,52px);color:rgba(243,234,211,.4);font-style:italic}
.sms-h-italic{font-family:var(--serif);font-size:clamp(52px,8vw,100px);font-weight:500;font-style:italic;line-height:.95;letter-spacing:-.03em}
.sms-sub{font-size:15px;line-height:1.75;color:rgba(243,234,211,.42);font-weight:300;max-width:400px;margin-bottom:48px}
.sms-quote{padding-left:22px;position:relative}
.sms-quote-bar{position:absolute;left:0;top:0;bottom:0;width:2px;background:var(--pulse);border-radius:2px;transform:scaleY(0);transform-origin:top;transition:transform 1.1s var(--e) .4s;box-shadow:0 0 12px rgba(236,32,39,.5)}
.rv.in .sms-quote-bar{transform:scaleY(1)}
.sms-quote-text{font-family:var(--serif);font-style:italic;font-size:18px;color:rgba(243,234,211,.7);line-height:1.5;margin-bottom:10px}
.sms-quote-attr{font-size:11px;letter-spacing:.15em;text-transform:uppercase;color:rgba(243,234,211,.25)}
.sms-right{display:flex;flex-direction:column;padding-top:8px;position:relative}
.sms-track{position:absolute;left:21px;top:20px;bottom:20px;width:1px;background:rgba(243,234,211,.06)}
.sms-track-fill{position:absolute;left:0;top:0;width:100%;height:100%;background:linear-gradient(to bottom,var(--pulse),var(--hot));transform:scaleY(0);transform-origin:top;box-shadow:0 0 10px rgba(236,32,39,.4)}
.sms-step{display:flex;gap:20px;align-items:flex-start;padding:16px 0;position:relative;z-index:1;opacity:.28;transform:translateX(14px);transition:opacity .7s var(--e),transform .7s var(--e)}
.sms-step.on{opacity:1;transform:none}
.sms-step-num{width:42px;height:42px;border-radius:50%;border:1px solid rgba(236,32,39,.3);display:flex;align-items:center;justify-content:center;font-size:11px;letter-spacing:.1em;color:var(--hot);font-weight:500;flex-shrink:0;background:var(--deep);transition:background .5s,border-color .5s,box-shadow .5s,transform .5s var(--e)}
.sms-step.on .sms-step-num{background:rgba(236,32,39,.16);border-color:var(--pulse);box-shadow:0 0 20px rgba(236,32,39,.3);transform:scale(1.08)}
.sms-step-body{padding-top:10px;flex:1}
.sms-step-title{font-family:var(--serif);font-size:19px;font-weight:400;color:#F3EAD3;margin-bottom:7px;line-height:1.2}
.sms-step-desc{font-size:13px;color:rgba(243,234,211,.38);line-height:1.65;font-weight:300;max-width:340px}

/* ═══ FFW (block 3) ═══ */
.ffw-block{position:relative;min-height:100vh;background:var(--void);display:flex;align-items:center;justify-content:center;overflow:hidden}
.ffw-orb{position:absolute;border-radius:50%;filter:blur(105px);pointer-events:none;will-change:transform}
.ffw-orb1{width:520px;height:520px;background:radial-gradient(circle,rgba(236,32,39,.12),transparent 70%);top:10%;right:-110px}
.ffw-orb2{width:360px;height:360px;background:radial-gradient(circle,rgba(236,32,39,.08),transparent 70%);bottom:5%;left:5%}
.ffw-content{position:relative;z-index:2;width:100%;max-width:1200px;padding:80px 40px;display:flex;flex-direction:column;gap:56px}
.ffw-headline{text-align:center}
.ffw-eyebrow{font-size:11px;letter-spacing:.35em;text-transform:uppercase;color:var(--pulse);margin-bottom:20px}
.ffw-h{font-family:var(--serif);font-size:clamp(36px,5.5vw,72px);font-weight:400;line-height:1.05;color:var(--light);margin-bottom:16px;letter-spacing:-.02em}
.ffw-h em{font-style:italic;color:rgba(var(--ink-rgb),.42)}
.ffw-h-accent{font-style:italic}
.ffw-h-accent.shimmer{font-style:normal;font-family:inherit;font-weight:inherit;letter-spacing:-.02em}
.section-title em.shimmer{font-style:normal;font-family:inherit;font-weight:inherit;letter-spacing:-.02em}
.contact-title em.shimmer{font-style:normal;font-family:inherit;font-weight:inherit;letter-spacing:-.02em}
.ffw-sub{font-size:15px;color:rgba(var(--ink-rgb),.4);font-weight:300;line-height:1.7;max-width:540px;margin:0 auto}
.ffw-illustrations{display:grid;grid-template-columns:1fr auto 1fr;gap:0;align-items:center}
.ffw-ill-wrap{display:flex;flex-direction:column}
.ffw-ill-label{display:flex;align-items:baseline;gap:10px;padding:0 4px 12px;border-bottom:.5px solid rgba(var(--ink-rgb),.07);margin-bottom:12px}
.ffw-ill-num{font-size:11px;letter-spacing:.25em;color:var(--pulse);opacity:.7}
.ffw-ill-title{font-family:var(--serif);font-size:17px;color:var(--light);font-weight:400}
.ffw-ill-sub{font-size:11px;color:rgba(var(--ink-rgb),.3);letter-spacing:.05em;margin-left:auto}
.ffw-scene{border:.5px solid rgba(var(--ink-rgb),.07);border-radius:16px;overflow:hidden;background:#0A0808;position:relative;transition:border-color .5s,box-shadow .5s,transform .6s var(--e)}
.ffw-scene:hover{border-color:rgba(236,32,39,.28);box-shadow:0 20px 60px rgba(0,0,0,.45),0 0 40px rgba(236,32,39,.06);transform:translateY(-4px)}
.ffw-scene svg{display:block}
.ffw-arrow-wrap{display:flex;flex-direction:column;align-items:center;gap:8px;padding:0 24px;min-width:80px}
.ffw-dash{width:1px;height:44px;background-image:linear-gradient(to bottom,var(--pulse) 45%,transparent 45%);background-size:1px 9px;animation:dashFlow 1.1s linear infinite}
@keyframes dashFlow{to{background-position:0 9px}}
.ffw-arrow-label,.ffw-arrow-label2{font-size:9px;letter-spacing:.15em;text-transform:uppercase;color:rgba(var(--ink-rgb),.25);white-space:nowrap}
.ffw-arrow-icon{flex-shrink:0;animation:arrowPulse 2s var(--e) infinite}
@keyframes arrowPulse{0%,100%{transform:translateX(0);opacity:.65}50%{transform:translateX(5px);opacity:1}}
@keyframes arrowPulseV{0%,100%{transform:rotate(90deg) translateX(0);opacity:.65}50%{transform:rotate(90deg) translateX(5px);opacity:1}}
.ffw-win-flicker{animation:winFlicker 4s ease-in-out infinite}
.ffw-win-flicker2{animation:winFlicker 4s ease-in-out 1.5s infinite}
.ffw-smoke1{animation:smokeDrift 5.5s ease-in-out infinite}
.ffw-smoke2{animation:smokeDrift 5.5s ease-in-out 2s infinite}
@keyframes winFlicker{0%,100%{opacity:1}45%,55%{opacity:.35}}
@keyframes smokeDrift{0%{transform:translateY(0);opacity:.8}50%{transform:translateY(-9px);opacity:.15}100%{transform:translateY(-16px);opacity:0}}
.ffw-hook{animation:hookSway 4s ease-in-out infinite;transform-box:fill-box;transform-origin:top center}
@keyframes hookSway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
.ffw-spot{animation:spotFlicker 6s ease-in-out infinite}
.ffw-spot2{animation:spotFlicker 6s ease-in-out 2.2s infinite}
@keyframes spotFlicker{0%,100%{opacity:1}48%,52%{opacity:.55}}
.ffw-screen-shine{animation:screenSweep 5s var(--e) infinite}
@keyframes screenSweep{0%,60%{transform:translateX(-300px)}100%{transform:translateX(600px)}}
/* ═══ YBE (block 4) ═══ */
.ybe-block{position:relative;min-height:100vh;background:var(--deep);display:flex;align-items:center;justify-content:center;overflow:hidden}
.ybe-orb{position:absolute;border-radius:50%;filter:blur(115px);pointer-events:none;will-change:transform}
.ybe-orb1{width:620px;height:620px;background:radial-gradient(circle,rgba(236,32,39,.1),transparent 70%);top:-110px;left:50%;transform:translateX(-50%)}
.ybe-orb2{width:420px;height:420px;background:radial-gradient(circle,rgba(236,32,39,.07),transparent 70%);bottom:-90px;right:-90px}
.ybe-content{position:relative;z-index:2;width:100%;max-width:1200px;padding:80px 40px;display:flex;flex-direction:column;gap:52px}
.ybe-headline{text-align:center}
.ybe-eyebrow{font-size:11px;letter-spacing:.35em;text-transform:uppercase;color:var(--pulse);margin-bottom:20px}
.ybe-h{font-family:var(--serif);font-size:clamp(36px,5.5vw,70px);font-weight:400;line-height:1.05;color:#F3EAD3;margin-bottom:16px;letter-spacing:-.02em}
.ybe-h-em{font-style:italic}
.ybe-sub{font-size:15px;color:rgba(243,234,211,.4);font-weight:300;line-height:1.7;max-width:540px;margin:0 auto}
.ybe-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;perspective:1400px}
.ybe-card{background:rgba(243,234,211,.02);border:.5px solid rgba(243,234,211,.07);border-radius:18px;overflow:hidden;transition:border-color .4s,box-shadow .5s;will-change:transform;transform-style:preserve-3d}
.ybe-card:hover{border-color:rgba(236,32,39,.28);box-shadow:0 24px 70px rgba(0,0,0,.5),0 0 50px rgba(236,32,39,.05)}
.ybe-card-top{display:flex;align-items:center;gap:10px;padding:16px 20px 0}
.ybe-card-num{font-size:10px;letter-spacing:.25em;color:var(--pulse);opacity:.7}
.ybe-card-tag{font-size:12px;font-weight:500;color:rgba(243,234,211,.6);letter-spacing:.04em}
.ybe-scene-wrap{width:100%;overflow:hidden;margin-top:12px}
.ybe-scene-wrap svg{display:block;transition:transform .8s var(--e)}
.ybe-card:hover .ybe-scene-wrap svg{transform:scale(1.035)}
.ybe-card-info{padding:14px 20px 18px}
.ybe-card-desc{font-size:12px;line-height:1.65;color:rgba(243,234,211,.35);font-weight:300}
.ybe-wheel{animation:wheelSpin 1.4s linear infinite;transform-box:fill-box;transform-origin:center}
@keyframes wheelSpin{to{transform:rotate(360deg)}}
.ybe-truck-bob{animation:truckBob 1.15s ease-in-out infinite}
@keyframes truckBob{0%,100%{transform:translateY(0) rotate(0deg)}25%{transform:translateY(-1.4px) rotate(-.15deg)}50%{transform:translateY(-2.6px) rotate(0deg)}75%{transform:translateY(-1.2px) rotate(.15deg)}}
.ybe-road-dash{animation:roadMove .55s linear infinite}
@keyframes roadMove{to{transform:translateX(-70px)}}
/* Barrier — real gate physics: fast swing-up with overshoot, settle, hold, then swing-down with a small settle bounce */
.ybe-barrier{animation:barrierLift 4.2s cubic-bezier(.34,1.56,.64,1) infinite;transform-box:fill-box;transform-origin:left center}
@keyframes barrierLift{
  0%,44%{transform:rotate(-8deg)}
  54%{transform:rotate(-64deg)}
  59%{transform:rotate(-54deg)}
  63%{transform:rotate(-58deg)}
  82%{transform:rotate(-58deg)}
  92%{transform:rotate(-4deg)}
  97%{transform:rotate(-10deg)}
  100%{transform:rotate(-8deg)}
}
.ybe-barrier2{animation:barrierLift2 4.2s cubic-bezier(.34,1.56,.64,1) .15s infinite;transform-box:fill-box;transform-origin:right center}
@keyframes barrierLift2{
  0%,44%{transform:rotate(8deg)}
  54%{transform:rotate(64deg)}
  59%{transform:rotate(54deg)}
  63%{transform:rotate(58deg)}
  82%{transform:rotate(58deg)}
  92%{transform:rotate(4deg)}
  97%{transform:rotate(10deg)}
  100%{transform:rotate(8deg)}
}
.ybe-headlight{animation:headlightPulse 1.8s ease-in-out infinite}
@keyframes headlightPulse{0%,100%{opacity:.45}50%{opacity:1}}
.ybe-lightcone{animation:coneFlicker 1.8s ease-in-out infinite;transform-box:fill-box;transform-origin:left center}
@keyframes coneFlicker{0%,100%{opacity:.12;transform:scaleX(.94)}50%{opacity:.32;transform:scaleX(1.04)}}
/* People — weight-shift sway reads far more organic than a pure vertical bob */
.ybe-person-bob{animation:personSway 2.6s ease-in-out infinite}
.ybe-person-bob2{animation:personSway 2.6s ease-in-out .9s infinite}
@keyframes personSway{0%,100%{transform:translate(0,0) rotate(0deg)}30%{transform:translate(.6px,-1.6px) rotate(.6deg)}60%{transform:translate(-.5px,-2.4px) rotate(-.5deg)}80%{transform:translate(.3px,-1px) rotate(.3deg)}}
.ybe-screen-glow{animation:screenGlow 2.4s ease-in-out infinite}
@keyframes screenGlow{0%,100%{opacity:.55}50%{opacity:1}}
/* Diagonal light-sweep across every brand screen — reuses the same timing as the FFW booth screen for consistency */
.ybe-screen-shine{animation:ybeScreenSweep 4.2s cubic-bezier(.4,0,.2,1) infinite}
@keyframes ybeScreenSweep{0%,55%{transform:translateX(-140px) skewX(-18deg)}100%{transform:translateX(280px) skewX(-18deg)}}
/* Product turntable illusion: scaleX pulse + drifting highlight sells a slow 360° spin on a flat icon */
.ybe-product-spin{animation:productSpin 3.4s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes productSpin{0%,100%{transform:scaleX(1)}25%{transform:scaleX(.42)}50%{transform:scaleX(1)}75%{transform:scaleX(.42)}}
.ybe-product-shine{animation:productShine 3.4s ease-in-out infinite}
@keyframes productShine{0%,100%{opacity:.15;transform:translateX(-3px)}50%{opacity:.55;transform:translateX(3px)}}
.ybe-product-glow{animation:productGlow 3.4s ease-in-out infinite}
@keyframes productGlow{0%,50%,100%{opacity:.55;transform:scaleX(1)}25%,75%{opacity:.85;transform:scaleX(.7)}}
/* Museum-style spotlight sweep — subtle rotation around the fixture, not the cone tip */
.ybe-spot-sweep{animation:spotSweep 6s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 0%}
.ybe-spot-sweep.rev{animation-direction:alternate-reverse;animation-delay:-2s}
@keyframes spotSweep{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
/* Exhaust puffs from the tailpipe — drift back and dissolve */
.ybe-exhaust{animation:exhaustPuff 1.6s ease-out infinite}
@keyframes exhaustPuff{0%{transform:translate(0,0) scale(.4);opacity:.35}70%{opacity:.15}100%{transform:translate(-16px,-5px) scale(1.6);opacity:0}}
/* Queued car creeps forward as the barrier lifts, settles, then eases back in sync as it closes */
.ybe-car-creep{animation:carCreep 4.2s cubic-bezier(.34,1.56,.64,1) infinite}
@keyframes carCreep{0%,44%{transform:translateX(0)}63%,82%{transform:translateX(10px)}97%,100%{transform:translateX(0)}}
/* Scenes "wake up" on hover — wheels spin faster, road rushes by quicker,
   screens brighten and sweep quicker, light cones flare — reads like the
   whole illustration reacts to attention instead of looping passively */
.ybe-card:hover .ybe-wheel{animation-duration:.55s}
.ybe-card:hover .ybe-road-dash{animation-duration:.22s}
.ybe-card:hover .ybe-truck-bob{animation-duration:.7s}
.ybe-card:hover .ybe-screen-glow{animation-play-state:paused;opacity:1}
.ybe-card:hover .ybe-screen-shine{animation-duration:1.7s}
.ybe-card:hover .ybe-lightcone{animation-duration:.9s}
.ybe-card:hover .ybe-product-spin{animation-duration:1.8s}
.ybe-card:hover .ybe-spot-sweep{animation-duration:2.4s}

/* ═══ SERVICES ═══ */
#services:not(.info-band){position:relative;background:var(--deep)}
.services-sticky-wrapper{height:840vh;position:relative}
.services-sticky{position:sticky;top:0;height:100vh;overflow:hidden;display:flex;align-items:stretch}
.services-left{width:42%;display:flex;flex-direction:column;justify-content:center;padding:5rem 4rem;position:relative;z-index:2;flex-shrink:0}
.svc-eyebrow{font-size:.68rem;letter-spacing:.35em;text-transform:uppercase;color:var(--hot);margin-bottom:1.5rem}
.svc-title{font-family:var(--serif);font-size:clamp(2rem,3.5vw,3.5rem);font-weight:400;line-height:1.1;color:#F3EAD3}
.svc-info-panel{margin-top:3rem;position:relative;min-height:200px}
.svc-info-item{position:absolute;top:0;left:0;right:0;opacity:0;transform:translateY(24px);transition:opacity .25s var(--e),transform .3s var(--e);pointer-events:none}
.svc-info-item.active{opacity:1;transform:none;pointer-events:auto;transition:opacity .5s var(--e) .15s,transform .5s var(--e) .15s}
.svc-info-num{font-size:.62rem;letter-spacing:.3em;text-transform:uppercase;color:var(--hot);margin-bottom:.75rem}
.svc-info-title{font-family:var(--serif);font-size:clamp(1.6rem,2.5vw,2.2rem);color:#F3EAD3;font-weight:400;margin-bottom:1rem;line-height:1.2}
.svc-info-desc{font-size:.92rem;line-height:1.8;color:var(--silver);font-weight:300;max-width:360px}
.svc-nav{display:flex;flex-direction:column;gap:14px;margin-top:2.5rem}
.svc-dots{display:flex;gap:.6rem}
.svc-dot{width:6px;height:6px;border-radius:50%;background:rgba(243,234,211,.2);transition:all .5s var(--e)}
.svc-dot.active{background:var(--hot);width:26px;border-radius:3px;box-shadow:0 0 10px rgba(236,32,39,.5)}
.svc-bar{width:200px;height:2px;background:rgba(243,234,211,.06);border-radius:2px;overflow:hidden}
.svc-bar-fill{height:100%;width:0;background:linear-gradient(90deg,var(--pulse),var(--hot));border-radius:2px;box-shadow:0 0 8px rgba(236,32,39,.4)}
.services-right{flex:1;position:relative;display:flex;align-items:center;justify-content:center;perspective:1500px;overflow:hidden}
.svc-orb{position:absolute;border-radius:50%;filter:blur(85px);pointer-events:none}
.svc-orb-1{width:520px;height:520px;background:radial-gradient(circle,rgba(236,32,39,.13),transparent 70%);right:-110px;top:50%;transform:translateY(-50%)}
.svc-card-stage{position:relative;width:340px;height:420px;transform-style:preserve-3d}
.svc-card{position:absolute;inset:0;background:rgba(243,234,211,.03);border:1px solid rgba(243,234,211,.08);border-radius:24px;padding:2.5rem;display:flex;flex-direction:column;justify-content:space-between;will-change:transform,opacity;transform-style:preserve-3d;transition:border-color .5s,box-shadow .5s}
.svc-card.is-active{border-color:rgba(236,32,39,.35);box-shadow:0 30px 80px rgba(0,0,0,.5),0 0 60px rgba(236,32,39,.08)}
.svc-card.is-active::before{content:'';position:absolute;inset:-1px;border-radius:25px;background:linear-gradient(135deg,rgba(236,32,39,.16),rgba(255,107,74,.06),transparent);z-index:-1}
.svc-card-icon{width:44px;height:44px;margin-bottom:1.25rem}
.svc-card-icon svg{width:100%;height:100%;stroke:var(--hot);fill:none;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.svc-card-label{font-size:.6rem;letter-spacing:.25em;text-transform:uppercase;color:var(--hot);opacity:.7;margin-bottom:.5rem}
.svc-card-name{font-family:var(--serif);font-size:1.4rem;font-weight:400;color:#F3EAD3;line-height:1.2}

/* ═══ ABOUT ═══ */
#about:not(.info-band){background:var(--void);position:relative;overflow:hidden;min-height:100vh;display:grid;grid-template-columns:1fr 1fr;align-items:center;max-width:1400px;margin:0 auto;padding:8rem 3rem;gap:6rem}
.section-eyebrow{font-size:.68rem;letter-spacing:.35em;text-transform:uppercase;color:var(--hot);margin-bottom:1.5rem}
.section-title{font-family:var(--serif);font-size:clamp(2.5rem,5vw,5rem);font-weight:400;line-height:1.1;letter-spacing:-.02em;color:var(--light);margin-bottom:1.5rem}
.section-body{font-size:1.05rem;line-height:1.8;color:var(--silver);max-width:600px;font-weight:300}
/* Links inside CMS-edited copy (<RichText />): inherit the paragraph colour, accent underline */
.rt-link{color:inherit;text-decoration:underline;text-decoration-color:var(--pulse);text-decoration-thickness:1px;text-underline-offset:3px;transition:color .25s,text-decoration-color .25s}
.rt-link:hover{color:var(--hot);text-decoration-color:var(--hot)}
.about-visual{position:relative;height:600px}
.about-orb{position:absolute;border-radius:50%;filter:blur(65px);animation:orbFloat 9s ease-in-out infinite;pointer-events:none}
.orb-1{width:410px;height:410px;background:radial-gradient(circle,rgba(236,32,39,.28),transparent 70%);top:10%;left:5%}
.orb-2{width:310px;height:310px;background:radial-gradient(circle,rgba(255,107,74,.16),transparent 70%);bottom:10%;right:0;animation-delay:-4.5s}
@keyframes orbFloat{0%,100%{transform:translate(0,0) scale(1)}33%{transform:translate(22px,-30px) scale(1.06)}66%{transform:translate(-16px,20px) scale(.95)}}
.about-card-grid{position:relative;z-index:1;display:grid;grid-template-columns:1fr 1fr;gap:1rem;padding:2rem}
.about-card{background:rgba(var(--ink-rgb),.04);border:1px solid rgba(var(--ink-rgb),.08);border-radius:16px;padding:1.5rem;transition:border-color .35s;position:relative;overflow:hidden;will-change:transform}
.about-card:hover{border-color:rgba(255,81,87,.28)}
.card-shine{position:absolute;inset:0;border-radius:inherit;opacity:0;transition:opacity .3s;pointer-events:none;z-index:10}
.about-card-label{font-size:.62rem;letter-spacing:.2em;text-transform:uppercase;color:var(--hot);margin-bottom:.5rem}
.about-card-val{font-family:var(--serif);font-size:clamp(1.3rem,2.2vw,1.8rem);color:var(--light);overflow-wrap:break-word}
.about-card-desc{font-size:.73rem;color:var(--silver);margin-top:.25rem;font-weight:300;overflow-wrap:break-word}
.about-values{margin-top:3rem;display:flex;flex-wrap:wrap;gap:.75rem}
.value-pill{padding:.5rem 1.2rem;border:1px solid rgba(var(--ink-rgb),.12);border-radius:50px;font-size:.78rem;color:var(--mist);transition:all .35s;cursor:none}
.value-pill:hover{border-color:var(--hot);color:var(--hot);background:rgba(236,32,39,.06);transform:translateY(-2px)}

/* ═══ PORTFOLIO ═══ */
#portfolio:not(.info-band){padding:8rem 3rem;background:var(--void);position:relative;overflow:hidden}
.portfolio-header{position:relative;text-align:center;margin-bottom:5rem}
.work-grid{column-count:3;column-gap:1.25rem;max-width:1200px;margin:0 auto}
.work-photo{display:block;position:relative;width:100%;margin:0 0 1.25rem;padding:0;border:1px solid rgba(243,234,211,.06);border-radius:16px;overflow:hidden;background:none;cursor:none;break-inside:avoid;text-decoration:none;transition:border-color .4s,box-shadow .5s,transform .5s var(--e)}
.work-photo:hover{border-color:rgba(236,32,39,.3);box-shadow:0 20px 60px rgba(0,0,0,.5);transform:translateY(-4px)}
.work-photo img{display:block;width:100%;height:auto;transition:transform .6s var(--e)}
.work-photo:hover img{transform:scale(1.045)}
.work-photo-label{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:flex-end;gap:.3rem;padding:1.25rem;background:linear-gradient(to top,rgba(10,8,8,.92),transparent 60%);opacity:0;transition:opacity .35s var(--e)}
.work-photo:hover .work-photo-label{opacity:1}
.work-photo-client{font-size:.68rem;letter-spacing:.15em;text-transform:uppercase;color:var(--hot);font-weight:500}
.work-photo-cta{font-size:.82rem;color:#F3EAD3;font-weight:500}

/* ═══ CASE STUDY ═══ */
.case-study{background:var(--void);min-height:100vh;padding:9rem 3rem 6rem;max-width:1000px;margin:0 auto}
.case-study-notfound{background:var(--void);min-height:100vh;padding:9rem 3rem;text-align:center;display:flex;flex-direction:column;align-items:center;gap:1.5rem}
.case-study-head{margin-bottom:3rem}
.case-study-back{display:inline-block;color:var(--silver);font-size:.82rem;text-decoration:none;margin-bottom:1.5rem;transition:color .3s}
.case-study-back:hover{color:var(--hot)}
.case-study-title{font-family:var(--serif);font-size:clamp(2.2rem,4.5vw,3.6rem);font-weight:400;line-height:1.1;color:var(--light);margin:.5rem 0 .75rem}
.case-study-client{font-size:.95rem;color:var(--hot);font-weight:500;margin-bottom:1.25rem}
.case-study-summary{font-size:1.05rem;line-height:1.8;color:var(--silver);max-width:640px;font-weight:300}
.case-study-hero{border-radius:20px;overflow:hidden;margin-bottom:1.25rem;border:1px solid rgba(243,234,211,.08)}
.case-study-hero img{display:block;width:100%;height:auto}
.case-study-grid{display:grid;grid-template-columns:1fr 1fr;gap:1.25rem;margin-bottom:4rem}
.case-study-grid picture{display:block;border-radius:16px;overflow:hidden;border:1px solid rgba(243,234,211,.08)}
.case-study-grid img{display:block;width:100%;height:auto}
.case-study-nav{display:grid;grid-template-columns:1fr 1fr;gap:1.25rem;border-top:1px solid rgba(243,234,211,.08);padding-top:2rem}
.case-study-nav-link{display:flex;flex-direction:column;gap:.4rem;padding:1.25rem;border:1px solid rgba(243,234,211,.08);border-radius:14px;text-decoration:none;transition:border-color .3s,background .3s}
.case-study-nav-link:hover{border-color:rgba(236,32,39,.3);background:rgba(236,32,39,.04)}
.case-study-nav-link span{font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:var(--hot)}
.case-study-nav-link strong{font-family:var(--serif);font-weight:400;font-size:1.1rem;color:var(--light)}
.case-study-nav-next{text-align:right;align-items:flex-end}
/* ═══ SECTION PAGES (InfoPage) + Read-more buttons ═══ */
.read-more{margin-top:2rem}
.ybe-headline .read-more,.ffw-headline .read-more{margin-top:1.75rem}

/* ═══ PAGES (InfoPage): static hero + scroll-revealed sections ═══ */
.vh{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.info-page{background:var(--void)}
.page-hero{position:relative;min-height:88vh;min-height:88svh;display:flex;align-items:flex-end;overflow:hidden;isolation:isolate;padding:9rem 3rem 6rem;background:radial-gradient(ellipse 80% 70% at 75% 15%,rgba(236,32,39,.16),transparent 60%),radial-gradient(ellipse 60% 60% at 5% 95%,rgba(255,107,74,.08),transparent 60%),var(--deep)}
.page-hero-bg{position:absolute;inset:-6% 0 0;z-index:-2;transform:scale(1.06);will-change:transform}
.page-hero-shade{position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,rgba(6,5,4,.86) 0%,rgba(6,5,4,.5) 55%,rgba(6,5,4,.3) 100%),linear-gradient(180deg,rgba(6,5,4,.55) 0%,transparent 30%,rgba(6,5,4,.55) 72%,var(--void) 100%)}
/* No photo: the home page's 3D scene, to the right of the text on desktop, behind it (darkened) on phones. */
.page-hero-canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;transition:opacity 1.8s var(--e) .2s}
.page-hero.is-in .page-hero-canvas{opacity:1}
.page-hero.has-3d .page-hero-shade{background:radial-gradient(ellipse 60% 70% at 68% 45%,transparent 30%,rgba(10,8,8,.6) 100%),linear-gradient(90deg,rgba(6,5,4,.75) 0%,rgba(6,5,4,.2) 50%,transparent 100%),linear-gradient(180deg,transparent 60%,var(--void) 100%)}
@media(min-width:901px){.page-hero.has-3d .page-hero-bg{left:36%}.page-hero.has-3d .page-hero-content{max-width:58%}}
@media(max-width:900px){.page-hero.has-3d .page-hero-shade{background:linear-gradient(180deg,rgba(6,5,4,.3) 0%,rgba(6,5,4,.72) 55%,var(--void) 100%)}}
.page-hero-content{position:relative;max-width:980px;will-change:transform,opacity}
.page-hero-back,.page-hero-eyebrow,.page-hero-sub,.page-hero-btns{opacity:0;transform:translateY(14px);transition:opacity .9s var(--e),transform .9s var(--e),color .3s}
body.loaded .page-hero.is-in .page-hero-back{opacity:1;transform:none;transition-delay:.1s,.1s,0s}
body.loaded .page-hero.is-in .page-hero-eyebrow{opacity:1;transform:none;transition-delay:.2s}
body.loaded .page-hero.is-in .page-hero-sub{opacity:1;transform:none;transition-delay:.85s}
body.loaded .page-hero.is-in .page-hero-btns{opacity:1;transform:none;transition-delay:1s}
.page-hero-back{display:inline-block;margin-bottom:2rem;font-family:var(--label);font-size:.66rem;letter-spacing:.22em;text-transform:uppercase;color:rgba(243,234,211,.72);text-decoration:none}
.page-hero-back:hover{color:var(--hot)}
/* Eyebrow, headline and subtitle use the home hero's type (.hero-eyebrow / .hero-title / .hero-sub).
   Long headlines step down in size so they still fit the hero: .is-md over 24 characters, .is-long over 48. */
.page-hero-eyebrow{margin-bottom:1.6rem;font-size:.66rem;letter-spacing:.45em;text-transform:uppercase;color:var(--hot)}
.page-hero-title{font-family:var(--serif);font-weight:400;font-size:clamp(3rem,7.2vw,7.6rem);line-height:.98;letter-spacing:-.02em;color:#F3EAD3;perspective:600px;text-shadow:0 4px 30px rgba(0,0,0,.65),0 2px 10px rgba(0,0,0,.5)}
.page-hero-title.is-md{font-size:clamp(2.6rem,5.6vw,5.8rem)}
.page-hero-title.is-long{font-size:clamp(2.3rem,4.4vw,4.6rem);line-height:1.02}
.page-hero-title:focus{outline:none}
.page-hero-title:focus-visible{outline:2px solid var(--hot);outline-offset:8px}
.page-hero-title .ln{display:block;overflow:hidden;padding-bottom:.06em;margin-bottom:-.06em}
.page-hero-title .word{display:inline-block;white-space:nowrap}
.page-hero-title .ch{display:inline-block;opacity:0;transform:translateY(75%) rotate(5deg);transform-origin:bottom left;transition:opacity .9s var(--e),transform .9s var(--e);will-change:transform}
body.loaded .page-hero.is-in .page-hero-title .ch{opacity:1;transform:none}
.page-hero-sub{max-width:640px;margin-top:1.5rem;font-size:.98rem;line-height:1.75;font-weight:300;letter-spacing:.04em;color:var(--silver)}
.page-hero-btns{display:flex;flex-wrap:wrap;gap:1rem;margin-top:2.2rem}
.page-hero-scroll{position:absolute;right:3rem;bottom:2.4rem;display:flex;flex-direction:column;align-items:center;gap:.6rem;font-family:var(--label);font-size:.58rem;letter-spacing:.28em;text-transform:uppercase;color:var(--silver);opacity:0;transition:opacity 1s ease 1.6s}
body.loaded .page-hero.is-in .page-hero-scroll{opacity:1}
.page-hero-scroll i{display:block;width:1px;height:46px;background:linear-gradient(var(--hot),transparent);transform-origin:top;animation:pageScroll 2.2s var(--e) infinite}
@keyframes pageScroll{0%{transform:scaleY(0)}55%{transform:scaleY(1);opacity:1}100%{transform:scaleY(1);opacity:0}}
footer .footer-more{order:5;flex-basis:100%;flex-wrap:wrap;justify-content:center;gap:.4rem 1.8rem;opacity:.85}
/* Extra menu tabs: use the drawer until there is room for all of them. */
.site-nav.nav-many .nav-links{gap:1.8rem}
@media(max-width:1360px){.site-nav.nav-many .nav-links,.site-nav.nav-many .nav-cta{display:none}.site-nav.nav-many .nav-toggle{display:flex}}
@media(max-width:768px){.page-hero{min-height:80svh;padding:7.5rem 1.5rem 4.5rem}.page-hero-title{font-size:clamp(2.6rem,12.4vw,4rem)}.page-hero-title.is-md{font-size:clamp(2.3rem,9.6vw,3.2rem)}.page-hero-title.is-long{font-size:clamp(2rem,8vw,2.6rem)}.page-hero-eyebrow{font-size:9px;letter-spacing:.2em}.page-hero-scroll{display:none}}

/* ═══ CLIENTS ═══ */
#clients:not(.page-logos){padding:5rem 0;border-top:1px solid rgba(var(--ink-rgb),.06);border-bottom:1px solid rgba(var(--ink-rgb),.06);overflow:hidden;background:var(--void)}
.ticker-label{text-align:center;font-size:.68rem;letter-spacing:.3em;text-transform:uppercase;color:var(--silver);opacity:.45;margin-bottom:2.6rem}
.ticker-inner{overflow:hidden;mask-image:linear-gradient(to right,transparent,black 12%,black 88%,transparent);-webkit-mask-image:linear-gradient(to right,transparent,black 12%,black 88%,transparent)}
.ticker-inner+.ticker-inner{margin-top:1.6rem}
.ticker-track{display:flex;gap:5rem;animation:ticker 26s linear infinite;width:max-content}
.ticker-track.rev{animation:tickerRev 30s linear infinite}
.ticker-track:hover{animation-play-state:paused}
@keyframes ticker{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes tickerRev{from{transform:translateX(-50%)}to{transform:translateX(0)}}
.client-name{font-size:1.1rem;font-weight:300;letter-spacing:.1em;color:var(--silver);opacity:.42;white-space:nowrap;transition:opacity .3s,color .3s,text-shadow .3s;cursor:none}
.client-name:hover{opacity:1;color:var(--light);text-shadow:0 0 24px rgba(236,32,39,.5)}

/* ═══ CONTACT ═══ */
@keyframes burstPulse{0%,100%{transform:translate(-50%,-50%) scale(.9);opacity:.7}50%{transform:translate(-50%,-50%) scale(1.1);opacity:1}}
#contact:not(.info-closing){min-height:85vh;display:flex;align-items:center;justify-content:center;text-align:center;padding:8rem 3rem;position:relative;overflow:hidden;background:var(--void)}
.contact-glow{position:absolute;width:720px;height:720px;background:radial-gradient(circle,rgba(236,32,39,.17),transparent 70%);border-radius:50%;top:50%;left:50%;transform:translate(-50%,-50%);filter:blur(45px);pointer-events:none;animation:burstPulse 7s ease-in-out infinite}
.contact-content{position:relative;z-index:1;max-width:720px;min-width:0;width:100%}
.contact-title{font-family:var(--serif);font-size:clamp(3rem,7vw,6rem);line-height:1.05;color:#F3EAD3;margin-bottom:1.5rem;font-weight:400}
.contact-body{font-size:1rem;color:var(--silver);font-weight:300;line-height:1.7;margin-bottom:3rem}
.contact-links{display:flex;gap:2rem;justify-content:center;flex-wrap:wrap;margin-top:2.2rem}
.contact-info{font-size:.83rem;color:var(--silver);font-weight:300}
.contact-info a{color:var(--hot);text-decoration:none;position:relative}
.contact-info a::after{content:'';position:absolute;bottom:-2px;left:0;width:100%;height:1px;background:var(--hot);transform:scaleX(0);transform-origin:right;transition:transform .4s var(--e)}
.contact-info a:hover::after{transform:scaleX(1);transform-origin:left}

/* ═══ CONTACT FORM ═══ */
.contact-form{max-width:480px;margin:0 auto 1.5rem;text-align:left;display:flex;flex-direction:column;gap:1.1rem}
.contact-form-row{display:grid;grid-template-columns:1fr 1fr;gap:1rem}
.contact-form-field{display:flex;flex-direction:column;gap:.4rem}
.contact-form-field label{font-size:.7rem;letter-spacing:.08em;text-transform:uppercase;color:var(--silver)}
.contact-form-optional{text-transform:none;letter-spacing:0;opacity:.65}
.contact-form-field input,.contact-form-field textarea{background:rgba(243,234,211,.04);border:1px solid rgba(243,234,211,.14);border-radius:10px;padding:.75rem 1rem;color:var(--light);font-family:inherit;font-size:.92rem;transition:border-color .3s,background .3s;resize:vertical;cursor:text}
.contact-form-field input:focus,.contact-form-field textarea:focus{outline:none;border-color:var(--hot);background:rgba(243,234,211,.06)}
.contact-form-field input[aria-invalid="true"],.contact-form-field textarea[aria-invalid="true"]{border-color:var(--pulse)}
.contact-form-error{font-size:.76rem;color:var(--hot)}
.contact-form-submit{align-self:center;margin-top:.25rem;cursor:pointer}
.contact-form-sent{max-width:480px;margin:0 auto 1.5rem;text-align:center;display:flex;flex-direction:column;align-items:center;gap:1rem}
.contact-form-sent-title{font-family:var(--serif);font-size:1.3rem;color:var(--light)}
.contact-form-sent-body{color:var(--silver);font-size:.92rem}
.contact-form-sent-body a{color:var(--hot)}
.contact-form-sent .btn-g{cursor:pointer}

/* ═══ FOOTER ═══ */
footer{padding:3rem;border-top:1px solid rgba(var(--ink-rgb),.06);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;background:var(--void)}
.footer-links{display:flex;gap:2rem}
.footer-links a{font-size:.73rem;color:var(--silver);text-decoration:none;letter-spacing:.08em;text-transform:uppercase;transition:color .3s}
.footer-links a:hover{color:var(--light)}
.footer-copy{font-size:.73rem;color:var(--silver);opacity:.35}

/* ═══ TYPE & CONTROLS ═══ */
.section-eyebrow,.svc-eyebrow,.iei-eyebrow,.sms-eyebrow,.ffw-eyebrow,.ybe-eyebrow,.hero-eyebrow{font-family:var(--label);font-weight:500;font-size:10px;letter-spacing:.28em;color:var(--hot)}
.section-title,.contact-title,.ffw-h,.ybe-h,.sms-h-plain,.svc-title{letter-spacing:-.035em}
.section-title{line-height:1.02}
.hero-title{font-size:clamp(3.1rem,8.2vw,8.6rem);line-height:.93;letter-spacing:-.04em}
.hero-eyebrow{color:rgba(243,234,211,.62)}
.hero-sub{max-width:780px;margin-left:auto;margin-right:auto;color:rgba(243,234,211,.6)}
.btn-p,.btn-g{border-radius:2px;font-family:var(--label);font-size:.72rem;letter-spacing:.2em;text-transform:uppercase}
.nav-cta{border-radius:2px;font-family:var(--label);font-size:.68rem;letter-spacing:.2em;text-transform:uppercase}
.nav-links a{font-family:var(--label);font-size:.68rem;letter-spacing:.22em}
.value-pill{border-radius:2px;font-family:var(--label);font-size:.68rem;letter-spacing:.14em;text-transform:uppercase}
.nav-mobile .nav-mobile-cta{border-radius:2px;font-family:var(--label);letter-spacing:.2em;text-transform:uppercase;font-size:.75rem;text-align:center;padding:.95rem 2.4rem;min-width:min(260px,80vw)}
.iei-badge,.ffw-ill-num,.ffw-ill-sub,.ybe-card-num,.sms-step-num,.iei-card-label,.svc-info-num,.svc-card-label,.about-card-label,.ffw-arrow-label,.ffw-arrow-label2,.ticker-label,.sms-quote-attr,.work-photo-client,.contact-form-field label{font-family:var(--label)}
.ffw-ill-sub{font-size:9.5px;letter-spacing:.08em;text-align:right}
.svc-info-panel{min-height:250px}
.iei-card,.about-card,.ybe-card,.ffw-scene,.work-photo,.contact-form-field input,.contact-form-field textarea{border-radius:4px}
.svc-card{border-radius:6px}
.iei-card-icon{border-radius:4px}
.iei-card:hover{transform:translateX(6px)}
.contact-title{font-size:clamp(3.1rem,7.6vw,6.8rem);line-height:.98}
.contact-info{font-family:var(--label);font-size:.72rem;letter-spacing:.06em}
.footer-links a,.footer-copy{font-family:var(--label);letter-spacing:.2em;font-size:.66rem}
footer{background:#030202}

/* Clients: large italic serif roll */
#clients:not(.page-logos){padding:6rem 0}
.ticker-track{gap:6rem}
.client-name{font-family:var(--serif);font-style:italic;font-weight:400;font-size:clamp(1.7rem,3vw,2.7rem);letter-spacing:-.01em;opacity:.5;position:relative}
.client-name::after{content:'';position:absolute;right:-3rem;top:52%;width:5px;height:5px;background:var(--pulse);transform:translate(50%,-50%) rotate(45deg);opacity:.7}
.client-name:hover{opacity:1;text-shadow:0 0 30px rgba(236,32,39,.55)}
/* Uploaded client logos (/admin → Client logos) replace the names. Each is drawn in one
   light tone so every brand sits on the dark strip; --s evens out wide and tall logos. */
.logo-track{gap:clamp(3.5rem,6vw,6rem);align-items:center}
.client-logo{flex:none;display:flex;align-items:center}
.client-logo img{display:block;height:calc(clamp(30px,3.2vw,44px)*var(--s,1));width:auto;max-width:clamp(120px,15vw,210px);object-fit:contain;filter:brightness(0) invert(.88) sepia(.3);opacity:.55;transition:opacity .35s,filter .35s}
.client-logo:hover img{opacity:1;filter:brightness(0) invert(.95) sepia(.15) drop-shadow(0 0 16px rgba(236,32,39,.6))}
/* A logo linked to its client's case study is a link (mouse); keyboard users get .logo-links below. */
.client-name-link{color:inherit;text-decoration:none;cursor:pointer}
.page-names .ticker-track{gap:6rem}
.client-logo-link{flex:none;display:flex;align-items:center;cursor:pointer;border-radius:6px}
.client-logo-link:hover .client-logo img{opacity:1;filter:brightness(0) invert(.95) sepia(.15) drop-shadow(0 0 16px rgba(236,32,39,.6))}
/* The names list: hidden (read by screen readers) until one of its links has keyboard focus,
   then shown as a row of client names above the strip. */
.logo-links{list-style:none;margin:0;padding:0}
.logo-links:not(:focus-within){position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
.logo-links:focus-within{display:flex;flex-wrap:wrap;justify-content:center;gap:.6rem 1.4rem;padding:0 1.5rem 1.4rem}
.logo-links:focus-within .logo-links-plain{display:none}
.logo-links a{font-family:var(--label);font-size:.72rem;letter-spacing:.16em;text-transform:uppercase;color:var(--silver);text-decoration:none;padding:.4rem .2rem}
.logo-links a:focus-visible{outline:2px solid var(--pulse);outline-offset:3px;color:#fff}
/* ═══ PAGES (InfoPage) ═══
   Full-width bands whose colours rotate (ember → deep → plain → glow); the
   layout inside follows the content. Accents cycle red / ember / gold. */
.acc-red{--acc:#EC2027}.acc-ember{--acc:#FF6B4A}.acc-gold{--acc:#E8C77E}
.info-band{position:relative;overflow:clip;padding:clamp(4.5rem,8vw,7.5rem) 3rem;border-top:1px solid rgba(243,234,211,.06)}
.info-band-inner{position:relative;z-index:1;max-width:1180px;margin:0 auto}
.tone-intro.only-chapters{padding-top:2.6rem;padding-bottom:2.6rem}
.tone-intro .info-chapters:first-child{margin-top:0}
.tone-intro{border-top:0;padding-top:clamp(3rem,5vw,4.5rem);background:radial-gradient(ellipse 55% 80% at 100% 0%,rgba(236,32,39,.09),transparent 60%),var(--void)}
.tone-ember{background:radial-gradient(ellipse 70% 70% at 0% 0%,rgba(236,32,39,.17),transparent 62%),radial-gradient(ellipse 45% 50% at 100% 100%,rgba(255,107,74,.07),transparent 60%),var(--void)}
.tone-deep{background:radial-gradient(ellipse 55% 65% at 100% 100%,rgba(232,199,126,.10),transparent 60%),linear-gradient(180deg,#0F0B08,#0A0705)}
.tone-plain{background:var(--void)}
.tone-glow{background:radial-gradient(ellipse 60% 75% at 88% 45%,rgba(255,59,65,.15),transparent 62%),radial-gradient(ellipse 40% 50% at 0% 100%,rgba(232,199,126,.07),transparent 60%),#080605}
.tone-deep::before,.tone-glow::before{content:'';position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(rgba(243,234,211,.03) 1px,transparent 1px),linear-gradient(90deg,rgba(243,234,211,.03) 1px,transparent 1px);background-size:64px 64px;-webkit-mask-image:radial-gradient(ellipse 70% 70% at 50% 50%,#000 25%,transparent 80%);mask-image:radial-gradient(ellipse 70% 70% at 50% 50%,#000 25%,transparent 80%)}
.info-deco{position:absolute;top:clamp(1.5rem,4vw,3.5rem);right:clamp(1rem,4vw,4rem);z-index:0;font-family:var(--serif);font-weight:500;font-size:clamp(7rem,17vw,15rem);line-height:.8;letter-spacing:-.04em;color:transparent;-webkit-text-stroke:1px rgba(236,32,39,.2);pointer-events:none;user-select:none}
.tone-deep .info-deco{-webkit-text-stroke-color:rgba(232,199,126,.2)}
.info-num{display:inline-flex;align-items:center;gap:.8rem;margin-bottom:1.1rem;font-family:var(--label);font-size:.68rem;letter-spacing:.28em;color:var(--hot)}
.info-num i{display:block;width:2.6rem;height:1px;background:linear-gradient(90deg,var(--hot),transparent)}
.info-h2{margin:0;font-family:var(--serif);font-weight:400;font-size:clamp(2rem,3.6vw,3.3rem);line-height:1.08;letter-spacing:-.02em;color:var(--light);scroll-margin-top:7rem}
.info-h2 .shimmer,.info-tile-title .shimmer,.info-closing-title .shimmer{padding-right:.08em}
.info-h3{margin:2rem 0 .7rem;font-family:var(--serif);font-size:1.35rem;font-weight:400;color:var(--light)}
.info-p{margin:0 0 1.2rem;font-size:1.04rem;line-height:1.85;font-weight:300;color:var(--silver)}
.info-p:last-child{margin-bottom:0}
/* Staggered entrance for cards, steps, tiles … inside a band */
.rv .stagger{opacity:0;transform:translateY(28px);transition:opacity .9s var(--e) calc(.15s + var(--i,0)*.08s),transform .9s var(--e) calc(.15s + var(--i,0)*.08s),border-color .35s,box-shadow .45s,background .35s}
.rv.in .stagger{opacity:1;transform:none}

/* Intro + "On this page" */
.info-intro{max-width:900px;padding-left:clamp(1.2rem,3vw,2.2rem);border-left:2px solid var(--pulse);border-image:linear-gradient(180deg,var(--pulse),var(--gold) 70%,transparent) 1}
.info-intro .info-p{font-family:var(--serif);font-size:clamp(1.35rem,2.4vw,2rem);line-height:1.45;font-weight:400;color:var(--light)}
.info-chapters{display:flex;flex-wrap:wrap;align-items:center;gap:.8rem 1rem;margin-top:clamp(2.2rem,4vw,3.2rem)}
.info-intro+.info-chapters{padding-top:clamp(2rem,3vw,2.6rem);border-top:1px solid rgba(243,234,211,.07)}
.info-chapters-label{margin-right:.4rem;font-family:var(--label);font-size:.62rem;letter-spacing:.3em;text-transform:uppercase;color:var(--silver)}
.info-chapters ol{display:flex;flex-wrap:wrap;gap:.6rem;margin:0;padding:0;list-style:none}
.info-chapters a{display:inline-flex;align-items:center;gap:.6rem;padding:.6rem 1.05rem;border:1px solid rgba(243,234,211,.12);border-radius:50px;background:rgba(243,234,211,.025);color:var(--mist);font-size:.82rem;text-decoration:none;transition:border-color .3s,background .3s,color .3s}
.info-chapters a span{font-family:var(--label);font-size:.62rem;letter-spacing:.12em;color:var(--hot)}
.info-chapters a:hover{border-color:rgba(236,32,39,.5);background:rgba(236,32,39,.08);color:var(--light)}

/* Two columns: sticky heading left, text right */
.info-split{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:clamp(2rem,6vw,6rem);align-items:start}
.info-split .info-head{position:sticky;top:7.5rem}
.info-body>:first-child{margin-top:0}
.info-body>.info-p:first-child{font-family:var(--serif);font-size:clamp(1.2rem,1.8vw,1.5rem);line-height:1.55;font-weight:400;color:var(--light)}

/* Wide sections: heading row, then content across the band */
.info-wide-head{display:grid;grid-template-columns:minmax(0,6fr) minmax(0,5fr);gap:clamp(1.5rem,5vw,5rem);align-items:end;margin-bottom:clamp(2.4rem,4vw,3.4rem)}
.info-wide-head.solo{grid-template-columns:minmax(0,1fr)}
.info-wide-head.solo .info-head{max-width:760px}
.info-wide-lead>.info-p:first-child{color:var(--mist)}
.info-wide-lead+.info-features{margin-top:2.4rem}
.info-band-inner>.info-p,.info-band-inner>.info-cta-inline{max-width:760px;margin-top:2rem}

/* Bullet lists → coloured cards */
.info-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:1rem;margin:0;padding:0;list-style:none}
.info-cards li{position:relative;overflow:hidden;padding:1.5rem 1.5rem 1.6rem;border:1px solid rgba(243,234,211,.08);border-radius:16px;background:linear-gradient(160deg,rgba(243,234,211,.045),rgba(243,234,211,.012));font-size:.97rem;line-height:1.7;font-weight:300;color:var(--silver)}
.info-cards li::before{content:'';position:absolute;inset:0 0 auto;height:2px;background:linear-gradient(90deg,var(--acc),transparent 85%)}
.info-cards li::after{content:'';position:absolute;top:-45%;right:-35%;width:75%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--acc) 24%,transparent),transparent 65%);opacity:.35;transition:opacity .45s;pointer-events:none}
.info-cards li:hover{border-color:color-mix(in srgb,var(--acc) 45%,transparent);box-shadow:0 18px 50px rgba(0,0,0,.45);transform:translateY(-4px)}
.info-cards li:hover::after{opacity:1}
.info-card-mark{display:block;width:9px;height:9px;margin:.2rem 0 1.1rem;background:var(--acc);box-shadow:0 0 14px var(--acc);transform:rotate(45deg)}
.info-cards strong,.info-steps strong{display:block;margin-bottom:.4rem;font-family:var(--serif);font-size:1.2rem;font-weight:400;line-height:1.3;color:var(--light)}

/* Numbered steps → timeline */
.info-steps{display:grid;grid-template-columns:repeat(var(--cols,4),minmax(0,1fr));gap:2.4rem 1.6rem;margin:0;padding:0;list-style:none}
.info-steps li{position:relative;font-size:.95rem;line-height:1.7;font-weight:300;color:var(--silver)}
.info-step-n{position:relative;z-index:1;display:grid;place-items:center;width:3.3rem;height:3.3rem;margin-bottom:1.3rem;border:1px solid rgba(236,32,39,.6);border-radius:50%;background:radial-gradient(circle at 35% 30%,rgba(236,32,39,.4),rgba(10,8,6,.92) 70%);box-shadow:0 0 26px rgba(236,32,39,.28);font-family:var(--label);font-size:.78rem;letter-spacing:.1em;color:var(--light)}
.info-steps li:not(:last-child)::after{content:'';position:absolute;top:1.65rem;left:3.9rem;right:-1.3rem;height:1px;background:linear-gradient(90deg,rgba(236,32,39,.75),rgba(232,199,126,.25))}
.info-steps.wrap3 li:nth-child(3n)::after{display:none}

/* Subheadings + text → feature cards */
.info-features{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.2rem}
.info-features.n-2,.info-features.n-4{grid-template-columns:repeat(2,minmax(0,1fr))}
.info-feature{position:relative;overflow:hidden;padding:2.1rem 2rem 2.2rem;border:1px solid rgba(243,234,211,.08);border-radius:20px;background:linear-gradient(165deg,rgba(243,234,211,.05),rgba(243,234,211,.01) 60%)}
.info-feature::before{content:'';position:absolute;left:0;top:2.1rem;width:3px;height:2.6rem;border-radius:0 3px 3px 0;background:var(--acc);box-shadow:0 0 18px var(--acc)}
.info-feature::after{content:'';position:absolute;right:-25%;bottom:-45%;width:70%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--acc) 20%,transparent),transparent 65%);opacity:.45;transition:opacity .5s;pointer-events:none}
.info-feature:hover{border-color:color-mix(in srgb,var(--acc) 40%,transparent);transform:translateY(-4px)}
.info-feature:hover::after{opacity:1}
.info-feature-n{display:block;margin-bottom:1.1rem;font-family:var(--serif);font-style:italic;font-size:2.4rem;line-height:1;color:var(--acc)}
.info-feature-title{margin:0 0 .8rem;font-family:var(--serif);font-size:1.45rem;font-weight:400;line-height:1.25;color:var(--light)}

/* FAQs → answer cards */
.info-faq{display:grid;gap:.8rem}
.info-faq details{border:1px solid rgba(243,234,211,.09);border-radius:14px;background:rgba(243,234,211,.025)}
.info-faq details[open]{border-color:rgba(236,32,39,.38);background:linear-gradient(160deg,rgba(236,32,39,.09),rgba(243,234,211,.02))}
.info-faq summary{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:1.25rem 1.4rem;list-style:none;cursor:inherit;font-size:1.04rem;line-height:1.45;color:#F3EAD3}
.info-faq summary::-webkit-details-marker{display:none}
.info-faq summary::after{content:'+';display:grid;place-items:center;flex:none;width:2rem;height:2rem;border:1px solid rgba(236,32,39,.45);border-radius:50%;font-family:var(--label);font-size:1rem;color:var(--hot);transition:transform .35s var(--e),background .35s}
.info-faq details[open] summary::after{background:rgba(236,32,39,.16);transform:rotate(45deg)}
.info-faq summary:focus-visible{outline:2px solid var(--hot);outline-offset:4px;border-radius:14px}
.info-faq-a{padding:0 1.4rem 1.4rem;line-height:1.8;font-weight:300;color:var(--silver)}
.info-faq-note{margin-top:1.6rem;font-size:.95rem;font-weight:300;color:var(--silver)}
.info-faq-note a{color:var(--light);text-decoration:underline;text-decoration-color:var(--pulse);text-underline-offset:4px}

/* Runs of short sections → bento tiles */
.info-bento{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.2rem}
.info-tile{position:relative;display:flex;flex-direction:column;min-height:16rem;overflow:hidden;padding:2.2rem 2rem 2.3rem;border:1px solid rgba(243,234,211,.08);border-radius:22px;background:linear-gradient(160deg,rgba(243,234,211,.055),rgba(243,234,211,.012) 55%),rgba(6,5,4,.6)}
.info-tile.span-2{grid-column:span 2}
.info-tile::before{content:'';position:absolute;top:-40%;right:-22%;width:70%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--acc) 30%,transparent),transparent 65%);opacity:.6;transition:opacity .5s,transform .9s var(--e);pointer-events:none}
.info-tile:hover{border-color:color-mix(in srgb,var(--acc) 40%,transparent)}
.info-tile:hover::before{opacity:1;transform:scale(1.15)}
.info-tile .info-num{color:var(--acc)}
.info-tile .info-num i{background:linear-gradient(90deg,var(--acc),transparent)}
.info-tile-title{position:relative;margin:0 0 1.2rem;font-family:var(--serif);font-weight:400;font-size:clamp(1.6rem,2.3vw,2.1rem);line-height:1.12;letter-spacing:-.015em;color:var(--light);scroll-margin-top:7rem}
.info-tile.span-2 .info-tile-title{font-size:clamp(1.9rem,3vw,2.7rem)}
.info-tile-body{position:relative;margin-top:auto}
.info-tile.span-2 .info-p{font-size:1.1rem;max-width:620px}

/* Buttons and photos inside sections */
.info-cta-inline{margin:1.75rem 0 0}
.info-figure{margin:2rem 0;overflow:hidden;border:1px solid rgba(243,234,211,.1);border-radius:18px;box-shadow:0 30px 80px rgba(0,0,0,.45)}
.info-figure img{display:block;width:100%;height:auto}

/* Closing call to action */
.info-closing{position:relative;overflow:hidden;padding:clamp(5rem,10vw,9rem) 3rem;border-top:1px solid rgba(243,234,211,.06);text-align:center;background:radial-gradient(ellipse 55% 75% at 50% 115%,rgba(236,32,39,.34),transparent 65%),radial-gradient(ellipse 35% 45% at 12% 0%,rgba(232,199,126,.09),transparent 60%),#070504}
.info-closing-eyebrow{margin-bottom:1.4rem;font-family:var(--label);font-size:.66rem;letter-spacing:.35em;text-transform:uppercase;color:var(--hot)}
.info-closing-title{max-width:13ch;margin:0 auto;font-family:var(--serif);font-weight:400;font-size:clamp(2.6rem,6.2vw,6rem);line-height:1;letter-spacing:-.02em;color:var(--light)}
.info-closing-sub{max-width:520px;margin:1.6rem auto 0;line-height:1.8;font-weight:300;color:var(--silver)}
.info-closing-btns{display:flex;flex-wrap:wrap;justify-content:center;gap:1rem;margin-top:2.4rem}

/* Related pages */
.info-related-band{padding:clamp(3.5rem,6vw,5rem) 3rem clamp(4.5rem,7vw,6rem);background:#070504}
.info-related-inner{max-width:1180px;margin:0 auto}
.info-related-label{margin-bottom:1.6rem;font-family:var(--label);font-size:.62rem;letter-spacing:.3em;text-transform:uppercase;color:var(--silver)}
.info-related-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:1rem}
.info-related-card{position:relative;display:flex;flex-direction:column;gap:.6rem;min-height:9.5rem;overflow:hidden;padding:1.5rem 1.5rem 1.3rem;border:1px solid rgba(243,234,211,.09);border-radius:16px;background:linear-gradient(160deg,rgba(243,234,211,.045),rgba(243,234,211,.01));text-decoration:none;transition:border-color .35s,transform .45s var(--e)}
.info-related-eyebrow{font-family:var(--label);font-size:.6rem;letter-spacing:.25em;text-transform:uppercase;color:var(--acc)}
.info-related-card strong{font-family:var(--serif);font-size:1.2rem;font-weight:400;line-height:1.3;color:var(--light)}
.info-related-arrow{align-self:flex-end;margin-top:auto;font-size:1.2rem;color:var(--acc);transition:transform .35s var(--e)}
.info-related-card:hover{border-color:color-mix(in srgb,var(--acc) 45%,transparent);transform:translateY(-3px)}
.info-related-card:hover .info-related-arrow{transform:translateX(6px)}
.page-logos{background:radial-gradient(ellipse 50% 90% at 50% 50%,rgba(232,199,126,.05),transparent 70%),var(--void)}

@media(max-width:900px){
  .info-band{padding:4rem 1.5rem}
  .info-split,.info-wide-head{grid-template-columns:minmax(0,1fr);gap:1.6rem}
  .info-split .info-head{position:static}
  .info-bento,.info-features,.info-features.n-2,.info-features.n-4{grid-template-columns:minmax(0,1fr)}
  .info-tile.span-2{grid-column:auto}
  .info-tile{min-height:0}
  .info-deco{font-size:6.5rem;top:1rem;right:.75rem}
  .info-steps{grid-template-columns:minmax(0,1fr);gap:1.6rem}
  .info-steps li{padding-left:4.6rem;min-height:3.3rem}
  .info-step-n{position:absolute;left:0;top:0;margin:0}
  .info-steps li:not(:last-child)::after,.info-steps.wrap3 li:nth-child(3n)::after{display:block;top:3.5rem;bottom:-1.5rem;left:1.65rem;right:auto;width:1px;height:auto;background:linear-gradient(180deg,rgba(236,32,39,.75),rgba(232,199,126,.2))}
  .info-closing,.info-related-band{padding-left:1.5rem;padding-right:1.5rem}
}
/* ═══ CONTENT-BRIEF LAYOUT (Home, Work, Contact, pages) ═══ */
.band-slot{display:contents}
/* One primary button per call-to-action block; other actions are text links. */
.actions{display:flex;flex-wrap:wrap;align-items:center;gap:1.1rem 1.8rem}
.actions.center{justify-content:center}
.text-link{display:inline-flex;align-items:center;gap:.5rem;padding:.35rem 0;border-bottom:1px solid rgba(236,32,39,.55);font-family:var(--label);font-size:.72rem;letter-spacing:.2em;text-transform:uppercase;color:var(--light);text-decoration:none;cursor:none;transition:color .3s,border-color .3s,gap .35s var(--e)}
.text-link::after{content:'→';color:var(--hot);transition:transform .35s var(--e)}
.text-link:hover{color:#fff;border-color:var(--hot)}
.text-link:hover::after{transform:translateX(4px)}
.hero-btns .actions{justify-content:center}
.hero-tagline{margin-top:1.8rem;font-family:var(--serif);font-style:italic;font-size:clamp(1rem,1.4vw,1.2rem);color:var(--gold);opacity:0;transform:translateY(12px)}
body.loaded .hero-tagline{opacity:.9;transform:none;transition:opacity 1s var(--e) 2.3s,transform 1s var(--e) 2.3s}
.hero-title.is-long{font-size:clamp(2.8rem,6.4vw,6.6rem)}
.hero-title .ln-accent .ch{font-style:italic;color:var(--hot);text-shadow:0 0 40px rgba(236,32,39,.35)}

/* Cards that open a page (four services, Events hub items); plain while the page is hidden. */
.link-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:1rem}
.link-cards.n-4{grid-template-columns:repeat(4,minmax(0,1fr))}
.link-card{position:relative;display:flex;flex-direction:column;overflow:hidden;min-height:15rem;padding:1.6rem 1.6rem 1.5rem;border:1px solid rgba(243,234,211,.08);border-radius:18px;background:linear-gradient(160deg,rgba(243,234,211,.05),rgba(243,234,211,.012));list-style:none}
.link-card::before{content:'';position:absolute;inset:0 0 auto;height:2px;background:linear-gradient(90deg,var(--acc),transparent 85%)}
.link-card::after{content:'';position:absolute;top:-45%;right:-35%;width:80%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--acc) 24%,transparent),transparent 65%);opacity:.4;transition:opacity .45s;pointer-events:none}
.link-card-title{position:relative;margin:0 0 .7rem;font-family:var(--serif);font-size:1.35rem;font-weight:400;line-height:1.25;color:var(--light)}
.link-card-a{color:inherit;text-decoration:none;cursor:none}
.link-card-a::after{content:'';position:absolute;inset:-100vh -100vw;z-index:1} /* the whole card is the link */
.link-card.is-link{overflow:hidden}
.link-card-text{position:relative;font-size:.95rem;line-height:1.7;font-weight:300;color:var(--silver)}
.link-card-text a{position:relative;z-index:2}
.link-card-arrow{position:relative;align-self:flex-end;margin-top:auto;padding-top:1rem;font-size:1.3rem;color:var(--acc);transition:transform .35s var(--e)}
.link-card.is-link:hover{border-color:color-mix(in srgb,var(--acc) 45%,transparent);box-shadow:0 18px 50px rgba(0,0,0,.45);transform:translateY(-4px)}
.link-card.is-link:hover::after{opacity:1}
.link-card.is-link:hover .link-card-arrow{transform:translateX(6px)}
.link-card:focus-within{outline:2px solid var(--hot);outline-offset:3px}
.info-cards li.link-card{padding:1.5rem 1.5rem 1.4rem;min-height:0}

/* Case-study cards (Home, Work, service pages) */
.case-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:1.2rem}
.case-card{position:relative;display:flex;flex-direction:column;overflow:hidden;border:1px solid rgba(243,234,211,.08);border-radius:18px;background:var(--card)}
.case-card-img{aspect-ratio:4/3;overflow:hidden;background:#0d0a08}
.case-card-img img{display:block;width:100%;height:100%;object-fit:cover;transition:transform 1.2s var(--e),filter .6s}
.case-card-body{display:flex;flex-direction:column;gap:.35rem;padding:1.3rem 1.4rem 1.5rem}
.case-card-type{font-family:var(--label);font-size:.6rem;letter-spacing:.25em;text-transform:uppercase;color:var(--acc)}
.case-card-client{margin:0;font-family:var(--serif);font-size:1.3rem;font-weight:400;color:var(--light)}
.case-card-a{color:inherit;text-decoration:none;cursor:none}
.case-card-a::after{content:'';position:absolute;inset:0;z-index:1}
.case-card-project{font-size:.92rem;line-height:1.55;color:var(--mist);font-weight:300}
.case-card-result{font-size:.86rem;line-height:1.6;color:var(--silver);font-weight:300}
.case-card:hover{border-color:color-mix(in srgb,var(--acc) 45%,transparent);box-shadow:0 20px 60px rgba(0,0,0,.5);transform:translateY(-4px)}
.case-card:hover .case-card-img img{transform:scale(1.05)}
.case-card:focus-within{outline:2px solid var(--hot);outline-offset:3px}

/* Feature cards: give the first ("Built for deadlines that don't move") more room */
.info-features.wide-first{grid-template-columns:repeat(3,minmax(0,1fr))}
.info-features.wide-first .info-feature:first-child{grid-column:span 2}
.info-features.wide-first .info-feature:first-child .info-feature-title{font-size:clamp(1.6rem,2.6vw,2.3rem)}

/* Full Package: its own background so it stands out */
.package-band{position:relative;overflow:hidden;padding:clamp(5rem,9vw,8rem) 3rem;background:radial-gradient(ellipse 70% 90% at 85% 50%,rgba(255,59,65,.35),transparent 60%),radial-gradient(ellipse 45% 70% at 0% 100%,rgba(232,199,126,.16),transparent 60%),linear-gradient(120deg,#1c0807,#2a0c0a 55%,#140605)}
.package-band::before{content:'';position:absolute;inset:0;background-image:linear-gradient(rgba(243,234,211,.04) 1px,transparent 1px),linear-gradient(90deg,rgba(243,234,211,.04) 1px,transparent 1px);background-size:56px 56px;-webkit-mask-image:radial-gradient(ellipse 60% 80% at 70% 50%,#000,transparent 75%);mask-image:radial-gradient(ellipse 60% 80% at 70% 50%,#000,transparent 75%);pointer-events:none}
.package-inner{position:relative;max-width:1180px;margin:0 auto}
.package-eyebrow{margin-bottom:1.2rem;font-family:var(--label);font-size:.66rem;letter-spacing:.35em;text-transform:uppercase;color:var(--gold)}
.package-title{max-width:16ch;font-family:var(--serif);font-weight:400;font-size:clamp(2.4rem,5vw,4.6rem);line-height:1.04;letter-spacing:-.02em;color:#F3EAD3}
.package-text{max-width:600px;margin:1.4rem 0 2.2rem;font-size:1.05rem;line-height:1.8;font-weight:300;color:var(--mist)}
.package-note{max-width:640px;margin-top:2.6rem;padding-top:1.4rem;border-top:1px solid rgba(243,234,211,.15);font-size:.95rem;line-height:1.7;font-weight:300;color:var(--mist)}

/* Closing call to action */
.info-closing-actions{padding:clamp(3.5rem,6vw,5rem) 3rem}
.info-closing-actions .actions{justify-content:center}
.home-cta-title{max-width:18ch;font-size:clamp(2.3rem,5vw,4.6rem)}
.info-closing .info-closing-sub{margin-bottom:2.2rem}

/* Work page filters */
.work-filters{display:flex;flex-wrap:wrap;gap:.6rem;margin-bottom:2.4rem}
.work-filter{display:inline-flex;align-items:center;gap:.6rem;min-height:44px;padding:.55rem 1.05rem;border:1px solid rgba(243,234,211,.14);border-radius:50px;background:rgba(243,234,211,.025);color:var(--mist);font:400 .84rem/1 'Inter',sans-serif;cursor:none;transition:border-color .3s,background .3s,color .3s}
.work-filter span{font-family:var(--label);font-size:.62rem;color:var(--silver)}
.work-filter:hover:not(:disabled){border-color:rgba(236,32,39,.5);color:var(--light)}
.work-filter[aria-pressed="true"]{border-color:var(--pulse);background:var(--pulse);color:#fff}
.work-filter[aria-pressed="true"] span{color:rgba(255,255,255,.8)}
.work-filter:disabled{opacity:.35}
/* Work page subsections: tabs (one subsection at a time), its intro, then the smaller sector filter */
.work-tabs{display:flex;flex-wrap:wrap;gap:.3rem 1.6rem;margin-bottom:2.4rem;border-bottom:1px solid rgba(243,234,211,.1)}
.work-tab{display:inline-flex;align-items:center;gap:.55rem;margin-bottom:-1px;padding:.95rem 0;border:0;border-bottom:2px solid transparent;background:none;color:var(--silver);font:500 .78rem/1 var(--label);letter-spacing:.12em;text-transform:uppercase;cursor:none;transition:color .3s,border-color .3s}
.work-tab span{font-size:.62rem;letter-spacing:0;color:var(--silver);opacity:.75}
.work-tab:hover{color:var(--light)}
.work-tab[aria-pressed="true"]{color:var(--light);border-bottom-color:var(--pulse)}
.work-tab:focus-visible{outline:2px solid var(--hot);outline-offset:4px}
.work-tab-head{margin:0 0 1.8rem}
.work-tab-head .info-h2{margin:0}
.work-tab-intro{max-width:60ch;margin:.9rem 0 0;font-size:1.05rem;line-height:1.7;font-weight:300;color:var(--silver)}
.work-sectors{margin-bottom:2rem}
.work-sectors .work-filter{min-height:38px;padding:.45rem .9rem;font-size:.78rem}
@media(max-width:768px){.work-tabs{flex-wrap:nowrap;overflow-x:auto;gap:1.3rem;scrollbar-width:none}.work-tab{flex:none}}

/* Contact page */
.contact-layout{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,7fr);gap:clamp(2rem,6vw,6rem);align-items:start}
.contact-side{position:sticky;top:7.5rem}
.contact-side-title{margin:0 0 1.2rem;font-family:var(--label);font-size:.66rem;font-weight:500;letter-spacing:.3em;text-transform:uppercase;color:var(--hot)}
.contact-ways{display:grid;gap:1.1rem;margin:0 0 2.6rem;padding:0;list-style:none}
.contact-ways li{display:flex;flex-direction:column;align-items:flex-start;gap:.25rem;font-size:.98rem;line-height:1.6;color:var(--mist);font-weight:300}
.contact-ways li>span{font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;color:var(--silver)}
.contact-ways a:not(.text-link){color:var(--light);text-decoration:underline;text-decoration-color:rgba(236,32,39,.55);text-underline-offset:4px}
/* Facebook / Instagram / LinkedIn icons (SocialLinks): footer and Contact page. */
.social-links{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:.6rem}
.social-links a{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;border:1px solid rgba(243,234,211,.16);color:var(--silver);transition:color .3s,border-color .3s,background .3s,transform .3s}
.social-links a:hover{color:var(--light);border-color:var(--pulse);background:rgba(236,32,39,.12);transform:translateY(-2px)}
.social-links a:focus-visible{outline:2px solid var(--pulse);outline-offset:3px;color:var(--light)}
.contact-ways .social-links{margin-top:.35rem}
footer .footer-social{justify-content:center}
.contact-main .info-head{margin-bottom:2rem}
.project-form{max-width:none;margin:0;gap:1.2rem}
.project-form select{background:rgba(243,234,211,.04);border:1px solid rgba(243,234,211,.14);border-radius:4px;padding:.75rem 1rem;color:var(--light);font-family:inherit;font-size:.92rem}
.project-form select:focus{outline:none;border-color:var(--hot)}
.project-form select option{background:#16110C;color:var(--light)}
.project-form select[aria-invalid="true"]{border-color:var(--pulse)}
.contact-form-hint{font-size:.74rem;color:var(--silver)}
.contact-form-hp{position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden}
.contact-form-consent{display:grid;grid-template-columns:auto 1fr;gap:.4rem .8rem;align-items:start;font-size:.88rem;line-height:1.6;color:var(--mist)}
.contact-form-consent input{width:20px;height:20px;margin-top:.15rem;accent-color:var(--pulse)}
.contact-form-consent a{color:var(--light)}
.contact-form-consent .contact-form-error{grid-column:2}
.project-form>.btn-p{align-self:flex-start;cursor:pointer}
.contact-page .contact-form-sent{max-width:none;margin:0;align-items:flex-start;text-align:left;padding:2rem;border:1px solid rgba(236,32,39,.35);border-radius:18px;background:linear-gradient(160deg,rgba(236,32,39,.08),rgba(243,234,211,.02))}
/* Careers: job cards, job page (Overview | Application), application form */
.job-meta{display:flex;flex-wrap:wrap;gap:.45rem;margin:.1rem 0 1rem;padding:0;list-style:none}
.job-meta li{padding:.32rem .75rem;border:1px solid rgba(243,234,211,.16);border-radius:50px;font:400 .7rem/1 var(--label);letter-spacing:.06em;color:var(--mist)}
.page-hero-btns .job-meta{flex-basis:100%;margin:0 0 .4rem}
.job-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:1rem;margin:0;padding:0;list-style:none}
.job-card{min-height:14rem}
.job-empty{max-width:46ch;margin:0;font-size:1.05rem;line-height:1.7;color:var(--silver)}
.info-closing-text{max-width:46ch;margin:1.2rem auto 0;font-size:1.05rem;line-height:1.7;color:var(--silver)}
.job-tabs{display:flex;gap:.4rem;margin-bottom:2.2rem;border-bottom:1px solid rgba(243,234,211,.1)}
.job-tabs a{margin-bottom:-1px;padding:.85rem 1.2rem;border-bottom:2px solid transparent;font:500 .76rem/1 var(--label);letter-spacing:.12em;text-transform:uppercase;color:var(--silver);text-decoration:none;cursor:none;transition:color .3s,border-color .3s}
.job-tabs a:hover{color:var(--light)}
.job-tabs a[aria-current=page]{color:var(--light);border-bottom-color:var(--pulse)}
.job-layout{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:clamp(2rem,5vw,4.5rem);align-items:start}
.job-main{display:flex;flex-direction:column;gap:2.8rem}
.job-summary{max-width:62ch;margin:0;font-size:1.2rem;line-height:1.75;font-weight:300;color:var(--light)}
.job-list{display:grid;gap:.85rem;margin:1.3rem 0 0;padding:0;list-style:none}
.job-list li{position:relative;padding-left:1.6rem;line-height:1.7;font-weight:300;color:var(--mist)}
.job-list li::before{content:'';position:absolute;left:0;top:.72em;width:7px;height:7px;background:var(--pulse);transform:rotate(45deg)}
.job-side{position:sticky;top:6.5rem;padding:1.8rem;border:1px solid rgba(236,32,39,.35);border-radius:18px;background:linear-gradient(160deg,rgba(236,32,39,.1),rgba(243,234,211,.02))}
.job-side-title{margin:0 0 .6rem;font-family:var(--serif);font-size:1.4rem;color:var(--light)}
.job-side-text{margin:0 0 1.3rem;font-size:.9rem;line-height:1.7;color:var(--silver)}
.job-apply{max-width:820px}
.job-apply .info-head{margin-bottom:2.2rem}
.job-others{display:grid;margin:0;padding:0;list-style:none}
.job-others li{display:flex;flex-wrap:wrap;gap:.6rem 1.4rem;align-items:center;justify-content:space-between;padding:1.1rem 0;border-bottom:1px solid rgba(243,234,211,.08)}
.job-others a{font-family:var(--serif);font-size:1.3rem;color:var(--light);text-decoration:none;cursor:none}
.job-others a:hover{color:var(--hot)}
.job-others .job-meta{margin:0}
.apply-file{display:flex;flex-wrap:wrap;gap:.8rem 1rem;align-items:center;padding:.8rem 1rem;border:1px dashed rgba(243,234,211,.28);border-radius:10px;background:rgba(243,234,211,.03)}
.apply-file.has-file{border-style:solid;border-color:rgba(236,32,39,.5)}
.apply-file:focus-within{border-color:var(--hot)}
.contact-form-field .apply-file input[type=file]{width:9.2rem;max-width:100%;padding:0;border:0;background:none;color:transparent;font-size:.88rem;cursor:pointer;overflow:hidden} /* the chosen name is shown in .apply-file-name */
.apply-file input[type=file]::file-selector-button{margin-right:.9rem;padding:.55rem 1.1rem;border:1px solid rgba(243,234,211,.3);border-radius:50px;background:transparent;color:var(--light);font:500 .72rem/1 var(--label);letter-spacing:.1em;text-transform:uppercase;cursor:pointer}
.apply-file-name{font-size:.82rem;color:var(--silver)}
.apply-form-error{padding:.8rem 1rem;border:1px solid var(--pulse);border-radius:10px}
.apply-sent .btn-g{text-decoration:none}
/* News: cards, upcoming events, post page */
.news-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:1.2rem}
.news-card{position:relative;display:flex;flex-direction:column;overflow:hidden;border:1px solid rgba(243,234,211,.08);border-radius:18px;background:linear-gradient(160deg,rgba(243,234,211,.05),rgba(243,234,211,.012));transition:transform .4s var(--e),border-color .4s,box-shadow .4s}
.news-card::before{content:'';position:absolute;inset:0 0 auto;z-index:1;height:2px;background:linear-gradient(90deg,var(--acc),transparent 85%)}
.news-card:hover{transform:translateY(-4px);border-color:color-mix(in srgb,var(--acc) 45%,transparent);box-shadow:0 18px 50px rgba(0,0,0,.45)}
.news-card:focus-within{outline:2px solid var(--hot);outline-offset:3px}
.news-card-img{aspect-ratio:16/10;overflow:hidden;background:#0d0a07}
.news-card-img img{display:block;width:100%;height:100%;object-fit:cover;transition:transform .7s var(--e)}
.news-card:hover .news-card-img img{transform:scale(1.04)}
.news-card-body{display:flex;flex-direction:column;gap:.55rem;padding:1.4rem 1.5rem 1.6rem}
.news-card.no-photo .news-card-body{padding-top:1.8rem;min-height:12rem}
.news-meta{display:flex;flex-wrap:wrap;gap:.3rem 1rem;align-items:center;margin:0;font:400 .66rem/1.4 var(--label);letter-spacing:.14em;text-transform:uppercase;color:var(--silver)}
.news-type{color:var(--acc,var(--hot))}
.news-card-title{margin:0;font-family:var(--serif);font-size:1.35rem;font-weight:400;line-height:1.25;color:var(--light)}
.news-card-a{color:inherit;text-decoration:none;cursor:none}
.news-card-a::after{content:'';position:absolute;inset:0;z-index:2} /* the whole card is the link */
.news-venue{margin:0;font-size:.9rem;color:var(--mist)}
.news-card-text{margin:0;font-size:.95rem;line-height:1.7;font-weight:300;color:var(--silver)}
.news-card-text a{position:relative;z-index:3}
.news-events{display:grid;gap:1rem;margin:0;padding:0;list-style:none}
.news-event{position:relative;display:grid;grid-template-columns:auto 1fr auto;gap:1.4rem;align-items:center;padding:1.3rem 1.6rem;border:1px solid rgba(243,234,211,.1);border-radius:18px;background:linear-gradient(160deg,rgba(243,234,211,.05),rgba(243,234,211,.012));transition:transform .4s var(--e),border-color .4s}
.news-event:hover{transform:translateY(-3px);border-color:color-mix(in srgb,var(--acc) 50%,transparent)}
.news-event:focus-within{outline:2px solid var(--hot);outline-offset:3px}
.news-event .news-card-a::after{inset:0}
.news-event .link-card-arrow{margin:0;padding:0;align-self:center}
.news-date-block{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:4.6rem;padding:.7rem .5rem;border:1px solid color-mix(in srgb,var(--acc) 50%,transparent);border-radius:12px;background:color-mix(in srgb,var(--acc) 12%,transparent);text-align:center}
.news-date-block b{font-family:var(--serif);font-size:2rem;font-weight:400;line-height:1;color:var(--light)}
.news-date-block i{margin-top:.25rem;font:500 .66rem/1 var(--label);font-style:normal;letter-spacing:.16em;text-transform:uppercase;color:var(--acc)}
.news-post-layout{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:clamp(2rem,5vw,4.5rem);align-items:start}
.news-post-layout:not(:has(.news-post-side)){grid-template-columns:minmax(0,760px)}
.news-post-layout:not(:has(.news-post-main)){grid-template-columns:minmax(0,440px)}
.news-post-main{display:flex;flex-direction:column;gap:1.4rem}
.news-post-photo{margin:0;overflow:hidden;border:1px solid rgba(243,234,211,.1);border-radius:18px}
.news-post-photo img{display:block;width:100%;height:auto}
.news-post-p{margin:0;max-width:62ch;font-size:1.1rem;line-height:1.85;font-weight:300;color:var(--mist)}
.news-post-side{position:sticky;top:6.5rem;padding:1.8rem;border:1px solid rgba(236,32,39,.35);border-radius:18px;background:linear-gradient(160deg,rgba(236,32,39,.1),rgba(243,234,211,.02))}
.news-facts{display:grid;gap:1rem;margin:1rem 0 1.2rem}
.news-facts dt{font:400 .64rem/1 var(--label);letter-spacing:.14em;text-transform:uppercase;color:var(--silver)}
.news-facts dd{margin:.35rem 0 0;font-size:1rem;line-height:1.5;color:var(--light)}
@media(max-width:900px){.news-post-layout{grid-template-columns:minmax(0,1fr)}.news-post-side{position:static}}
@media(max-width:560px){.news-event{grid-template-columns:auto 1fr;padding:1.1rem}.news-event .link-card-arrow{display:none}}
/* ── /news, editorial layout (NewsPage) ──
   Photo hero with a giant "NEWS" → newest post as a tall photo card + four small rows →
   a full-width spotlight card → "Read the latest": light cards on a black band. */
.news-page{--np-w:min(1240px,100% - 6rem);overflow-x:clip}
.news-hero{position:relative;display:grid;place-items:center;min-height:clamp(380px,62vh,640px);padding:8.5rem 1.5rem 4.5rem;overflow:hidden;background:radial-gradient(ellipse 70% 80% at 50% 30%,rgba(236,32,39,.18),transparent 65%),var(--deep);text-align:center}
.news-hero-bg{position:absolute;inset:0}
.news-hero-bg img{width:100%;height:100%;object-fit:cover;filter:grayscale(.35) brightness(.45);transform:scale(1.04)}
.news-hero::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,5,4,.55),rgba(6,5,4,.2) 45%,rgba(6,5,4,.85))}
.news-hero-content{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:1rem;max-width:760px}
.news-hero-content .page-hero-back{align-self:center}
.news-hero-title{margin:0;font:800 clamp(4.2rem,13vw,10rem)/.9 var(--sans);letter-spacing:-.02em;text-transform:uppercase;color:#fff;outline:none}
.news-hero-lead{margin:.4rem 0 0;font:italic 400 clamp(1.3rem,2.4vw,1.9rem)/1.3 var(--serif);color:var(--light)}
.news-hero-sub{margin:0;max-width:60ch;font-size:1rem;line-height:1.7;color:var(--mist)}
.news-empty{width:var(--np-w);margin:5rem auto;text-align:center;color:var(--silver)}
.news-kicker{margin:0;font:500 .7rem/1.4 var(--label);letter-spacing:.16em;text-transform:uppercase;color:var(--silver)}
.news-by{margin:0;font:500 .72rem/1.4 var(--label);letter-spacing:.16em;text-transform:uppercase;color:var(--mist)}
.news-card-a,.news-page .news-card-a{color:inherit;text-decoration:none;cursor:none}
.news-noimg{display:grid;place-items:center;width:100%;height:100%;font:800 1.4rem/1 var(--sans);letter-spacing:.12em;color:rgba(243,234,211,.18);background:radial-gradient(ellipse at 30% 20%,rgba(236,32,39,.35),transparent 60%),#120d09}
/* Lead + list */
.news-top{width:var(--np-w);margin:clamp(4rem,8vw,7rem) auto;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:clamp(1.5rem,3vw,2.6rem);align-items:start}
.news-top.solo{grid-template-columns:minmax(0,1fr)}
.news-lead{position:relative;min-height:clamp(420px,46vw,640px);overflow:hidden;background:var(--card);isolation:isolate}
.news-lead-img,.news-lead-img picture{position:absolute;inset:0}
.news-lead-img img{width:100%;height:100%;object-fit:cover;transition:transform .9s var(--e)}
.news-lead:hover .news-lead-img img{transform:scale(1.04)}
.news-lead::after{content:'';position:absolute;inset:0;z-index:0;background:linear-gradient(180deg,transparent 35%,rgba(6,5,4,.88))}
.news-lead.no-photo{background:radial-gradient(ellipse 80% 70% at 20% 10%,rgba(236,32,39,.4),transparent 60%),var(--card)}
.news-lead-body{position:absolute;inset:auto 0 0;z-index:1;display:flex;flex-direction:column;gap:.9rem;padding:clamp(1.6rem,3.5vw,3rem)}
.news-lead-body .news-kicker{color:var(--light)}
.news-lead-title{margin:0;max-width:20ch;font:700 clamp(1.8rem,3.2vw,2.9rem)/1.12 var(--sans);letter-spacing:-.015em;color:#fff}
.news-lead .news-card-a::after{content:'';position:absolute;inset:0;z-index:2}
.news-lead:focus-within{outline:2px solid var(--hot);outline-offset:4px}
.news-side{display:flex;flex-direction:column;gap:clamp(1.4rem,2.4vw,2.2rem);margin:0;padding:0;list-style:none}
.news-side-item{position:relative;display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1fr);gap:1.4rem;align-items:start}
.news-side-img{aspect-ratio:1.08;overflow:hidden;background:var(--card)}
.news-side-img picture,.news-side-img img{display:block;width:100%;height:100%}
.news-side-img img{object-fit:cover;transition:transform .7s var(--e)}
.news-side-item:hover .news-side-img img{transform:scale(1.05)}
.news-side-item>div:last-child{display:flex;flex-direction:column;gap:.7rem;padding-top:.15rem}
.news-side-title{margin:0;font:700 clamp(1.1rem,1.55vw,1.45rem)/1.22 var(--sans);letter-spacing:-.01em;color:var(--light);transition:color .3s}
.news-side-item:hover .news-side-title{color:#fff}
.news-side-item .news-card-a::after{content:'';position:absolute;inset:0}
.news-side-item:focus-within{outline:2px solid var(--hot);outline-offset:4px}
/* Spotlight */
.news-spot{position:relative;width:var(--np-w);min-height:clamp(440px,48vw,620px);margin:0 auto clamp(4rem,8vw,7rem);display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse 70% 80% at 50% 0%,rgba(236,32,39,.3),transparent 65%),var(--card);text-align:center;isolation:isolate}
.news-spot-img,.news-spot-img picture{position:absolute;inset:0;z-index:-1}
.news-spot-img img{width:100%;height:100%;object-fit:cover;filter:brightness(.4)}
.news-spot-body{display:flex;flex-direction:column;align-items:center;gap:1.1rem;max-width:820px;padding:clamp(2.5rem,6vw,5rem) clamp(1.5rem,5vw,4rem)}
.news-spot-body .news-kicker{color:var(--light)}
.news-spot-title{margin:0;font:700 clamp(1.9rem,3.6vw,3.1rem)/1.12 var(--sans);letter-spacing:-.015em;color:#fff}
.news-spot-text{margin:.4rem 0 .6rem;max-width:62ch;font-size:1.05rem;line-height:1.7;color:var(--mist);display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.news-spot-btn{text-transform:uppercase;letter-spacing:.12em;font-weight:600}
/* Read the latest */
.news-latest{background:#000;padding:clamp(4.5rem,8vw,7.5rem) 0}
.news-latest-inner{width:var(--np-w);margin:0 auto}
.news-latest-head{display:flex;align-items:center;gap:clamp(1.5rem,4vw,4rem);margin-bottom:2.4rem}
.news-latest-rule{flex:1;height:2px;background:var(--light)}
.news-latest-title{margin:0;font:800 clamp(2.4rem,5.6vw,4.6rem)/1 var(--sans);letter-spacing:-.01em;text-transform:uppercase;color:#fff;white-space:nowrap}
.news-filters{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:.5rem;margin:0 0 2.6rem}
.news-filters button{padding:.55rem 1.1rem;border:1px solid rgba(243,234,211,.22);border-radius:50px;background:none;color:var(--mist);font:500 .7rem/1 var(--label);letter-spacing:.14em;text-transform:uppercase;cursor:none;transition:background .3s,border-color .3s,color .3s}
.news-filters button:hover{border-color:var(--light);color:#fff}
.news-filters button[aria-pressed=true]{background:var(--light);border-color:var(--light);color:#0b0806}
.news-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(1.5rem,4vw,4.2rem)}
.news-tile{position:relative;display:flex;flex-direction:column;padding:clamp(1.6rem,3vw,2.8rem);background:var(--cream);color:#0b0806;transition:transform .5s var(--e),box-shadow .5s}
.news-tile::before{content:'';position:absolute;inset:0 0 auto;height:4px;background:var(--pulse);transform:scaleX(0);transform-origin:left;transition:transform .5s var(--e)}
.news-tile:hover{transform:translateY(-6px);box-shadow:0 24px 60px rgba(0,0,0,.6)}
.news-tile:hover::before{transform:scaleX(1)}
.news-tile:focus-within{outline:2px solid var(--hot);outline-offset:4px}
.news-tile-img{aspect-ratio:16/9;overflow:hidden;margin:clamp(.5rem,2vw,2.2rem) 0 clamp(1.6rem,3vw,2.6rem);background:#e2d8c1}
.news-tile-img picture,.news-tile-img img{display:block;width:100%;height:100%}
.news-tile-img img{object-fit:cover;transition:transform .7s var(--e)}
.news-tile:hover .news-tile-img img{transform:scale(1.05)}
.news-tile .news-noimg{color:rgba(11,8,6,.25);background:radial-gradient(ellipse at 30% 20%,rgba(236,32,39,.25),transparent 60%),#e8dfc8}
.news-tile-meta{margin:0 0 .9rem;font:600 .7rem/1.4 var(--label);letter-spacing:.14em;text-transform:uppercase;color:#4a4136}
.news-tile-title{margin:0;font:700 clamp(1.15rem,1.6vw,1.5rem)/1.25 var(--sans);letter-spacing:-.005em;color:#0b0806}
.news-tile .news-card-a::after{content:'';position:absolute;inset:0}
.news-more{margin:3.5rem 0 0;text-align:center}
@media(max-width:1100px){.news-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:900px){.news-page{--np-w:calc(100% - 3rem)}.news-top{grid-template-columns:minmax(0,1fr)}.news-latest-head{flex-direction:column-reverse;align-items:flex-start;gap:1rem}.news-latest-rule{flex:none;width:5rem}.news-filters{justify-content:flex-start}}
@media(max-width:640px){.news-page{--np-w:calc(100% - 2rem)}.news-tiles{grid-template-columns:minmax(0,1fr)}.news-side-item{grid-template-columns:minmax(0,.75fr) minmax(0,1fr);gap:1rem}.news-latest-title{white-space:normal}.news-hero{padding-top:7rem}}
@media(max-width:900px){.job-layout{grid-template-columns:minmax(0,1fr)}.job-side{position:static}}
@media(max-width:560px){.job-tabs a{flex:1;text-align:center;padding:.85rem .5rem}}

/* Case study: the story parts */
.case-story{display:grid;gap:2.4rem;max-width:860px;margin:0 auto 4rem;padding:0 3rem}
.case-story-part{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,7fr);gap:2rem;padding-top:2rem;border-top:1px solid rgba(243,234,211,.08)}
.case-story-title{font-family:var(--label);font-size:.68rem;font-weight:500;letter-spacing:.28em;text-transform:uppercase;color:var(--hot)}
.case-story-idea{font-family:var(--serif);font-size:1.25rem;color:var(--light)}
.case-story-list{display:grid;gap:.6rem;margin:1rem 0 0;padding-left:1.2rem;color:var(--silver);font-weight:300;line-height:1.7}
.case-story-list li::marker{color:var(--pulse)}
.case-story-quote{margin:0;padding:2rem 2.2rem;border-left:2px solid var(--pulse);background:linear-gradient(90deg,rgba(236,32,39,.08),transparent)}
.case-story-quote blockquote{font-family:var(--serif);font-style:italic;font-size:clamp(1.2rem,2vw,1.6rem);line-height:1.5;color:var(--light)}
.case-story-quote figcaption{margin-top:1rem;font-family:var(--label);font-size:.66rem;letter-spacing:.2em;text-transform:uppercase;color:var(--silver)}
.case-study-next-step{display:flex;flex-direction:column;align-items:center;gap:1.4rem;padding:3rem 1.5rem;text-align:center}
.case-study-related{font-size:.9rem;color:var(--silver)}

@media(max-width:900px){
  .link-cards.n-4{grid-template-columns:repeat(2,minmax(0,1fr))}
  .info-features.wide-first{grid-template-columns:minmax(0,1fr)}
  .info-features.wide-first .info-feature:first-child{grid-column:auto}
  .contact-layout{grid-template-columns:minmax(0,1fr)}
  .contact-side{position:static}
  .case-story{padding:0 1.5rem}
  .case-story-part{grid-template-columns:minmax(0,1fr);gap:.8rem}
  .package-band{padding:4.5rem 1.5rem}
  .info-closing-actions{padding:3rem 1.5rem}
}
@media(max-width:560px){.link-cards.n-4{grid-template-columns:minmax(0,1fr)}.hero-btns .actions{flex-direction:column;gap:1rem}}
/* A page's own logo strip (InfoPage): full width, under the hero or before the closing call to action. */
.page-logos{padding:4.5rem 0 4rem;border-top:1px solid rgba(243,234,211,.07);border-bottom:1px solid rgba(243,234,211,.07);overflow:hidden}
.page-logos .ticker-label{margin-bottom:2.2rem}
/* Title of a logo strip: a real section heading, like the other bands */
.logos-title{margin:0 auto 2.6rem;padding:0 1.5rem;max-width:22ch;text-align:center;font-family:var(--serif);font-weight:400;font-size:clamp(1.9rem,3.4vw,3rem);line-height:1.1;letter-spacing:-.02em;color:var(--light)}
.logos-title .shimmer{padding-right:.08em}
/* The page's label as a title, right after the hero (and its logo strip) */
.page-title-band{padding:clamp(3.5rem,6vw,5.5rem) 1.5rem 0;background:var(--void);border-top:1px solid rgba(243,234,211,.06)}
.page-title-band .page-title{margin:0 auto;max-width:28ch}
.page-title-band+.info-band{padding-top:clamp(2rem,3.5vw,3rem);border-top:0}
/* Reduced motion: no scrolling — one centred, wrapped set (copies hidden). */
@media(prefers-reduced-motion:reduce){
  .ticker-track{animation:none!important;width:auto;flex-wrap:wrap;justify-content:center;row-gap:2rem;padding:0 1.5rem}
  .ticker-track [data-copy],.ticker-inner.is-repeat{display:none}
  .ticker-inner{mask-image:none;-webkit-mask-image:none}
}

/* ═══ COOKIE BAR ═══ (only when a pixel waits for consent — see lib/plugins.js) */
.cookie-bar{position:fixed;left:1.4rem;bottom:1.4rem;z-index:800;width:min(400px,calc(100vw - 2.8rem));padding:1.3rem 1.4rem 1.2rem;background:rgba(22,17,12,.96);border:1px solid rgba(243,234,211,.12);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.55);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);opacity:0;transform:translateY(16px);transition:opacity .6s var(--e),transform .6s var(--e)}
.cookie-bar.is-in{opacity:1;transform:none}
.cookie-eyebrow{margin-bottom:.6rem;font-family:var(--label);font-size:.6rem;letter-spacing:.3em;text-transform:uppercase;color:var(--hot)}
.cookie-text{font-size:.85rem;line-height:1.65;font-weight:300;color:var(--mist)}
.cookie-text .rt-link{color:var(--light);text-decoration:underline;text-underline-offset:3px}
.cookie-now{margin-top:.5rem;font-size:.75rem;color:var(--silver)}
.cookie-btns{display:flex;gap:.6rem;margin-top:1rem}
.cookie-btn{flex:1;min-height:44px;padding:.65rem 1rem;border:1px solid rgba(243,234,211,.28);border-radius:50px;background:transparent;color:#F3EAD3;font:500 .8rem/1 'Inter',sans-serif;letter-spacing:.04em;cursor:none;transition:background .3s,border-color .3s}
.cookie-btn:hover{border-color:rgba(243,234,211,.6);background:rgba(243,234,211,.06)}
.cookie-btn.cookie-yes{border-color:var(--pulse);background:var(--pulse)}
.cookie-btn.cookie-yes:hover{border-color:var(--hot);background:var(--hot)}
.footer-end{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:.4rem 1.4rem}
.footer-cookie{padding:0;border:0;background:none;font-family:var(--label);font-size:.66rem;letter-spacing:.2em;text-transform:uppercase;color:var(--silver);opacity:.7;cursor:none;transition:color .3s,opacity .3s}
.footer-cookie:hover{color:var(--light);opacity:1}
@media(max-width:768px){.cookie-bar{left:.75rem;right:.75rem;bottom:.75rem;width:auto}.footer-cookie{min-height:44px}}

/* ═══ WHATSAPP ═══ */
.wa-float{position:fixed;right:1.4rem;bottom:1.4rem;z-index:700;width:56px;height:56px;border-radius:50%;background:#25D366;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 28px rgba(37,211,102,.35),0 2px 8px rgba(0,0,0,.5);cursor:pointer;opacity:0;transform:scale(.6);transition:transform .35s var(--e),box-shadow .35s}
body.loaded .wa-float{opacity:1;transform:none;transition:opacity .8s ease 2.4s,transform .6s var(--e) 2.4s,box-shadow .35s}
body.loaded .wa-float:hover{transform:scale(1.08);transition-delay:0s;box-shadow:0 10px 36px rgba(37,211,102,.55),0 2px 8px rgba(0,0,0,.5)}
.contact-form-actions{display:flex;gap:1rem;justify-content:center;flex-wrap:wrap;margin-top:.25rem}
.contact-form-actions .contact-form-submit{margin-top:0}
.contact-form-wa{cursor:pointer}

/* ═══ TRANSITIONS ═══
   1. SceneDirector (JS) dips each scene through black with a slow
      dolly push as it enters and leaves — inline opacity/transform.
   2. Rack focus: reveals sharpen out of a blur as they rise.
   3. Portfolio stills settle from a slow push-in.
   4. RouteWipe: a curtain sweeps across between pages. */
.rv,.rv-l,.rv-r,.rv-scale{filter:blur(10px);transition-property:opacity,transform,filter;transition-duration:1.2s,1.3s,1.4s;transition-timing-function:var(--e)}
.rv.in,.rv-l.in,.rv-r.in,.rv-scale.in{filter:none}
.work-photo.rv img{transform:scale(1.22);transition:transform 1.8s var(--e),filter .6s}
.work-photo.rv.in img{transform:scale(1)}
.work-photo.rv.in:hover img{transform:scale(1.05);transition-duration:.9s}
.route-wipe{position:fixed;inset:0;z-index:960;pointer-events:none;background:#050403;border-right:2px solid var(--pulse);box-shadow:8px 0 60px rgba(236,32,39,.35);animation:routeWipe 1.15s cubic-bezier(.83,0,.17,1) .12s forwards}
@keyframes routeWipe{from{transform:translateX(0)}to{transform:translateX(102%)}}

/* ═══ RESPONSIVE ═══ */
@media(max-width:1000px){
  #about:not(.info-band){grid-template-columns:1fr;gap:3rem;padding:6rem 2rem;min-height:0}
  .about-visual{height:auto}
}
@media(max-width:768px){
  .site-nav{padding:1.2rem 1.5rem}.nav-links{display:none}.nav-cta{display:none}.nav-toggle{display:flex}
  #cur,#cur-ring{display:none}body{cursor:auto}
  .services-sticky-wrapper{height:504vh}
  .hero-btns{flex-direction:column;width:100%;max-width:340px;margin-left:auto;margin-right:auto}
  .hero-btns .btn-p,.hero-btns .btn-g{width:100%;padding:.9rem 1.5rem;white-space:nowrap}
  .contact-links{gap:1rem}
  .contact-form-row{grid-template-columns:1fr}
  .iei-content,.sms-content{grid-template-columns:1fr;gap:44px;padding:70px 24px}
  .iei-badge{display:none}
  .ffw-illustrations{grid-template-columns:1fr;gap:32px}
  .ffw-arrow-wrap{min-width:unset;padding:0}
  .ffw-arrow-icon{animation-name:arrowPulseV}
  .ffw-content,.ybe-content{padding:60px 20px}
  .ybe-grid{grid-template-columns:1fr}
  .services-sticky{flex-direction:column}
  .services-left{width:100%;padding:3rem 1.5rem 1rem}
  .svc-card-stage{width:250px;height:280px}
  .svc-card{padding:1.75rem;justify-content:flex-start;gap:2rem}
  .svc-card-icon{margin-bottom:0}
  #about:not(.info-band){grid-template-columns:1fr;gap:3rem;padding:5rem 1.5rem}
  .work-grid{column-count:1}
  .work-photo-label{opacity:1;position:static;background:none;padding:.9rem 0 0}
  #portfolio:not(.info-band){padding:5rem 1.5rem}
  .case-study-grid{grid-template-columns:1fr}
  .case-study-nav{grid-template-columns:1fr}
  .case-study{padding:7rem 1.5rem 4rem}
  footer{flex-direction:column;text-align:center;padding:2.5rem 1.5rem 4rem}
  .section-eyebrow,.svc-eyebrow,.iei-eyebrow,.sms-eyebrow,.ffw-eyebrow,.ybe-eyebrow{font-size:9px;letter-spacing:.16em}
  .section-eyebrow::before,.section-eyebrow::after,.svc-eyebrow::before,.iei-eyebrow::before,.sms-eyebrow::before,.ffw-eyebrow::before,.ffw-eyebrow::after,.ybe-eyebrow::before,.ybe-eyebrow::after{width:14px!important;margin-left:8px!important;margin-right:8px!important}
  .iei-eyebrow::before,.sms-eyebrow::before,.svc-eyebrow::before,.section-eyebrow::before{margin-left:0!important}
  .hero-eyebrow{font-size:9px;letter-spacing:.2em}
  .scroll-ind{display:none}
  .hero-title{font-size:clamp(2.6rem,12.4vw,4rem)}
  .ticker-track{gap:4rem}.client-name::after{right:-2rem}
  .footer-links{flex-wrap:wrap;justify-content:center;gap:.2rem 1.2rem}
  .footer-links a,.contact-info a{display:inline-flex;align-items:center;min-height:44px}
}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}

    `}</style>
  );
}
