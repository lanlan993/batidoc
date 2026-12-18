// BatiDoc — accueil : la présentation reste visible pour tous ; une fois connecté,
// un bandeau personnel en haut, sans les tarifs. L'abonnement se gère dans « Mon espace ».
// « Bien démarrer » (étapes cliquables) est dans ce bandeau, sur l'accueil.
var amT;
function accueilMoi(){clearTimeout(amT);amT=setTimeout(remplirAccueil,60)}
function remplirAccueil(){
 var moi=!!S,p=estPart(),md=(moi&&S.user&&S.user.user_metadata)||{};
 $("acc_band").hidden=!moi;$("h_note").hidden=moi;$("acc_tarifs").hidden=moi;
 if(!moi)return;
 if(p){$("ab_t").textContent="Bonjour"+(md.nom?" "+md.nom.split(" ")[0]:"");$("ab_s").textContent="Publiez vos travaux et retrouvez les entreprises intéressées.";$("ab_go").textContent="Mes annonces →";$("ab_go").setAttribute("href","#annonces");return}
 $("ab_go").textContent="Aller à mon espace →";$("ab_go").setAttribute("href","#espace");
 if(!E){$("ab_t").textContent="Bonjour";$("ab_s").textContent="Chargement de votre espace…";return}
 $("ab_t").textContent="Bonjour, "+(E.nom||"bienvenue");$("ab_s").textContent=AB?"Vos devis, factures et marchés vous attendent dans votre espace.":"Votre accès est suspendu : rendez-vous dans « Mon espace » pour le rétablir."}
function bienDemarrer(){var aide=[];if(!$("aide_l"))return;if(!E||estPart()){$("aide_c").hidden=true;return}
 if(!E.siret||!E.assurance_decennale)aide.push(["ent","Complétez la fiche de votre entreprise (SIRET, assurance décennale) : elle apparaît sur vos devis et factures."]);
 if(!DOCS.length)aide.push(["doc","Faites votre premier devis : choisissez des prestations dans le catalogue et ajustez les prix."]);
 if(niveauEquipe())aide.push(["marches","Consultez les marchés de votre territoire et touchez « Répondre » pour préparer un dossier."]);
 $("aide_l").innerHTML=aide.map(function(x){return'<li><a href="'+(x[0]=="marches"?"#marches":"#espace")+'"'+(x[0]=="marches"?"":' data-es-go="'+x[0]+'"')+'>'+esc(x[1])+'</a></li>'}).join("");$("aide_c").hidden=!aide.length}
