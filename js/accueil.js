// BatiDoc — accueil : la présentation reste visible pour tous ; une fois connecté,
// un bandeau personnel en haut, sans les tarifs. L'abonnement se gère dans « Mon espace ».
// Les conseils « Bien démarrer » sont affichés dans « Mon espace ».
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
function bienDemarrer(){var a=ABO||{},aide=[];if(!E||!$("aide_l"))return;
 if(!E.siret||!E.assurance_decennale)aide.push("Complétez la fiche de votre entreprise (SIRET, assurance décennale) : elle apparaît sur vos devis et factures.");
 if(!DOCS.length)aide.push("Faites votre premier devis : choisissez des prestations dans le catalogue et ajustez les prix.");
 if(niveauEquipe())aide.push("Consultez les marchés de votre territoire et touchez « Répondre » pour préparer un dossier.");
 if(a.statut=="essai"&&!a.stripe_subscription_id)aide.push("Choisissez votre formule avant la fin de l’essai pour ne pas perdre l’accès.");
 $("aide_l").innerHTML=aide.map(function(x){return"<li>"+esc(x)+"</li>"}).join("");$("aide_c").hidden=!aide.length}
