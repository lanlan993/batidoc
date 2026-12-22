// Kazdom — modèles de devis et « Mes prestations » (choix de l'utilisateur, 21/12/2026 : gagner du temps).
// MES PRESTATIONS : l'étoile ☆ d'une ligne du document garde la prestation (désignation, unité, prix) dans le catalogue de
// l'entreprise (table `catalogue_entreprise`) ; elle apparaît en premier : lot « ⭐ Mes prestations » du catalogue et en tête de
// la recherche. ★ : prix ou unité changés → mis à jour ; sinon → retirée (confirmation).
// MODÈLES DE DEVIS (table `modeles_devis`) : dans « Lignes du document » d'un devis, bloc repliable « 📋 Modèles de devis » :
// enregistrer les lots et les lignes sous un nom, les reprendre (« Utiliser » : remplace un devis vide, sinon ajoute à la suite),
// supprimer. Ni client, ni chantier, ni prix figés : les lignes restent modifiables après.
var MP="Mes prestations",MESP=[],MDL=[],MDL_CLE=null;
LOT_DE[MP]=MP;ORD_C[MP]=-1;
function enLigneMdl(){return!!(typeof S!="undefined"&&S&&typeof E!="undefined"&&E&&!(typeof DEMO!="undefined"&&DEMO))}
// ---------- Mes prestations ----------
function ajouterMesPrest(sansDessin){C=C.filter(function(c){return c[0]!=MP});MESP.slice().reverse().forEach(function(x){C.unshift([MP,x.designation,x.unite,+x.prix])});rangerCatalogue();if(!sansDessin){chips();cat()}}
async function chargerMesPrest(){if(!enLigneMdl()){MESP=[];return}var r=await SB.from("catalogue_entreprise").select("id,designation,unite,prix").eq("entreprise_id",E.id).order("designation");if(r.error)return;MESP=r.data||[];ajouterMesPrest()}
var lotsDispo0=lotsDispo;lotsDispo=function(){var l=lotsDispo0().filter(function(x){return x[0]!=MP});if(MESP.length)l.unshift([MP,"⭐"]);return l};
function cleP(t){return String(t||"").trim().toLowerCase()}
function maPrest(l){var k=cleP(l.l);return MESP.find(function(x){return cleP(x.designation)==k})}
function favBtn(i){var l=L[i];if(!enLigneMdl()||!l||l.t||l.a!=null||!cleP(l.l))return"";var on=!!maPrest(l);return'<button class="mv fav'+(on?' on':'')+'" type="button" data-fav="'+i+'" aria-pressed="'+on+'" aria-label="'+(on?"Dans mes prestations":"Garder dans mes prestations")+'" title="'+(on?"Dans mes prestations":"Garder dans mes prestations")+'">'+(on?"★":"☆")+'</button>'}
async function basculerFav(i){var l=L[i];if(!l)return;var x=maPrest(l),r,msg;
 if(x&&(+x.prix==+l.p)&&x.unite==(l.u||"u")){if(!confirm("Retirer « "+x.designation+" » de vos prestations ?"))return;r=await SB.from("catalogue_entreprise").delete().eq("id",x.id);msg="Retirée de vos prestations"}
 else if(x){r=await SB.from("catalogue_entreprise").update({prix:+l.p||0,unite:l.u||"u"}).eq("id",x.id);msg="Prix mis à jour dans vos prestations : "+eur(+l.p||0)}
 else{r=await SB.from("catalogue_entreprise").insert({entreprise_id:E.id,corps_metier:MP,designation:String(l.l).trim().slice(0,300),unite:(l.u||"u").slice(0,20),prix:+l.p||0});msg="⭐ Gardée dans vos prestations"}
 if(r.error){if(typeof toastDev=="function")toastDev(/policy|security/i.test(r.error.message)?"Abonnement requis":"Erreur, réessayez");return}
 await chargerMesPrest();lines();if(typeof toastDev=="function")toastDev(msg)}
