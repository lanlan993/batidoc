// Kazdom — dossiers de réponse aux marchés
var DID=null,DS=null,PC=[],ST={en_cours:"En cours",depose:"Déposé",gagne:"Gagné",perdu:"Perdu"};
var dmT;function dmsg(t,keep){var m=$("d_m");clearTimeout(dmT);m.textContent=t||"";m.hidden=!t;if(t&&!keep)dmT=setTimeout(function(){m.hidden=true},3500)}
async function creerDossier(m,btn){
 if(!E){location.hash="#connexion";return}
 if(!AB){alert("Votre période d’essai est terminée. Choisissez une formule pour préparer vos réponses aux marchés.");return}
 if(btn){btn.disabled=true;btn.textContent="Ouverture…"}
 var r=await SB.rpc("creer_dossier",{p_entreprise:E.id,p_marche:m.id});
 if(btn){btn.disabled=false;btn.textContent="Répondre"}
 if(r.error||!r.data){alert(/abonnement_inactif/.test(r.error&&r.error.message)?"Votre période d’essai est terminée. Choisissez une formule pour continuer.":/formule_equipe_requise/.test(r.error&&r.error.message)?"Les dossiers de réponse sont inclus dans la formule Équipe.":"Impossible de créer le dossier. Vérifiez votre connexion et réessayez.");return}
 DID=r.data;if(location.hash=="#dossier")ouvrirDossier();else location.hash="#dossier"}
// Un seul chargement à la fois ; reste = fin de connexion (compte.js) : ne pas recharger un dossier déjà affiché, cela effaçait la case tout juste cochée
var DCH=null,DSE=null;
function ouvrirDossier(reste){var e=E&&E.id;if(DCH&&DCH.id==DID&&DCH.e==e)return DCH.p;if(reste&&DS&&DS.id==DID&&DSE==e)return Promise.resolve();
 var c={e:e};DCH=c;c.p=lireDossier(c).finally(function(){if(DCH===c)DCH=null});return c.p}
async function lireDossier(c){
 if(!DID){try{DID=localStorage.getItem("bd_did")}catch(x){}}
 if(!DID){location.hash="#marches";return}
 c.id=DID;try{localStorage.setItem("bd_did",DID)}catch(x){}
 $("d_c").innerHTML='<div class="card"><p class="note">Chargement du dossier…</p></div>';
 var r=await SB.from("dossiers").select("id,statut,notes,memoire,zip_le,marches(id,titre,acheteur,territoire,date_limite,limite_avis,url,url_dce,url_depot),dossier_pieces(*)").eq("id",DID).maybeSingle();
 if(DCH!==c)return;
 if(r.error){$("d_c").innerHTML='<div class="card"><p class="note">Impossible de charger le dossier. Vérifiez votre connexion, puis rechargez la page.</p></div>';return}
 if(!r.data){DID=null;try{localStorage.removeItem("bd_did")}catch(x){}location.hash="#marches";return}
 DS=r.data;DSE=c.e;PC=DS.dossier_pieces.sort(function(a,b){return rangEt(a.categorie)-rangEt(b.categorie)||a.position-b.position});DSO=null;rendu()}
