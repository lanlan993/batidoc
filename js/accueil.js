// Kazdom — accueil : la présentation reste visible pour tous ; une fois connecté,
// un bandeau personnel en haut, sans les tarifs. L'abonnement se gère dans « Mon espace ».
// « Bien démarrer » (étapes cliquables) est dans ce bandeau, sur l'accueil.
var amT;
// Connecté (entreprise) : « Mon accueil » (js/monaccueil.js) à la place de la présentation, qui reste sur #presentation
function vueAccueil(){var moi=!!S&&!estPart()&&!!E,pr=location.hash=="#presentation";$("acc_moi").hidden=!moi||pr;$("acc_pub").hidden=moi&&!pr;if(moi&&pr)$("acc_band").hidden=true;return moi&&!pr}
function accueilMoi(){vueAccueil();clearTimeout(amT);amT=setTimeout(remplirAccueil,60)}
function remplirAccueil(){
 var moi=!!S,p=estPart(),md=(moi&&S.user&&S.user.user_metadata)||{};
 $("acc_band").hidden=!moi;$("h_note").hidden=moi;$("acc_tarifs").hidden=moi;
 if(!moi)return;if(location.hash=="#presentation"&&E&&!p){$("acc_band").hidden=true;return}
 if(p){$("ab_t").textContent="Bonjour"+(md.nom?" "+md.nom.split(" ")[0]:"");$("ab_s").textContent="Publiez vos travaux et retrouvez les entreprises intéressées.";return}
 if(!E){$("ab_t").textContent="Bonjour";$("ab_s").textContent=ROLE=="retire"?"Vous ne faites plus partie d’une équipe sur Kazdom.":"Chargement de votre espace…";return}
 $("ab_t").textContent="Bonjour, "+(E.nom||"bienvenue");$("ab_s").textContent=AB?dateAccueil():"Votre accès est suspendu : rendez-vous dans « Mon espace » pour le rétablir.";if(vueAccueil()&&typeof monAccueil=="function")monAccueil()}
function dateAccueil(){var t=new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});return t.charAt(0).toUpperCase()+t.slice(1)}
function bienDemarrer(){var aide=[];if(!$("aide_l"))return;if(!E||estPart()){$("aide_c").hidden=true;return}
 if(ROLE!="membre"&&(!E.siret||!E.assurance_decennale))aide.push(["ent","Complétez la fiche de votre entreprise (SIRET, assurance décennale) : elle apparaît sur vos devis et factures."]);
 if(!DOCS.length)aide.push(["doc","Faites votre premier devis : choisissez des prestations dans le catalogue et ajustez les prix."]);
 if(niveauEquipe())aide.push(["marches","Consultez les marchés de votre territoire et touchez « Répondre » pour préparer un dossier."]);
 $("aide_l").innerHTML=aide.map(function(x){return'<li><a href="'+(x[0]=="marches"?"#marches":"#espace")+'"'+(x[0]=="marches"?"":' data-es-go="'+x[0]+'"')+'>'+esc(x[1])+'</a></li>'}).join("");$("aide_c").hidden=!aide.length}
