// Kazdom — connexion à Supabase, inscription, navigation entre les pages, chargement de l’entreprise
// Retour depuis un lien reçu par e-mail, lu AVANT createClient (qui vide l'adresse) : RECUP = lien « mot de passe oublié » ; LIEN_KO = lien expiré ou déjà utilisé
var RECUP=/[#&]type=recovery(&|$)/.test(location.hash)&&/access_token=/.test(location.hash),LIEN_KO=/[#&]error(_code)?=/.test(location.hash);
if(LIEN_KO)history.replaceState(null,"",location.pathname+"#connexion");
var SB=supabase.createClient("https://mojkugqpxlkkirxkmxcx.supabase.co","eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1vamt1Z3FweGxra2lyeGtteGN4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1NDY1MjIsImV4cCI6MjExMzEyMjUyMn0.P371pFuohAz4JSZ5-GOXtos0IuWHjEjSATDRklWccec");
var S=null,E=null,AB=false,BT=0,LK=false,MK=[],SU={},EF="",PK={},DOCS=[],T,TERR=["martinique","guadeloupe","guyane","saint_martin"],COL={nom:"nom",siret:"siret",adr:"adresse",tel:"telephone",mail:"email",ass:"assurance_decennale",forme:"forme_capital",rcs:"rcs",tvai:"tva_intra",zone:"assurance_zone",dech:"dechets_collecte",iban:"iban",bic:"bic"};
function msg(t){$("cmsg").textContent=t}
function r2(x){return Math.round(x*100)/100}
var ATXT="",ROLE="",INV="";
// Lien d'invitation (formule Équipe) : ?invitation=CODE, gardé le temps de la session
(function(){try{var c=new URLSearchParams(location.search).get("invitation");if(c){sessionStorage.setItem("bd_inv",c);history.replaceState(null,"",location.pathname+"#inscription")}INV=sessionStorage.getItem("bd_inv")||""}catch(e){}})();
// Inscriptions fermées en attendant l'ouverture (23/12/2026). Pour ouvrir : OUVERT=true ici ET, dans la base, reglages.inscriptions_ouvertes = true (le vrai verrou est là : trigger bloquer_inscriptions).
// « kz_ouvert » : seulement pour les tests automatiques ; affiche les écrans, mais le serveur refuse quand même.
var OUVERT=false;try{if(localStorage.getItem("kz_ouvert")=="1")OUVERT=true}catch(e){}
// Artisans invités avant l'ouverture : ?artisan=CODE (lien personnel, essai plus long). Le code est vérifié dans la base (table liens_artisans, trigger bloquer_inscriptions).
var ART="",ART_J=0,OUV0=OUVERT;
(function(){try{var c=new URLSearchParams(location.search).get("artisan");if(c){sessionStorage.setItem("bd_art",c);history.replaceState(null,"",location.pathname+"#inscription")}ART=sessionStorage.getItem("bd_art")||""}catch(e){}})();
function artFini(){ART="";ART_J=0;OUVERT=OUV0;try{sessionStorage.removeItem("bd_art")}catch(e){}}
async function artisanVue(){if(!ART||S)return;var b=$("c_art");b.hidden=false;b.textContent="Vérification de votre invitation…";
 var r;try{r=await SB.rpc("infos_lien_artisan",{p_code:ART})}catch(e){r={error:e}}if(S)return;
 if(r.error){b.textContent="Votre invitation n’a pas pu être vérifiée. Vérifiez votre réseau, puis rouvrez le lien.";return}
 if(!r.data){artFini();b.textContent="Ce lien d’invitation a déjà servi ou n’est plus valable. Si vous avez créé votre compte, touchez « Se connecter ».";route();return}
 ART_J=r.data;OUVERT=true;WHO="e";setWho();b.textContent="Vous faites partie des premiers artisans invités à essayer Kazdom. Créez votre compte : "+ART_J+" jours gratuits, sans carte bancaire.";route()}
function essJ(){return ART_J||5}
function fermeVue(){var f=!OUVERT&&!S;$("ouv_b").hidden=!f;
 document.querySelectorAll("[data-ouv]").forEach(function(b){if(!b.dataset.to)b.dataset.to=b.textContent;b.textContent=f?"Ouverture prochaine":b.dataset.to});
 $("h_note").textContent=f?"La démonstration est accessible à tous, sans compte.":"Sans carte bancaire. Sans engagement.";
 if(f){$("h_cta").textContent="Ouverture prochaine";$("p_note").textContent="Vous pourrez choisir votre formule dès l’ouverture de Kazdom.";document.querySelectorAll("[data-pl]").forEach(function(b){b.textContent="Ouverture prochaine"})}}
function accueilEtat(){
 if(typeof accueilMoi=="function"&&!$("v-accueil").hidden)accueilMoi();
 var a=!!S,h=$("h_cta"),pn=$("p_note");
 var p=estPart();h.textContent=p?"Voir mes annonces":a?"Accéder à mon espace":"Essayer gratuitement "+essJ()+" jours";h.setAttribute("href",p?"#annonces":a?"#espace":"#inscription");$("h_part").setAttribute("href",a?"#annonces":"#particulier");$("h_part2").setAttribute("href",a?"#annonces":"#particulier");
 pn.textContent=p?"Ces formules sont destinées aux entreprises. Pour les particuliers, Kazdom est gratuit.":a?(ATXT||"Vous êtes connecté."):essJ()+" jours d’essai gratuit sur toutes les formules.";
 document.querySelectorAll("[data-pl]").forEach(function(b){
  if(!b.dataset.t)b.dataset.t=b.textContent;
  var abonne=typeof ABO!="undefined"&&ABO&&ABO.stripe_subscription_id&&ABO.statut!="annule";
  if(a&&p){b.textContent="Pour les entreprises";b.setAttribute("aria-disabled","true");b.removeAttribute("href");delete b.dataset.payer;delete b.dataset.portail;b.style.opacity=".55";b.style.pointerEvents="none"}
  else if(a){b.removeAttribute("aria-disabled");b.style.opacity="";b.style.pointerEvents="";b.setAttribute("href","#espace");if(abonne){b.textContent=ABO.formule==b.dataset.f?"Votre formule actuelle":"Changer de formule";delete b.dataset.payer;b.dataset.portail="1"}else{b.textContent="Choisir "+b.dataset.n;b.dataset.payer=b.dataset.f;delete b.dataset.portail}}
  else{b.textContent=b.dataset.t;b.setAttribute("href","#inscription");delete b.dataset.payer;delete b.dataset.portail;b.removeAttribute("aria-disabled");b.style.opacity="";b.style.pointerEvents=""}});fermeVue()}
function estPart(){return!!S&&((S.user&&S.user.user_metadata)||{}).type=="particulier"}
route=function(){var h=location.hash,a=!!S,p=estPart(),prot=["#espace","#marches","#dossier","#annonces"];
 if(h=="#particulier"){if(a){location.hash="#annonces";return}WHO="p";setWho();MODE="up";h="#connexion"}
 else if(h=="#inscription"){if(a){location.hash=p?"#annonces":"#accueil";return}MODE="up";h="#connexion"}
 else if(h=="#motdepasse"){if(a){location.hash=p?"#annonces":"#accueil";return}MODE="oubli";h="#connexion"}
 else if(RECUP&&(h==""||h.indexOf("access_token=")>-1)){MODE="nv";h="#connexion"}
 else if(h=="#connexion")MODE="in";else if(!a)MODE="in";modeCx();
 if(p&&(h=="#espace"||h=="#marches"||h=="#dossier")){location.hash="#annonces";return}
 var e=h=="#espace"&&a,m=h=="#marches"&&a,d=h=="#dossier"&&a,an=h=="#annonces"&&a,c=h=="#connexion"||(prot.indexOf(h)>-1&&!a),fq=h=="#faq";
 $("v-espace").hidden=!e;$("v-marches").hidden=!m;$("v-dossier").hidden=!d;$("v-annonces").hidden=!an;$("v-connexion").hidden=!c;$("v-faq").hidden=!fq;$("v-accueil").hidden=e||m||d||an||c||fq;
 $("out").hidden=!a;$("n_m").hidden=!a||p;$("n_e").hidden=p;$("n_p").hidden=!p;
 var cur_=e?"n_e":(m||d||(an&&!p))?"n_m":an?"n_p":fq?"n_f":c?"":"n_a";
 ["n_a","n_e","n_m","n_p","n_f"].forEach(function(i){$(i).classList.toggle("on",i==cur_);if(i==cur_)$(i).setAttribute("aria-current","page");else $(i).removeAttribute("aria-current")});
 if(m&&E){marches();alertes();dossiers()}if(d&&E)ouvrirDossier();if(an)mesAnnonces();accueilEtat();scrollTo(0,0)};
async function boot(){
 if(ART){artFini();$("c_art").hidden=true;setWho()}
 if(estPart()){mesAnnonces();return}
 if(INV){var ai=await SB.rpc("accepter_invitation",{p_code:INV});try{sessionStorage.removeItem("bd_inv")}catch(e){}INV="";if(typeof invitationVue=="function")invitationVue();
  if(ai.error){var em=ai.error.message;alert(/deja_membre/.test(em)?"Ce compte fait déjà partie d’une entreprise sur Kazdom. Pour rejoindre une autre équipe, créez un compte avec une autre adresse e-mail.":/formule_equipe/.test(em)?"La formule de l’entreprise qui vous invite ne permet plus d’ajouter un employé. Prévenez votre patron.":/equipe_complete/.test(em)?"L’équipe est déjà complète. Prévenez votre patron.":"Ce lien d’invitation n’est plus valable. Demandez un nouveau lien à votre patron.")}}
 var m=await SB.from("membres").select("entreprise_id,role").eq("user_id",S.user.id).order("role").limit(1),id=m.data&&m.data[0]&&m.data[0].entreprise_id;ROLE=(m.data&&m.data[0]&&m.data[0].role)||"";
 // Compte créé par invitation (employé) sans équipe : retiré ou lien non valable. Aucune entreprise créée.
 if(!id&&(S.user.user_metadata||{}).invite){ROLE="retire";BOOT_FINI=true;sansEntreprise();accueilEtat();return}
 if(!id){var r=await SB.rpc("creer_entreprise",{p_nom:(S.user.user_metadata||{}).nom_entreprise||"Mon entreprise"});id=r.data;ROLE="proprietaire"}
 if(!id)return;
 var e=await SB.from("entreprises").select("*").eq("id",id).single();E=e.data;
 if(!E){BOOT_FINI=true;accueilEtat();if(ROLE=="membre")alert("Votre accès à l’entreprise est en pause (abonnement terminé, ou formule prévue pour moins de personnes). Voyez avec votre patron.");return}
 var md=S.user.user_metadata||{};if(md.siret&&!E.siret){var o={siret:md.siret,adresse:md.adresse||null,forme_juridique:md.forme_juridique||null};await SB.from("entreprises").update(o).eq("id",id);Object.assign(E,o)}
 LOGO=E.logo||"";if(typeof logoVue=="function")logoVue();P.forEach(function(p){$("e_"+p).value=E[COL[p]]||"";$("e_"+p).disabled=ROLE=="membre"});$("e_tvad").checked=!!E.tva_debits;if(typeof majEntMq=="function")setTimeout(majEntMq,0);$("e_tvad").disabled=ROLE=="membre";$("e_notsig").checked=E.notif_signature!==false;$("e_rauto").checked=!!E.relances_auto;$("e_notsig").disabled=ROLE=="membre";if(!$("e_forme").value&&E.forme_juridique)$("e_forme").value=E.forme_juridique;
 var c=await SB.from("catalogue_base").select("corps_metier,designation,unite,prix_indicatif").order("corps_metier");
 if(c.data&&c.data.length){C=c.data.map(function(x){return[x.corps_metier,x.designation,x.unite,+x.prix_indicatif]});if(typeof ajouterMesPrest=="function")ajouterMesPrest(true);rangerCatalogue();chips();cat()}
 await chargerAbo(id);$("e_rauto").disabled=ROLE=="membre"||!niveauPro();BOOT_FINI=true;accueilEtat();
 await docs();$("num").value=nextNum();tot();fillM();accueilEtat();if(typeof equipeRendu=="function")equipeRendu();if(ES=="cha"&&typeof rentabilite=="function")rentabilite();if(location.hash=="#marches"){marches();alertes();dossiers()}if(location.hash=="#dossier")ouvrirDossier(1)}
// Erreurs de connexion et d'inscription, toujours en français (codes de Supabase Auth)
function errCx(e,up){var k=e&&e.code||"",t=e&&e.message||"",st=e&&e.status;
 if(k=="email_not_confirmed"||/not confirmed/i.test(t))return"Votre adresse e-mail n’est pas encore confirmée. Ouvrez l’e-mail envoyé par Kazdom et touchez « Confirmer mon adresse », ou demandez-en un nouveau.";
 if(st==429||/rate_limit/.test(k))return"Trop d’essais à la suite. Attendez quelques minutes, puis réessayez.";
 if(k=="user_already_exists"||k=="email_exists"||/already registered/i.test(t))return"Cette adresse a déjà un compte. Touchez « Se connecter ».";
 if(k=="weak_password")return"Ce mot de passe est trop facile à deviner. Choisissez-en un autre, plus long.";
 if(k=="email_address_invalid"||k=="validation_failed")return"Vérifiez l’adresse e-mail.";
 if(k=="invalid_credentials"||/invalid login/i.test(t))return"E-mail ou mot de passe incorrect.";
 if(!st||/fetch/i.test(t))return"Pas de connexion à Internet. Vérifiez votre réseau, puis réessayez.";
 return up?"Le compte n’a pas pu être créé. Réessayez dans quelques minutes.":"La connexion n’a pas marché. Réessayez dans quelques minutes."}
// Œil des mots de passe (voir / masquer) : agit sur tous les champs du même bloc, et tout se masque au changement d'écran ou à l'envoi
function pwVoir(z,v){z.querySelectorAll(".pw").forEach(function(d){var i=d.querySelector("input"),b=d.querySelector(".pw-v");i.type=v?"text":"password";i.spellcheck=false;i.setAttribute("autocapitalize","off");
 b.setAttribute("aria-label",v?"Masquer le mot de passe":"Voir le mot de passe");b.setAttribute("aria-pressed",v?"true":"false")})}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".pw-v");if(b)pwVoir(b.closest(".pw").parentElement,b.getAttribute("aria-pressed")!="true")});
