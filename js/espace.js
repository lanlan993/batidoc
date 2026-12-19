// BatiDoc — « Mon espace » rangé en 5 onglets : Nouveau document, Mes documents, Synthèse des opérations,
// Mon entreprise, Abonnement. Une seule rubrique est affichée à la fois.
var ES="doc";try{ES=sessionStorage.getItem("es")||"doc"}catch(e){}
// EDIT : un document de « Mes documents » est en cours de modification, sur place.
var EDIT=false;
function ongletEspace(k){if(["doc","docs","cha","ent","abo"].indexOf(k)<0)k="doc";if(EDIT&&k!="docs"&&typeof finirEdition=="function")finirEdition(false);ES=k;try{sessionStorage.setItem("es",k)}catch(e){}
 var ed=EDIT&&k=="docs";
 document.querySelectorAll("#v-espace main>[data-es]").forEach(function(x){var d=x.dataset.es,vis=ed?(d=="doc"||d=="edit"):(d==k);x.classList.toggle("es-off",!vis)});
 document.querySelector("#v-espace main").classList.toggle("es-edit",ed);
 document.querySelectorAll("#es_tabs [data-es]").forEach(function(b){var on=b.dataset.es==k;b.classList.toggle("on",on);b.setAttribute("aria-selected",on?"true":"false")});
 document.querySelector("#v-espace main").classList.toggle("es-un",k!="doc"&&!ed);if(k=="cha"&&typeof rentabilite=="function")rentabilite()}
document.querySelectorAll("#es_tabs [data-es]").forEach(function(b){b.onclick=function(){ongletEspace(b.dataset.es);scrollTo(0,0)}});
// Étapes « Bien démarrer » de l'accueil : ouvrir le bon onglet
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("[data-es-go]");if(a)ongletEspace(a.dataset.esGo)});
if(/paiement=/.test(location.search))ES="abo";
ongletEspace(ES);

// Onglets figés sous l'en-tête quand on fait défiler (choix de l'utilisateur, 19/12/2026) : hauteur de l'en-tête dans --hh
(function(){var h=document.querySelector("header");if(!h)return;var maj=function(){document.documentElement.style.setProperty("--hh",h.offsetHeight+"px")};maj();addEventListener("resize",maj);if(window.ResizeObserver)new ResizeObserver(maj).observe(h)})();
