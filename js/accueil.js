// BatiDoc — accueil : présentation pour les visiteurs, tableau de bord une fois connecté
var amT;
function accueilMoi(){clearTimeout(amT);amT=setTimeout(remplirAccueil,60)}
function carte(v,t,h,extra){return'<a href="'+h+'"'+(extra||"")+'><b>'+esc(String(v))+'</b><span>'+esc(t)+'</span></a>'}
function pl(n,s,p){return n>1?(p||s+"s"):s}
async function remplirAccueil(){
 var moi=!!S;$("acc_pub").hidden=moi;$("acc_moi").hidden=!moi;if(!moi)return;
 var md=(S.user&&S.user.user_metadata)||{},aide=[];
 if(estPart()){
  $("am_t").textContent="Bonjour"+(md.nom?" "+md.nom.split(" ")[0]:"");
  $("am_s").textContent="Publiez vos travaux : les entreprises intéressées vous laissent leurs coordonnées, et vous choisissez qui vous rappelez.";
  $("am_abo_c").hidden=true;
  var r=await Promise.all([SB.from("marches").select("id,statut,date_limite").eq("publie_par",S.user.id).eq("type","prive"),SB.rpc("interets_mes_annonces")]);
  var an=(r[0].data||[]).filter(function(a){return a.statut=="publie"&&(!a.date_limite||new Date(a.date_limite)>Date.now())}).length,ni=(r[1].data||[]).length;
  $("am_cartes").innerHTML=carte(an,pl(an,"annonce en ligne","annonces en ligne"),"#annonces")+carte(ni,pl(ni,"entreprise intéressée","entreprises intéressées"),"#annonces")+carte("+","Publier une annonce","#annonces");
  aide=["Décrivez vos travaux dans « Mes annonces » : surface, matériaux, délai souhaité.","Les entreprises intéressées laissent leur nom, leur SIRET et leurs coordonnées.","Rappelez celles qui vous conviennent, puis marquez l’annonce comme pourvue."];
 }else{
  if(!E){$("am_s").textContent="Chargement de votre espace…";return}
  $("am_t").textContent="Bonjour, "+(E.nom||"bienvenue");
  var a=ABO||{},j=a.essai_fin?Math.max(1,Math.ceil((new Date(a.essai_fin)-Date.now())/864e5)):0;
  $("am_s").textContent=!AB?"Votre accès est suspendu : choisissez une formule ci-dessous pour continuer.":a.statut=="essai"&&!a.stripe_subscription_id?"Essai gratuit : "+j+" "+pl(j,"jour restant","jours restants")+", toutes les fonctions sont ouvertes.":"Formule "+(NOMF[a.formule]||"")+(a.statut=="impaye"?" · paiement à régulariser":a.statut=="essai"?" · essai gratuit jusqu’au "+dateFr(a.essai_fin):a.periode_fin?" · prochain prélèvement le "+dateFr(a.periode_fin):"");
  $("am_abo_c").hidden=false;
  var dv=DOCS.filter(function(d){return d.type=="devis"}).length,fa=DOCS.filter(function(d){return d.type=="facture"}).length;
  var q=[SB.from("marches").select("id",{count:"exact",head:true}).eq("type","public").eq("statut","publie").gt("date_limite",new Date().toISOString())];
  if(niveauEquipe())q.push(SB.from("dossiers").select("id",{count:"exact",head:true}).eq("entreprise_id",E.id).eq("statut","en_cours"),SB.from("marches").select("id",{count:"exact",head:true}).eq("type","prive").eq("statut","publie").neq("publie_par",S.user.id));
  var r2_=await Promise.all(q),nm=r2_[0].count||0;
  var h=carte("+","Nouveau devis","#espace",' data-nouveau="1"')+carte(dv,pl(dv,"devis enregistré","devis enregistrés"),"#espace")+carte(fa,pl(fa,"facture"),"#espace")+carte(nm,pl(nm,"marché public en cours","marchés publics en cours"),"#marches");
  if(niveauEquipe()){var nd=r2_[1].count||0,np=r2_[2].count||0;h+=carte(nd,pl(nd,"dossier de réponse en cours","dossiers de réponse en cours"),"#marches")+carte(np,pl(np,"annonce de travaux","annonces de travaux"),"#marches")}
  h+=carte("+","Publier une annonce","#annonces");
  $("am_cartes").innerHTML=h;
  if(!E.siret||!E.assurance_decennale)aide.push("Complétez la fiche de votre entreprise (SIRET, assurance décennale) dans « Mon espace » : elle apparaît sur vos devis et factures.");
  if(!DOCS.length)aide.push("Faites votre premier devis : choisissez des prestations dans le catalogue et ajustez les prix.");
  if(niveauEquipe())aide.push("Consultez les marchés de votre territoire et touchez « Répondre » pour préparer un dossier.");
  if(a.statut=="essai"&&!a.stripe_subscription_id)aide.push("Choisissez votre formule avant la fin de l’essai pour ne pas perdre l’accès.");
 }
 $("am_l").innerHTML=aide.map(function(x){return"<li>"+esc(x)+"</li>"}).join("");$("am_aide").hidden=!aide.length}
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("[data-nouveau]");if(!a)return;
 if(L.length&&!confirm("Commencer un nouveau devis ? Le document ouvert sera remplacé : pensez à l’enregistrer avant."))return e.preventDefault();
 $("type").value="Devis";$("nw").click()});