["c_in","c_up","c_nvv"].forEach(function(i){$(i).addEventListener("click",function(){pwVoir($("c_pw").closest(".pw").parentElement,false)})});
window.addEventListener("hashchange",function(){pwVoir(document,false)});
var REN="";
function renvoi(m){REN=m;$("c_ren").hidden=!m;$("c_ren").disabled=false}
$("c_ren").onclick=async function(){var b=this;if(!REN)return;b.disabled=true;var r;try{r=await SB.auth.resend({type:"signup",email:REN,options:{emailRedirectTo:location.origin+location.pathname}})}catch(e){r={error:e}}
 if(r.error){msg(r.error.status==429?"Un e-mail vient déjà de partir. Attendez une minute, puis réessayez.":errCx(r.error,1));b.disabled=false;return}
 msg("C’est renvoyé. Pensez à regarder dans les courriers indésirables.");setTimeout(function(){b.disabled=false},60000)};
["c_mail","c_pw","c_pw2"].forEach(function(i){$(i).addEventListener("keydown",function(e){if(e.key!="Enter")return;e.preventDefault();var b=$({in:"c_in",up:"c_up",oubli:"c_oue",nv:"c_nvv"}[MODE]);if(b&&!b.disabled)b.click()})});
$("c_in").onclick=async function(){var b=this,m=$("c_mail").value.trim();renvoi("");if(!m||!$("c_pw").value){msg("Indiquez votre e-mail et votre mot de passe.");return}
 b.disabled=true;var r;try{r=await SB.auth.signInWithPassword({email:m,password:$("c_pw").value})}catch(e){r={error:e}}b.disabled=false;
 if(r.error){msg(errCx(r.error));if(r.error.code=="email_not_confirmed"||/not confirmed/i.test(r.error.message))renvoi(m);return}msg("");location.hash=((r.data.user&&r.data.user.user_metadata)||{}).type=="particulier"?"#annonces":"#accueil"};