// Page refaite le 23/12/2026 (demande de l'utilisateur) : carte du marché (date limite, pièces prêtes), puis 4 étapes repliables.
// Le dépôt passe avant « Si vous êtes retenu » ; DSO = étapes ouvertes (au départ : aucune, choix de l'utilisateur du 23/12/2026).
var DSO=null,ETD=["Candidature","Offre","Dépôt","Si vous êtes retenu"],ETA=["Présentez votre entreprise","Vos prix et votre méthode","Envoyez votre offre à temps","À préparer seulement si vous gagnez"];
function nomEt(c){return String(c||"").replace(/^\d+\.\s*/,"")}
function rangEt(c){var i=ETD.indexOf(nomEt(c));return i<0?9:i}
function lienPiece(p){var u=p.url_aide||"";return okurl(u)?'<a class="ds-l" href="'+esc(u)+'" target="_blank" rel="noopener">'+(p.code=="urssaf"?"Aller sur urssaf.fr":p.code=="fisc"?"Aller sur impots.gouv.fr":p.code=="conges"?"Aller sur congesbtp-ag.fr":"Formulaire officiel")+' ↗</a>':""}
// Dossier de l'acheteur (DCE) : lien lu dans l'avis BOAMP (marches.url_dce, url_depot). direct = page du marché, sinon accueil de la plateforme.
function lienDce(m){var u=okurl(m.url_dce)?m.url_dce:okurl(m.url_depot)?m.url_depot:"",d=u&&u==m.url_dce&&/^https?:\/\/[^\/]+\/./.test(u),h=u.replace(/^https?:\/\/(www\.)?/,"").split(/[\/?#]/)[0];return{u:u,direct:!!d,hote:h}}
function carteDce(m){var l=lienDce(m),av=okurl(m.url)?m.url:"";
 if(!l.u&&!av)return"";
 return'<div class="card ds-dce"><h2>📂 Le dossier de l’acheteur</h2><p>Les documents de l’offre (acte d’engagement, DPGF, règlement…) sont fournis par l’acheteur, gratuitement.</p>'
 +'<a class="btn sm" href="'+esc(l.u||av)+'" target="_blank" rel="noopener">'+(l.direct?"Récupérer les documents":l.u?"Ouvrir le site de l’acheteur":"Chercher le lien dans l’avis officiel")+'</a>'
 +(l.u?'<p class="note">Sur '+esc(l.hote)+'. '+(l.direct?"":"Cherchez-y ce marché par son titre ou par le nom de l’acheteur. ")+'Le site peut demander de créer un compte : créez-le, vous serez prévenu si l’acheteur modifie le dossier.</p>':'<p class="note">Dans l’avis, cherchez « profil d’acheteur » ou « documents de la consultation ».</p>')
 +'<details class="ds-lx"><summary>Que contient ce dossier ?</summary><dl><dt>RC, règlement de consultation</dt><dd>Les pièces demandées et les critères de notation. À lire en premier.</dd><dt>AE, acte d’engagement</dt><dd>Le contrat à remplir, avec votre prix.</dd><dt>DPGF, BPU ou DQE</dt><dd>Le tableau de prix à remplir, souvent un fichier Excel.</dd><dt>CCTP</dt><dd>La description technique des travaux.</dd><dt>CCAP</dt><dd>Les règles du contrat : délais, paiement, pénalités.</dd></dl></details></div>'}
function sourcePiece(p,m){var l=lienDce(m);
 if(p.code=="ae"||p.code=="prix")return l.u?'<a class="ds-l" href="'+esc(l.u)+'" target="_blank" rel="noopener">Dans le dossier de l’acheteur ↗</a>':'<span class="ds-w">Dans le dossier de l’acheteur</span>';
 if(p.code=="memoire")return'<button type="button" class="ds-l" data-mto="1">✍️ '+(DS.memoire?"Continuer mon mémoire":"Préparer mon mémoire")+'</button>';
 if(p.code=="planning")return'<span class="ds-w">✍️ À rédiger par vous</span>';
 if(p.code=="depot"&&okurl(m.url_depot||m.url_dce))return'<a class="ds-l" href="'+esc(m.url_depot||m.url_dce)+'" target="_blank" rel="noopener">Site où déposer l’offre ↗</a>';
 return""}
function pieceD(p,i,m){var a=(p.fichier_path?'<span class="ds-f"><button type="button" class="ds-l" data-o="'+i+'">📎 '+esc(p.fichier_nom||"fichier")+'</button><button type="button" class="x" data-x="'+i+'" aria-label="Retirer le fichier">×</button></span>':"")+lienPiece(p)+sourcePiece(p,m)
  +(p.code=="prix"?'<button type="button" class="ds-l" data-q="1">Créer un devis Kazdom</button>':"")+(p.code=="depot"&&okurl(m.url)?'<a class="ds-l" href="'+esc(m.url)+'" target="_blank" rel="noopener">Voir l’avis officiel ↗</a>':"");
 return'<div class="ds-p'+(p.fait?" ok":"")+'"><input type="checkbox" id="ds_f'+i+'" data-f="'+i+'"'+(p.fait?" checked":"")+'><div class="ds-t"><label for="ds_f'+i+'">'+esc(p.libelle)+(p.obligatoire?"":' <span class="ds-o">selon l’avis</span>')+'</label><p>'+(p.code=="depot"?(p.fichier_path?"Votre preuve de dépôt est gardée ici.":"Une fois l’offre déposée, joignez l’accusé de réception avec 📎 : le dossier passera à « Déposé »."):esc(p.aide||""))+'</p>'+(a?'<div class="ds-a">'+a+'</div>':"")+'</div>'
  +(p.fichier_path?"":'<label class="ds-j" title="Joindre un fichier"><span aria-hidden="true">📎</span><input type="file" class="vh" data-u="'+i+'" aria-label="Joindre un fichier : '+esc(p.libelle)+'"></label>')+'</div>'}
function rendu(){
 var m=DS.marches||{titre:"Marché"},ob=PC.filter(function(p){return p.obligatoire}),ok=ob.filter(function(p){return p.fait}).length,ms=m.date_limite?new Date(m.date_limite)-Date.now():null,j=ms==null?null:Math.floor(ms/864e5),E4=[];
 PC.forEach(function(p,i){var n=nomEt(p.categorie),e=E4.filter(function(x){return x.n==n})[0];if(!e)E4.push(e={n:n,l:[]});e.l.push(i)});
 E4.forEach(function(e){var o=e.l.filter(function(i){return PC[i].obligatoire});e.t=o.length;e.ok=o.filter(function(i){return PC[i].fait}).length;e.fini=e.t>0&&e.ok==e.t});
 if(!DSO)DSO={};
 var h='<div class="card ds-h"><p class="kick">Dossier de réponse</p><h2>'+esc(m.titre)+'</h2><p class="note">'+esc(m.acheteur||"")+'</p>'
 +'<div class="ds-c"><div'+(j!=null&&j<=7?' class="al"':'')+'><small>Date limite</small><b>'+(m.date_limite?new Date(m.date_limite).toLocaleDateString("fr-FR"):"Voir l’avis")+'</b><small>'+(j==null?"&nbsp;":ms<=0?"dépassée":j==0?"moins de 24 h":j+" jour"+(j>1?"s":"")+" restant"+(j>1?"s":""))+'</small></div>'
 +'<div><small>Pièces prêtes</small><b>'+ok+' sur '+ob.length+'</b><div class="bar2" role="presentation"><i style="width:'+(ob.length?Math.round(100*ok/ob.length):0)+'%"></i></div></div></div>'
 +'<div class="ds-s"><label for="d_st">Où en êtes-vous ?</label><select id="d_st">'+Object.keys(ST).map(function(k){return'<option value="'+k+'"'+(k==DS.statut?' selected':'')+'>'+ST[k]+'</option>'}).join("")+'</select></div>'
 +(okurl(m.url)?'<a class="btn o sm" href="'+esc(m.url)+'" target="_blank" rel="noopener">Voir l’avis officiel</a>':'')
 +'<p class="note">Cochez une pièce quand elle est prête, touchez 📎 pour joindre le fichier. Cette liste est un aide-mémoire : seuls l’avis et le règlement de consultation font foi.</p></div>';
 h+=carteDce(m);
 h+=E4.map(function(e,k){return'<details class="card ds-e'+(e.fini?" fini":"")+'" data-et="'+esc(e.n)+'"'+(DSO[e.n]?" open":"")+'><summary><span class="ds-n" aria-hidden="true">'+(e.fini?"✓":k+1)+'</span><span class="ds-st"><b>'+esc(e.n)+'</b><small>'+esc(ETA[ETD.indexOf(e.n)]||"")+'</small></span><span class="ds-nb" aria-label="'+e.ok+' pièces prêtes sur '+e.t+'">'+e.ok+'/'+e.t+'</span></summary>'+(e.n=="Dépôt"?blocDepot(m):"")+e.l.map(function(i){return pieceD(PC[i],i,m)}).join("")+'</details>'}).join("");
 h+=carteZip();
 h+='<div class="card"><h2>Notes</h2><textarea id="d_n" aria-label="Notes" placeholder="Questions à poser à l’acheteur, idées pour le mémoire…">'+esc(DS.notes||"")+'</textarea><p class="note">Enregistré automatiquement quand vous quittez le champ.</p></div>'
 +'<div class="ds-del"><button type="button" class="ds-l" data-del="1">Supprimer ce dossier</button><p class="note">Supprime la liste et les fichiers joints. Le marché reste visible.</p></div>';
 $("d_c").innerHTML=h}
$("d_c").addEventListener("toggle",function(e){var n=e.target.dataset&&e.target.dataset.et;if(n&&DSO&&e.target.isConnected){if(e.target.open)DSO[n]=1;else delete DSO[n]}},true);
$("d_c").onchange=async function(e){var t=e.target,d=t.dataset,p,r;
 if(t.id=="d_st"){var old=DS.statut;r=await SB.from("dossiers").update({statut:t.value}).eq("id",DS.id);if(r.error){t.value=old;dmsg("Statut non enregistré. Réessayez.");return}DS.statut=t.value;dmsg("Statut enregistré ✓");rendu()}
 else if(t.id=="d_n"){r=await SB.from("dossiers").update({notes:t.value}).eq("id",DS.id);if(r.error){dmsg("Notes non enregistrées. Réessayez.");return}DS.notes=t.value;dmsg("Notes enregistrées ✓")}
 else if(d.f!=null){p=PC[+d.f];r=await SB.from("dossier_pieces").update({fait:t.checked}).eq("id",p.id);if(r.error){t.checked=!t.checked;dmsg("Non enregistré. Réessayez.");return}p.fait=t.checked;rendu()}
 else if(d.u!=null){p=PC[+d.u];var f=t.files[0];if(!f)return;
  if(f.size>10485760){t.value="";dmsg("Fichier trop lourd (10 Mo maximum).");return}
  dmsg("Envoi de « "+f.name+" »…",1);
  var path=E.id+"/"+DS.id+"/"+p.code+"-"+Date.now()+"-"+f.name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\w.\-]+/g,"_").slice(-80),u=await SB.storage.from("dossiers").upload(path,f,{contentType:f.type||"application/octet-stream"});
  if(u.error){t.value="";dmsg("Envoi impossible. Vérifiez votre connexion et réessayez.");return}
  r=await SB.from("dossier_pieces").update({fichier_path:path,fichier_nom:f.name,fait:true}).eq("id",p.id);
  if(r.error){await SB.storage.from("dossiers").remove([path]);dmsg("Envoi impossible. Réessayez.");return}
  p.fichier_path=path;p.fichier_nom=f.name;p.fait=true;var fm="Fichier joint ✓";
  // Accusé de réception joint : le dossier passe à « Déposé »
  if(p.code=="depot"&&DS.statut=="en_cours"){r=await SB.from("dossiers").update({statut:"depose"}).eq("id",DS.id);if(r.error)fm="Accusé joint. Le statut n’a pas pu changer : choisissez « Déposé » en haut.";else{DS.statut="depose";fm="Accusé joint, dossier déposé ✓"}}
  dmsg(fm);rendu()}};
$("d_c").onclick=async function(e){var d=e.target.dataset,p,r;
 if(d.o!=null){p=PC[+d.o];var w=window.open("","_blank"),s=await SB.storage.from("dossiers").createSignedUrl(p.fichier_path,300);if(s.data&&w)w.location=s.data.signedUrl;else{if(w)w.close();dmsg("Impossible d’ouvrir le fichier.")}}
 else if(d.x!=null){p=PC[+d.x];if(!confirm("Retirer « "+(p.fichier_nom||"ce fichier")+" » du dossier ?"))return;
  r=await SB.from("dossier_pieces").update({fichier_path:null,fichier_nom:null}).eq("id",p.id);if(r.error){dmsg("Impossible de retirer le fichier. Réessayez.");return}
  await SB.storage.from("dossiers").remove([p.fichier_path]);p.fichier_path=null;p.fichier_nom=null;dmsg("Fichier retiré");rendu()}
 else if(d.del!=null){if(!confirm("Supprimer ce dossier et tous ses fichiers joints ? Cette action est définitive."))return;
  var fs=PC.filter(function(x){return x.fichier_path}).map(function(x){return x.fichier_path});
  r=await SB.from("dossiers").delete().eq("id",DS.id);if(r.error){dmsg("Suppression impossible. Réessayez.");return}
  if(fs.length)await SB.storage.from("dossiers").remove(fs);
  DID=null;DS=null;PC=[];try{localStorage.removeItem("bd_did")}catch(x){}location.hash="#marches"}
 else if(d.q!=null){if(L.length&&!confirm("Le document ouvert dans « Mon espace » va être remplacé par un nouveau devis. Pensez à l’enregistrer avant. Continuer ?"))return;
  var m=DS.marches||{},i=TERR.indexOf(m.territoire);$("type").value="Devis";if(typeof ongletEspace=="function")ongletEspace("doc");$("nw").click();$("cli").value=m.acheteur||"";$("cha").value=(m.titre||"").slice(0,120);if(i>-1){$("terr").selectedIndex=i;$("terr").onchange()}tot();location.hash="#espace"}};
// En haut de la page Marchés : dossiers en cours d'abord, 3 visibles puis « Voir tous mes dossiers » (demande de l'utilisateur, 23/12/2026)
var DSL=[],DST=false;
async function dossiers(){if(!E)return;
 var r=await SB.from("dossiers").select("id,statut,marches(titre,date_limite),dossier_pieces(obligatoire,fait)").eq("entreprise_id",E.id).order("created_at",{ascending:false});
 if(r.error)return;DSL=(r.data||[]).filter(function(d){return d.statut=="en_cours"}).concat((r.data||[]).filter(function(d){return d.statut!="en_cours"}));listeDossiers()}
function listeDossiers(){$("ds_c").hidden=!DSL.length;
 $("ds_l").innerHTML=(DST?DSL:DSL.slice(0,3)).map(function(d){var ps=(d.dossier_pieces||[]).filter(function(p){return p.obligatoire}),ok=ps.filter(function(p){return p.fait}).length,m=d.marches||{};
  return'<div class="item"><span><b>'+esc(m.titre||"Marché")+'</b><small>'+ST[d.statut]+' · '+ok+'/'+ps.length+' pièces'+(d.statut=="en_cours"&&m.date_limite?' · limite '+new Date(m.date_limite).toLocaleDateString("fr-FR"):"")+'</small></span><button class="chip" type="button" data-g="'+d.id+'">Ouvrir</button></div>'}).join("")
 +(DSL.length>3?'<button type="button" class="ds-l ds-tt" data-dt="1" aria-expanded="'+DST+'">'+(DST?"Réduire la liste":"Voir tous mes dossiers ("+DSL.length+")")+'</button>':"")}
$("ds_l").onclick=function(e){if(e.target.dataset.dt){DST=!DST;listeDossiers();return}var g=e.target.dataset.g;if(g){DID=g;location.hash="#dossier"}};
