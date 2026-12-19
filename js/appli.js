// BatiDoc — application installable (PWA) : enregistrement du service worker et bouton « Installer l'application ».
// Android et ordinateur : le navigateur propose l'installation (beforeinstallprompt). iPhone : instructions (Partager > Sur l'écran d'accueil).
var INSTALL=null;
function estInstallee(){return matchMedia("(display-mode: standalone)").matches||navigator.standalone===true}
function estIphone(){return/iphone|ipad|ipod/i.test(navigator.userAgent)}
if("serviceWorker" in navigator&&location.protocol!="file:")addEventListener("load",function(){navigator.serviceWorker.register("sw.js").catch(function(){})});
addEventListener("beforeinstallprompt",function(e){e.preventDefault();INSTALL=e;majInstall()});
addEventListener("appinstalled",function(){INSTALL=null;majInstall()});
function majInstall(){var f=$("f_inst"),b=$("inst_go"),t=$("inst_t");if(!f)return;var ok=estInstallee();f.hidden=ok;
 if(b)b.hidden=ok||!INSTALL;
 if(t)t.textContent=ok?"BatiDoc est déjà installé sur cet appareil.":INSTALL?"Touchez le bouton ci-dessous : BatiDoc s’ajoute à votre écran d’accueil, comme une application.":estIphone()?"Sur iPhone : ouvrez ce site dans Safari, touchez le bouton Partager (le carré avec une flèche vers le haut), puis « Sur l’écran d’accueil ».":"Sur Android : dans Chrome, touchez le menu ⋮ puis « Installer l’application » ou « Ajouter à l’écran d’accueil ». Sur ordinateur : icône d’installation à droite de la barre d’adresse."}
async function installer(){if(!INSTALL)return false;INSTALL.prompt();var c=await INSTALL.userChoice;INSTALL=null;majInstall();return c&&c.outcome=="accepted"}
$("f_inst").addEventListener("click",async function(e){if(INSTALL){e.preventDefault();await installer();return}setTimeout(function(){var d=$("faq_app");if(d){d.open=true;d.scrollIntoView({block:"center"})}},50)});
$("inst_go").addEventListener("click",installer);
majInstall();