var CGU_VERSION="2026-12-24";
$("c_up").onclick=async function(){if(!OUVERT)return;var nm=$("c_nom").value.trim();if(!nm){msg(WHO=="p"||INV?"Indiquez votre nom.":"Indiquez le nom de votre entreprise.");return}
 if(!$("c_cgu").checked){msg("Cochez la case pour accepter les conditions d’utilisation et la politique de confidentialité.");return}
 var b=this,ml=$("c_mail").value.trim();renvoi("");
 if(!mailOk(ml)){msg("Vérifiez l’adresse e-mail.");return}
 if($("c_pw").value.length<6){msg("Choisissez un mot de passe d’au moins 6 caractères.");return}
 b.disabled=true;var r;try{r=await SB.auth.signUp({email:ml,password:$("c_pw").value,options:{emailRedirectTo:location.origin+location.pathname,data:INV?{nom:nm,invite:true,cgu:CGU_VERSION}:WHO=="p"?{type:"particulier",nom:nm,cgu:CGU_VERSION}:{lien_artisan:ART_J?ART:undefined,cgu:CGU_VERSION,nom_entreprise:nm,siret:PK.siret||"",adresse:PK.adr||"",forme_juridique:PK.forme||""}}})}catch(e){r={error:e}}b.disabled=false;
 if(r.error){msg(errCx(r.error,1));return}
 if(r.data.session){msg("");location.hash=((r.data.user&&r.data.user.user_metadata)||{}).type=="particulier"?"#annonces":"#accueil"}else msg("Presque fini\u00a0! Un e-mail de confirmation vient de vous être envoyé par Kazdom (contact@kazdom.fr). Ouvrez-le et touchez «\u00a0Confirmer mon adresse\u00a0» : votre compte s’ouvrira. Pensez à regarder dans les courriers indésirables. Si vous avez déjà un compte avec cette adresse, connectez-vous simplement."),renvoi(ml)};
