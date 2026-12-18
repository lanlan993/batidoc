// BatiDoc — « Mon espace » rangé en 4 onglets : Nouveau document, Mes documents,
// Mon entreprise, Abonnement. Une seule rubrique est affichée à la fois.
var ES="doc";try{ES=sessionStorage.getItem("es")||"doc"}catch(e){}
function ongletEspace(k){if(["doc","docs","ent","abo"].indexOf(k)<0)k="doc";ES=k;try{sessionStorage.setItem("es",k)}catch(e){}
 document.querySelectorAll("#v-espace main>[data-es]").forEach(function(x){x.classList.toggle("es-off",x.dataset.es!=k)});
 document.querySelectorAll("#es_tabs [data-es]").forEach(function(b){var on=b.dataset.es==k;b.classList.toggle("on",on);b.setAttribute("aria-selected",on?"true":"false")});
 document.querySelector("#v-espace main").classList.toggle("es-un",k!="doc")}
document.querySelectorAll("#es_tabs [data-es]").forEach(function(b){b.onclick=function(){ongletEspace(b.dataset.es);scrollTo(0,0)}});
// Ouvrir un document enregistré ramène sur l'onglet du document
$("dl").addEventListener("click",function(e){if(e.target.dataset.o!=null)ongletEspace("doc")});
// Étapes « Bien démarrer » de l'accueil : ouvrir le bon onglet
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("[data-es-go]");if(a)ongletEspace(a.dataset.esGo)});
if(/paiement=/.test(location.search))ES="abo";
ongletEspace(ES);
