// Kazdom — démarrage : à charger en dernier, quand toutes les fonctions existent
// À l'ouverture de l'application (ou d'un nouvel onglet) avec une session : « Mon accueil » (demande de l'utilisateur,
// 22/12/2026), même si l'application a été installée avec l'ancienne adresse « #espace ». Un rechargement (« Actualiser »)
// garde la page en cours : sessionStorage survit au rechargement, pas à la fermeture de l'application.
(function(){try{if(sessionStorage.getItem("bd_ouv"))return;sessionStorage.setItem("bd_ouv","1");if(location.search||(location.hash&&location.hash!="#espace"))return;
 var t=JSON.parse(localStorage.getItem("sb-mojkugqpxlkkirxkmxcx-auth-token")||"null"),u=t&&(t.user||(t.currentSession&&t.currentSession.user));if(!u)return;
 history.replaceState(null,"",location.pathname+((u.user_metadata||{}).type=="particulier"?"#annonces":"#accueil"))}catch(e){}})();
SB.auth.onAuthStateChange(function(ev,s){S=s;if(s){if(!BT){BT=1;setTimeout(boot,0)}}else{E=null;AB=false;BT=0}route()});
route();
retourPaiement();