// Mot de passe oublié : même réponse que le compte existe ou non (ne pas révéler qui a un compte)
$("c_oue").onclick=async function(){var b=this,m=$("c_mail").value.trim();if(!mailOk(m)){msg("Indiquez l’adresse e-mail de votre compte.");return}
 b.disabled=true;var r;try{r=await SB.auth.resetPasswordForEmail(m,{redirectTo:location.origin+location.pathname})}catch(e){r={error:e}}
 if(r.error){b.disabled=false;msg(r.error.status==429?"Vous venez déjà de demander un lien. Attendez une minute, puis réessayez.":"L’e-mail n’a pas pu partir. Vérifiez votre connexion, puis réessayez.");return}
 msg("Si un compte existe avec cette adresse, un e-mail vient de partir. Ouvrez-le et touchez « Choisir un nouveau mot de passe ». Pensez à regarder dans les courriers indésirables.");
 setTimeout(function(){b.disabled=false},60000)};
$("c_nvv").onclick=async function(){var b=this,a=$("c_pw").value;
 if(a.length<6){msg("Choisissez un mot de passe d’au moins 6 caractères.");return}
 if(a!=$("c_pw2").value){msg("Les deux mots de passe ne sont pas identiques.");return}
 if(!S){msg("Ce lien n’est plus valable. Revenez à la connexion et demandez-en un nouveau.");$("c_sw").innerHTML='<a href="#motdepasse">Demander un nouveau lien</a>';return}
 b.disabled=true;var r;try{r=await SB.auth.updateUser({password:a})}catch(e){r={error:e}}b.disabled=false;
 if(r.error){var k=r.error.code||"";msg(k=="same_password"?"C’est déjà votre mot de passe actuel. Choisissez-en un autre.":k=="weak_password"?"Ce mot de passe est trop facile à deviner. Choisissez-en un autre, plus long.":"Le mot de passe n’a pas pu être changé. Réessayez, ou demandez un nouveau lien.");return}
 RECUP=false;$("c_pw").value=$("c_pw2").value="";
 try{await SB.auth.signOut({scope:"others"})}catch(e){} // déconnecte les autres appareils
 alert("Votre mot de passe est changé. Vous êtes connecté.");location.hash=estPart()?"#annonces":"#accueil"};
