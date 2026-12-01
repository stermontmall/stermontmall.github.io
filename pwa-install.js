/* Stermont Arcade: genuine installable PWA prompt (not an Add-to-Home-Screen URL shortcut). */
(function(){
  'use strict';
  if(window.__stmPwaInstallLoaded)return;window.__stmPwaInstallLoaded=true;
  var standalone=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
  if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(e){console.warn('Stermont app worker registration failed',e);});},{once:true});}
  if(standalone)return;
  var deferred=null,bar=null,hiddenKey='stm-pwa-dismissed-v1';
  function dismissed(){try{return sessionStorage.getItem(hiddenKey)==='1'}catch(e){return false}}
  function hide(){if(bar)bar.remove();bar=null;try{sessionStorage.setItem(hiddenKey,'1')}catch(e){}}
  function show(mode){
    if(bar||dismissed()||standalone)return;
    bar=document.createElement('aside');bar.id='stm-pwa-install';
    bar.setAttribute('role','dialog');bar.setAttribute('aria-label','Install Stermont Arcade app');
    bar.innerHTML='<style>#stm-pwa-install{position:fixed;z-index:9999;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom,0px));max-width:620px;margin:auto;padding:14px 15px;border:1px solid #e3d4fa;border-radius:20px;background:#fff;color:#24133e;box-shadow:0 16px 48px #24133e30;font:14px system-ui,sans-serif;display:flex;align-items:center;gap:12px}#stm-pwa-install .stm-pwa-logo{width:46px;height:46px;flex:none;border-radius:13px;object-fit:cover}#stm-pwa-install .stm-pwa-copy{min-width:0;flex:1}#stm-pwa-install strong{display:block;font-size:14px}#stm-pwa-install small{display:block;color:#716582;line-height:1.35;margin-top:3px}#stm-pwa-install .stm-pwa-actions{display:flex;gap:7px;align-items:center}#stm-pwa-install button{border:0;border-radius:11px;padding:10px 12px;background:#351064;color:#fff;font-weight:800;font-size:12px;white-space:nowrap}#stm-pwa-install .stm-pwa-close{background:#f2edf9;color:#4a3863;padding:9px}#stm-pwa-install button:focus-visible{outline:3px solid #c7f51b;outline-offset:2px}@media(max-width:420px){#stm-pwa-install{gap:9px;padding:11px}#stm-pwa-install .stm-pwa-logo{width:38px;height:38px}#stm-pwa-install .stm-pwa-actions{gap:5px}#stm-pwa-install button{padding:9px 10px}}</style><img class="stm-pwa-logo" src="/icon-192.png" alt=""><div class="stm-pwa-copy"><strong>Get the Stermont Arcade app</strong><small>Faster access, a full-screen app experience and easy order tracking.</small></div><div class="stm-pwa-actions"><button type="button" class="stm-pwa-install-btn">Install</button><button type="button" class="stm-pwa-close" aria-label="Dismiss">×</button></div>';
    document.body.appendChild(bar);
    bar.querySelector('.stm-pwa-close').addEventListener('click',hide);
    bar.querySelector('.stm-pwa-install-btn').addEventListener('click',async function(){
      if(mode==='prompt'&&deferred){deferred.prompt();var choice=await deferred.userChoice.catch(function(){return{outcome:'dismissed'}});deferred=null;if(choice&&choice.outcome==='accepted')hide();else{bar.querySelector('.stm-pwa-copy small').textContent='You can install Stermont Arcade later from your browser menu.';}return;}
      window.location.href='/app.html';
    });
  }
  window.addEventListener('beforeinstallprompt',function(event){event.preventDefault();deferred=event;window.__stmInstallPrompt=event;show('prompt');});
  window.addEventListener('appinstalled',function(){deferred=null;window.__stmInstallPrompt=null;if(bar)bar.remove();bar=null;});
  // Keep a discoverable route even in browsers that do not expose the native install prompt.
  if(/iPhone|iPad|iPod/i.test(navigator.userAgent)){window.addEventListener('load',function(){setTimeout(function(){show('guide')},1800)},{once:true});}
})();