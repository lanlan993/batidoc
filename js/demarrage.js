// BatiDoc — démarrage : à charger en dernier, quand toutes les fonctions existent
SB.auth.onAuthStateChange(function(ev,s){S=s;if(s){if(!BT){BT=1;setTimeout(boot,0)}}else{E=null;AB=false;BT=0}route()});
route();
retourPaiement();