if(LIEN_KO)msg("Ce lien a expiré ou a déjà servi. Connectez-vous, ou touchez « Mot de passe oublié ? » pour recevoir un nouveau lien.");
$("c_g").onclick=function(){SB.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+location.pathname+"#accueil"}})};
$("out").onclick=function(){SB.auth.signOut()};
var NJ={"1000":"Entrepreneur individuel","5498":"EURL","5499":"SARL","5710":"SAS","5720":"SASU","5599":"SA","6540":"SCI"};
function fl(r){var s=r.siege||{};return{nom:r.nom_complet||r.nom_raison_sociale||"",siret:s.siret||"",adr:s.adresse||"",forme:NJ[String(r.nature_juridique)]||""}}
async function rech(q){
 async function get(x){try{var r=await fetch("https://recherche-entreprises.api.gouv.fr/search?q="+encodeURIComponent(q)+"&per_page=5&etat_administratif=A"+x);if(!r.ok)return null;return(await r.json()).results||[]}catch(e){return null}}
 var a=await get("&departement=971,972,973,978");if(a&&a.length)return a;return(await get(""))||[]}
function sug(inp,box,pick){var t;inp.addEventListener("input",function(){if(inp.id=="c_nom"&&(WHO=="p"||INV)){box.innerHTML="";return}clearTimeout(t);var q=inp.value.trim();if(q.length<3){box.innerHTML="";return}
 t=setTimeout(async function(){var rs=await rech(q);if(inp.value.trim()!=q)return;
  box.innerHTML=rs.map(function(r,i){var f=fl(r),s=r.siege||{};return'<button type="button" class="item" data-i="'+i+'"><span>'+esc(f.nom)+'<br><small>SIRET '+esc(f.siret)+' · '+esc((s.code_postal||"")+" "+(s.libelle_commune||""))+'</small></span></button>'}).join("");
  box.onclick=function(e){var b=e.target.closest(".item");if(!b)return;box.innerHTML="";pick(fl(rs[+b.dataset.i]))}},350)})}
