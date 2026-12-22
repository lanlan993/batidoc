// Kazdom — démarrage : à charger en dernier, quand toutes les fonctions existent
// À l'ouverture de l'application (ou d'un nouvel onglet) avec une session : « Mon accueil » (demande de l'utilisateur,
// 22/12/2026), même si l'application a été installée avec l'ancienne adresse « #espace ». Un rechargement (« Actualiser »)
// garde la page en cours : sessionStorage survit au rechargement, pas à la fermeture de l'application.
(function(){try{if(sessionStorage.getItem("bd_ouv"))return;sessionStorage.setItem("bd_ouv","1");if(location.search||(location.hash&&location.hash!="#espace"))return;
 var t=JSON.parse(localStorage.getItem("sb-mojkugqpxlkkirxkmxcx-auth-token")||"null"),u=t&&(t.user||(t.currentSession&&t.currentSession.user));if(!u)return;
 history.replaceState(null,"",location.pathname+((u.user_metadata||{}).type=="particulier"?"#annonces":"#accueil"))}catch(e){}})();
// Application installée, revenue au premier plan après 10 minutes ou plus : comme une ouverture, « Mon accueil »
// (l'iPhone garde souvent l'application endormie au lieu de la relancer ; demande de l'utilisateur, 22/12/2026).
var CACHE_LE=0;
function appliInstallee(){return!!(navigator.standalone||(window.matchMedia&&matchMedia("(display-mode: standalone)").matches))}
document.addEventListener("visibilitychange",function(){if(document.visibilityState=="hidden"){CACHE_LE=Date.now();return}
 if(!CACHE_LE||Date.now()-CACHE_LE<6e5||!appliInstallee()||!S||EDIT)return;CACHE_LE=0;
 if(location.hash!="#accueil"&&location.hash!="#annonces"){location.hash=estPart()?"#annonces":"#accueil"}});
SB.auth.onAuthStateChange(function(ev,s){S=s;if(s){if(!BT){BT=1;setTimeout(boot,0)}}else{E=null;AB=false;BT=0}route()});
route();
retourPaiement();
