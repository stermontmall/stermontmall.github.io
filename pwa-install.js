/* Stermont Arcade customer-facing PWA install invitation. */
(()=> {
  if(window.__stmPwaInstallInitialized)return;
  window.__stmPwaInstallInitialized=true;
  if(!('serviceWorker' in navigator))return;
  const isStandalone=()=>window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
  if(isStandalone())return;
  let deferred=null,installed=false;
  const style=document.createElement('style');
  style.textContent=`
  #stm-install-card{position:fixed;z-index:9998;left:14px;right:14px;bottom:calc(82px + env(safe-area-inset-bottom,0px));max-width:520px;margin:0 auto;padding:15px 16px;border:1px solid #d7e5f7;border-radius:19px;background:linear-gradient(120deg,#fff 0%,#f4f8ff 55%,#f1efff 100%);box-shadow:0 14px 42px rgba(20,52,100,.2);color:#183153;font:14px system-ui,-apple-system,Segoe UI,sans-serif;display:none}
  #stm-install-card.show{display:block;animation:stmInstallIn .24s ease-out}
  #stm-install-card .stm-install-row{display:flex;align-items:center;gap:12px}
  #stm-install-card img{width:46px;height:46px;object-fit:contain;border-radius:13px;background:#fff;border:1px solid #e1eaf7;padding:4px}
  #stm-install-card strong{display:block;font-size:15px;line-height:1.25}
  #stm-install-card p{margin:4px 0 0;color:#61738e;font-size:12px;line-height:1.4}
  #stm-install-card .stm-actions{display:flex;gap:8px;margin-top:12px}
  #stm-install-card button{border:0;border-radius:10px;padding:10px 13px;font:700 12px system-ui;cursor:pointer}
  #stm-install-go{background:linear-gradient(135deg,#176bd3,#4f46e5);color:#fff;flex:1}
  #stm-install-later{background:#eaf1fb;color:#355273}
  #stm-install-help{display:none;margin-top:10px;padding:10px;border-radius:10px;background:#edf5ff;color:#355273;font-size:12px;line-height:1.5}
  @keyframes stmInstallIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
  @media(min-width:700px){#stm-install-card{left:auto;right:22px;bottom:22px}}
  @media(prefers-reduced-motion:reduce){#stm-install-card.show{animation:none}}
  `;
  document.head.appendChild(style);
  const card=document.createElement('aside');
  card.id='stm-install-card';
  card.setAttribute('aria-label','Install Stermont Arcade app');
  card.innerHTML='<div class="stm-install-row"><img src="/icon-192.png" alt=""><div><strong>Get the Stermont Arcade app</strong><p>Install for quicker access and a full-screen shopping experience.</p></div></div><div class="stm-actions"><button id="stm-install-go" type="button">Install app</button><button id="stm-install-later" type="button">Not now</button></div><div id="stm-install-help">To install: open your browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>. On iPhone, tap Share, then Add to Home Screen.</div>';
  document.body.appendChild(card);
  const go=card.querySelector('#stm-install-go'),later=card.querySelector('#stm-install-later'),help=card.querySelector('#stm-install-help');
  const hide=()=>{card.classList.remove('show');try{localStorage.setItem('stm-install-dismissed',String(Date.now()+7*86400000))}catch(e){}};
  later.addEventListener('click',hide);
  go.addEventListener('click',async()=>{
    if(deferred){
      deferred.prompt();
      const choice=await deferred.userChoice;
      deferred=null;
      if(choice&&choice.outcome==='accepted')hide();
      else {go.textContent='Install from browser menu';help.style.display='block'}
    }else{help.style.display=help.style.display==='block'?'none':'block';go.textContent='How to install'}
  });
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();deferred=event;
    if(!isStandalone())card.classList.add('show');
  });
  window.addEventListener('appinstalled',()=>{installed=true;card.classList.remove('show')});
  let dismissedUntil=0;try{dismissedUntil=Number(localStorage.getItem('stm-install-dismissed')||0)}catch(e){}
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
  window.addEventListener('load',()=>{
    if(isStandalone()||installed||dismissedUntil>Date.now())return;
    if(ios){go.textContent='How to install';card.classList.add('show')}
    else if(!deferred){setTimeout(()=>{if(!isStandalone()&&!deferred) {go.textContent='How to install';card.classList.add('show')}},4500)}
  });
  navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(error=>console.warn('Stermont PWA registration failed',error));
})();