sug($("c_nom"),$("c_sug"),function(f){PK=f;$("c_nom").value=f.nom;msg("Entreprise reconnue (SIRET "+f.siret+"). Complétez votre e-mail et votre mot de passe.")});
$("c_nom").addEventListener("input",function(){PK={}});
sug($("e_nom"),$("e_sug"),function(f){$("e_nom").value=f.nom;$("e_siret").value=f.siret;$("e_adr").value=f.adr;EF=f.forme;save();tot()});
var IN={},WHO="e";
function setWho(){document.querySelectorAll("#c_who [data-w]").forEach(function(b){b.classList.toggle("on",b.dataset.w==WHO)});var p=WHO=="p";
 $("c_nl").textContent=p?"Votre nom (pour créer un compte)":"Nom de l’entreprise (pour créer un compte)";$("c_nom").placeholder=p?"Prénom et nom":"Commencez à écrire le nom…";$("c_nom").setAttribute("autocomplete",p?"name":"organization");$("c_sug").innerHTML="";PK={};
 $("c_nl").textContent=p?"Votre prénom et nom":"Nom de l’entreprise";
 $("c_foot").textContent=p?"Gratuit pour les particuliers : publiez vos travaux, les entreprises intéressées vous laissent leurs coordonnées.":essJ()+" jours d’essai gratuit, sans engagement, sans carte bancaire.";modeCx()}
