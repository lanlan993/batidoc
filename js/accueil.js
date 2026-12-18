// BatiDoc — accueil : la présentation reste visible pour tous ; une fois connecté,
// un bandeau personnel en haut et « Votre formule » à la place des tarifs.
// Les conseils « Bien démarrer » sont affichés dans « Mon espace ».
var amT;
function accueilMoi(){clearTimeout(amT);amT=setTimeout(remplirAccueil,60)}
function etatAbo(){var a=ABO||{},j=a.essai_fin?Math.max(1,Math.ceil((new Date(a.essai_fin)-Date.now())/864e5)):0;
 if(!AB)return"Accès suspendu : choisissez une formule pour continuer.";
 if(a.statut=="essai"&&!a.stripe_subscription_id)return"Essai gratuit : "+j+" jour"+(j>1?"s":"")+" restant"+(j>1?"s":"")+".";
 return"Formule "+(NOMF[a.formule]||"")+(a.statut=="impaye"?" · paiement à régulariser":a.statut=="essai"?" · essai gratuit jusqu’au "+dateFr(a.essai_fin):a.periode_fin?" · prochain prélèvement le "+dateFr(a.periode_fin):"")}
function remplirAccueil(){
 var moi=!!S,p=estPart(),md=(moi&&S.user&&S.user.user_metadata)||{};
 $("acc_band").hidden=!moi;$("h_note").hidden=moi;$("acc_tarifs").hidden=moi;$("acc_formule").hidden=!moi||p;
 if(!moi)return;
 if(p){$("ab_t").textContent="Bonjour"+(md.nom?" "+md.nom.split(" ")[0]:"");$("ab_s").textContent="Publiez vos travaux et retrouvez les entreprises intéressées.";$("ab_go").textContent="Mes annonces →";$("ab_go").setAttribute("href","#annonces");return}
 $("ab_go").textContent="Aller à mon espace →";$("ab_go").setAttribute("href","#espace");
 if(!E){$("ab_t").textContent="Bonjour";$("ab_s").textContent="Chargement de votre espace…";return}
 $("ab_t").textContent="Bonjour, "+(E.nom||"bienvenue");$("ab_s").textContent=etatAbo()}
function bienDemarrer(){var a=ABO||{},aide=[];if(!E||!$("aide_l"))return;
 if(!E.siret||!E.assurance_decennale)aide.push("Complétez la fiche de votre entreprise (SIRET, assurance décennale) : elle apparaît sur vos devis et factures.");
 if(!DOCS.length)aide.push("Faites votre premier devis : choisissez des prestations dans le catalogue et ajustez les prix.");
 if(niveauEquipe())aide.push("Consultez les marchés de votre territoire et touchez « Répondre » pour préparer un dossier.");
 if(a.statut=="essai"&&!a.stripe_subscription_id)aide.push("Choisissez votre formule avant la fin de l’essai pour ne pas perdre l’accès.");
 $("aide_l").innerHTML=aide.map(function(x){return"<li>"+esc(x)+"</li>"}).join("");$("aide_c").hidden=!aide.length}
