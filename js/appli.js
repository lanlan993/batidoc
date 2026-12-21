// Kazdom — application installable (PWA) : enregistrement du service worker et bouton « Installer l'application ».
// Android et ordinateur : le navigateur propose l'installation (beforeinstallprompt). iPhone : instructions (Partager > Sur l'écran d'accueil).
var INSTALL=null;
function estInstallee(){return matchMedia("(display-mode: standalone)").matches||navigator.standalone===true}
function estIphone(){return/iphone|ipad|ipod/i.test(navigator.userAgent)}
if("serviceWorker" in navigator&&location.protocol!="file:")addEventListener("load",function(){navigator.serviceWorker.register("sw.js").catch(function(){})});
addEventListener("beforeinstallprompt",function(e){e.preventDefault();INSTALL=e;majInstall()});
addEventListener("appinstalled",function(){INSTALL=null;majInstall()});
function majInstall(){var f=$("f_inst"),b=$("inst_go"),t=$("inst_t");if(!f)return;var ok=estInstallee();f.hidden=ok;$("acc_app").hidden=ok;
 if(b)b.hidden=ok||!INSTALL;
 if(t)t.textContent=ok?"Kazdom est déjà installé sur cet appareil.":INSTALL?"Touchez le bouton ci-dessous : Kazdom s’ajoute à votre écran d’accueil, comme une application.":estIphone()?"Sur iPhone : ouvrez ce site dans Safari, touchez le bouton Partager (le carré avec une flèche vers le haut), puis « Sur l’écran d’accueil ».":"Sur Android : dans Chrome, touchez le menu ⋮ puis « Installer l’application » ou « Ajouter à l’écran d’accueil ». Sur ordinateur : icône d’installation à droite de la barre d’adresse."}
async function installer(){if(!INSTALL)return false;INSTALL.prompt();var c=await INSTALL.userChoice;INSTALL=null;majInstall();return c&&c.outcome=="accepted"}
$("f_inst").addEventListener("click",async function(e){if(INSTALL){e.preventDefault();await installer();return}setTimeout(function(){var d=$("faq_app");if(d){d.open=true;d.scrollIntoView({block:"center"})}},50)});
$("inst_go").addEventListener("click",installer);
// Accueil : boutons « iPhone » et « Android » (pas les badges officiels des stores : Kazdom n'y est pas encore)
var PARTAGE='<svg viewBox="0 0 24 24" width="18" height="18" style="vertical-align:-3px" aria-label="Partager"><path d="M12 3v12M8 7l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 11v9h12v-9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
function aideInstall(os){var a=$("app_aide"),h;
 document.querySelectorAll(".app-b").forEach(function(b){b.classList.toggle("on",b.dataset.os==os)});
 if(os=="ios")h='<b>Sur iPhone</b><ol>'+(estIphone()?'':'<li>Sur votre iPhone, allez sur '+esc(location.host+location.pathname.replace(/index\.html$/,""))+'</li>')+'<li>Ouvrez ce site avec <b>Safari</b> (l’installation ne marche pas depuis une autre application).</li><li>Touchez le bouton <b>Partager</b> '+PARTAGE+' en bas de l’écran.</li><li>Faites défiler et touchez <b>« Sur l’écran d’accueil »</b>, puis <b>« Ajouter »</b>.</li></ol>';
 else h='<b>Sur Android</b>'+(INSTALL?'<p style="margin:6px 0 0">Touchez le bouton ci-dessous, puis « Installer ».</p><button class="btn sm" type="button" data-inst="1">Installer Kazdom</button>':'<ol><li>Ouvrez ce site avec <b>Chrome</b>.</li><li>Touchez le menu <b>⋮</b> en haut à droite.</li><li>Touchez <b>« Installer l’application »</b> (ou « Ajouter à l’écran d’accueil »), puis « Installer ».</li></ol>');
 a.innerHTML=h+'<p class="note" style="margin:8px 0 0">L’icône Kazdom apparaît sur votre écran d’accueil. La première fois, reconnectez-vous dans l’application.</p>';a.hidden=false}
$("acc_app").addEventListener("click",async function(e){var b=e.target.closest(".app-b");if(b){if(b.dataset.os=="android"&&INSTALL){await installer();return}aideInstall(b.dataset.os);return}if(e.target.dataset.inst)installer()});
majInstall();
// MISE À JOUR AUTOMATIQUE (choix de l'utilisateur, 21/12/2026 : ne plus avoir à fermer Safari) : la version chargée est le
// numéro ?v= des scripts ; au retour sur l'application et toutes les 10 minutes, on relit index.html sans cache ; s'il annonce
// un autre numéro, bandeau « Nouvelle version de Kazdom » + « Actualiser » (rechargement). Jamais de rechargement imposé :
// un document en cours de saisie n'est pas perdu.
var VERSION=(function(){var s=document.querySelector('script[src*="appli.js?v="]');return s?s.getAttribute("src").split("?v=")[1]:""})(),MAJ_DISPO=false;
async function verifierVersion(){if(!VERSION||MAJ_DISPO||location.protocol=="file:")return false;try{var r=await fetch("index.html?maj="+Date.now(),{cache:"no-store"});if(!r.ok)return false;var t=await r.text(),m=t.match(/appli\.js\?v=([\w.-]+)/);if(m&&m[1]!=VERSION){MAJ_DISPO=true;bandeauMaj();return true}}catch(x){}return false}
function bandeauMaj(){if($("maj"))return;var b=document.createElement("div");b.id="maj";b.className="maj noprint";b.setAttribute("role","status");b.innerHTML='<span>✨ Nouvelle version</span><button class="btn sm" type="button" id="maj_go">Actualiser</button><button class="x" type="button" id="maj_x" aria-label="Plus tard">×</button>';document.body.appendChild(b);
 $("maj_go").onclick=function(){if(navigator.serviceWorker&&navigator.serviceWorker.getRegistration)navigator.serviceWorker.getRegistration().then(function(g){if(g)g.update()}).catch(function(){});location.reload()};
 $("maj_x").onclick=function(){b.remove()}}
document.addEventListener("visibilitychange",function(){if(document.visibilityState=="visible")verifierVersion()});
setInterval(verifierVersion,10*60*1000);setTimeout(verifierVersion,20*1000);
