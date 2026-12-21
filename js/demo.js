// Kazdom — démonstration sans compte (#demo, 20/12/2026) : l'éditeur de devis avec un exemple déjà rempli.
// Rien n'est enregistré : ni en ligne, ni dans le téléphone (save() et « Enregistrer » sont neutralisés).
// En quittant la démonstration, l'éditeur est vidé et les informations de « Mon entreprise » du téléphone remises.
var DEMO=false;
function demoLigne(nom,q){var c=C.find(function(x){return x[1]==nom});return c?{l:c[1],u:c[2],p:c[3],q:q}:null}
function demoPartie(nom){return{t:true,l:nom,u:"",q:0,p:0}}
function lancerDemo(){DEMO=true;document.body.classList.add("demo");$("demo_b").hidden=false;$("demo_fin").hidden=true;
 ongletEspace("doc");$("nw").click();
 P.forEach(function(p){$("e_"+p).value=""});$("e_nom").value="Votre entreprise";$("e_adr").value="Fort-de-France, Martinique";LOGO="";
 $("type").value="Devis";$("terr").selectedIndex=0;$("tva").value="8.5";$("rem").value="0";$("aco").value="30";
 $("cli").value="M. et Mme Exemple";$("cadr").value="Quartier Exemple, 97232 Le Lamentin";$("cha").value="Rénovation de la salle de bain";
 $("trav").value="durée 5 jours";$("obj").value="Rénovation complète de la salle de bain";
 $("dch_q").value="1 m³";$("dch_tri").value="gravats et ancien carrelage séparés";$("dch_col").value="Déchetterie la plus proche du chantier";$("dch_cout").value="45";
 L=[demoPartie("Démolition"),demoLigne("Dépose de carrelage",12),demoLigne("Évacuation de gravats en benne",1),
  demoPartie("Carrelage et faïence"),demoLigne("Étanchéité sous carrelage (SPEC)",10),demoLigne("Pose de carrelage au sol",6),demoLigne("Pose de faïence murale",14),
  demoPartie("Plomberie"),demoLigne("Receveur et paroi de douche",1),demoLigne("WC suspendu avec bâti",1)].filter(Boolean);
 lines();tot();scrollTo(0,0)}
function quitterDemo(){if(!DEMO)return;DEMO=false;document.body.classList.remove("demo");$("demo_b").hidden=true;$("demo_fin").hidden=true;
 $("nw").click();P.forEach(function(p){$("e_"+p).value=""});if(!S)load();tot()}
(function(){
 var s0=save;save=function(){if(!DEMO)s0()};
 var r0=route;route=function(){var d=location.hash=="#demo";
  if(d&&S){location.hash="#espace";return}
  if(!d)quitterDemo();
  r0();
  $("h_demo").hidden=!!S;
  if(!d)return;
  $("v-accueil").hidden=true;$("v-espace").hidden=false;["n_a","n_e","n_m","n_p","n_f"].forEach(function(i){$(i).classList.remove("on");$(i).removeAttribute("aria-current")});
  lancerDemo()};
 // « Enregistrer » dans la démonstration : on explique ce qu'apporte le compte, rien n'est gardé
 document.addEventListener("click",function(e){if(!DEMO||!e.target.closest)return;
  if(e.target.closest("#sv")){e.stopPropagation();e.preventDefault();$("demo_fin").hidden=false;$("demo_fin").scrollIntoView({block:"center"});return}
  if(e.target.closest("#demo_c"))$("demo_fin").hidden=true},true);
})();