$("lines").addEventListener("click",function(e){var b=e.target.closest("[data-fav]");if(b){e.stopPropagation();basculerFav(+b.dataset.fav)}},true);
// ---------- Modèles de devis ----------
async function chargerModeles(){if(!enLigneMdl()){MDL=[];return}var r=await SB.from("modeles_devis").select("id,nom,lignes").eq("entreprise_id",E.id).order("nom");if(r.error)return;MDL=r.data||[];MDL_CLE=null;majModeles()}
function resumeModele(m){var ls=m.lignes||[],nl=0,nt=0,ht=0;ls.forEach(function(l){if(l.t)nt++;else{nl++;ht=rd(ht+(+l.q||0)*(+l.p||0))}});return(nt?nt+" lot"+(nt>1?"s":"")+" · ":"")+nl+" ligne"+(nl>1?"s":"")+" · "+eur(ht)+" HT"}
function majModeles(off){var d=$("mdl");if(!d)return;var vis=enLigneMdl()&&$("type").value=="Devis"&&!off;d.hidden=!vis;if(!vis)return;
 var cle=MDL.map(function(m){return m.id+m.nom}).join("|");if(cle==MDL_CLE&&$("mdl_l").innerHTML)return;MDL_CLE=cle;
 $("mdl_r").textContent=MDL.length?MDL.length+" modèle"+(MDL.length>1?"s":""):"";
 $("mdl_l").innerHTML=MDL.length?MDL.map(function(m){return'<div class="item"><span>📋 '+esc(m.nom)+'<br><small>'+resumeModele(m)+'</small></span><span><button class="chip" type="button" data-mdu="'+m.id+'">Utiliser</button> <button class="x" type="button" data-mdx="'+m.id+'" aria-label="Supprimer le modèle '+esc(m.nom)+'">×</button></span></div>'}).join(""):'<p class="note">Aucun modèle pour l’instant.</p>'}
function lignesModele(){return L.filter(function(l){return l.a==null&&!l.av}).map(function(l){return l.t?{t:true,l:String(l.l||"")}:{l:String(l.l||""),u:l.u||"u",q:+l.q||0,p:+l.p||0}})}
$("mdl").addEventListener("click",async function(e){var m=function(t){$("mdl_m").textContent=t},b=e.target.closest("button");if(!b)return;
 if(b.id=="mdl_sv"){var nom=$("mdl_n").value.trim(),ls=lignesModele();if(!nom){m("Donnez un nom au modèle.");$("mdl_n").focus();return}if(!ls.some(function(l){return!l.t})){m("Ajoutez d’abord des prestations au devis.");return}
  b.disabled=true;var r=await SB.from("modeles_devis").insert({entreprise_id:E.id,nom:nom,lignes:ls});b.disabled=false;
  if(r.error){m(/duplicate|unique/i.test(r.error.message)?"Un modèle porte déjà ce nom.":/policy|security/i.test(r.error.message)?"Abonnement requis pour enregistrer un modèle.":"Le modèle n’a pas pu être enregistré.");return}
  $("mdl_n").value="";await chargerModeles();m("Modèle « "+nom+" » enregistré ✓");return}
 if(b.dataset.mdx){var x=MDL.find(function(y){return y.id==b.dataset.mdx});if(!x||!confirm("Supprimer le modèle « "+x.nom+" » ?"))return;await SB.from("modeles_devis").delete().eq("id",x.id);await chargerModeles();m("Modèle supprimé.");return}
 if(b.dataset.mdu){var md=MDL.find(function(y){return y.id==b.dataset.mdu});if(!md)return;var plein=L.some(function(l){return!l.t&&(cleP(l.l)||+l.p)});
  if(plein&&!confirm("Ajouter les lignes du modèle « "+md.nom+" » à la suite de ce devis ?"))return;
  var nv=(md.lignes||[]).map(function(l){return l.t?{t:true,l:l.l}:{l:l.l,u:l.u||"u",q:+l.q||0,p:+l.p||0}});L=plein?L.concat(nv):nv;lines();
  m("Modèle « "+md.nom+" » repris : vérifiez les quantités et les prix.");if(typeof toastDev=="function")toastDev("Modèle « "+md.nom+" » ajouté")}});
// Rechargés avec les documents
(function(){var dc=docs;docs=async function(){try{await Promise.all([chargerModeles(),chargerMesPrest()])}catch(x){}return dc.apply(this,arguments)}})();