/* Écran de connexion : deux modes, « in » (se connecter) et « up » (créer un compte). Google : bouton masqué tant que la connexion Google n'est pas configurée dans Supabase (GOOGLE=false). */
// Deux autres modes : « oubli » (#motdepasse, demander le lien) et « nv » (retour du lien reçu par e-mail : choisir un nouveau mot de passe).
var MODE="in",MODE_A="",GOOGLE=false;
function modeCx(){var up=MODE=="up",fer=up&&!OUVERT,ou=MODE=="oubli",nv=MODE=="nv";
 if(MODE_A&&MODE_A!=MODE){msg("");renvoi("")}MODE_A=MODE;
 document.querySelector("#v-connexion .cx").classList.toggle("fer",fer);$("c_fer").hidden=!fer;
 document.querySelectorAll("#c_mode [data-m]").forEach(function(b){var on=b.dataset.m==(up?"up":"in");b.classList.toggle("on",on);b.setAttribute("aria-selected",on)});
 $("c_h").textContent=fer?"Kazdom ouvre bientôt":INV&&up?"Rejoindre l’équipe":up?"Créer votre compte":ou?"Mot de passe oublié":nv?"Nouveau mot de passe":"Bon retour sur Kazdom";
 $("c_upb").hidden=$("c_cgul").hidden=$("c_up").hidden=$("c_foot").hidden=!up;$("c_in").hidden=MODE!="in";$("c_oub").hidden=MODE!="in";
 $("c_mode").hidden=ou||nv;if(ART_J)$("c_who").hidden=$("c_whol").hidden=true;else if(!INV)$("c_who").hidden=$("c_whol").hidden=false;if($("c_art").textContent)$("c_art").hidden=ou||nv||!!S;$("c_oui").hidden=$("c_oue").hidden=!ou;$("c_nvv").hidden=$("c_pw2").hidden=$("c_pw2l").hidden=!nv;$("c_dem").hidden=!up;
 $("c_mail").hidden=$("c_maill").hidden=nv;$("c_pw").hidden=$("c_pwl").hidden=ou;
 $("c_g").hidden=$("c_ou").hidden=!GOOGLE||ou||nv||(up&&(WHO=="p"||!!INV));
 $("c_pwl").textContent=up?"Mot de passe (6 caractères minimum)":nv?"Nouveau mot de passe (6 caractères minimum)":"Mot de passe";$("c_pw").setAttribute("autocomplete",up||nv?"new-password":"current-password");
 $("c_sw").innerHTML=nv?"":ou?'<a href="#connexion">← Retour à la connexion</a>':up?'Déjà un compte ? <a href="#connexion">Se connecter</a>':'Pas encore de compte ? <a href="#inscription">Créer un compte</a>'}
$("c_who").onclick=function(e){var w=e.target.dataset.w;if(w){WHO=w;setWho()}};
function telOk(t){return(t||"").replace(/[^\d+]/g,"")}
function mailOk(m){return/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(m||"")}
