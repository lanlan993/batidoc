// BatiDoc — dossiers de réponse aux marchés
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
async function ouvrirDossier(){
 if(!DID){try{DID=localStorage.getItem("bd_did")}catch(x){}}
 if(!DID){location.hash="#marches";return}
 try{localStorage.setItem("bd_did",DID)}catch(x){}
 $("d_c").innerHTML='<div class="card"><p class="note">Chargement du dossier…</p></div>';
 var r=await SB.from("dossiers").select("id,statut,notes,marches(id,titre,acheteur,territoire,date_limite,url),dossier_pieces(*)").eq("id",DID).maybeSingle();
 if(r.error){$("d_c").innerHTML='<div class="card"><p class="note">Impossible de charger le dossier. Vérifiez votre connexion, puis rechargez la page.</p></div>';return}
 if(!r.data){DID=null;try{localStorage.removeItem("bd_did")}catch(x){}location.hash="#marches";return}
 DS=r.data;PC=DS.dossier_pieces.sort(function(a,b){return a.position-b.position});rendu()}
function rendu(){
 var m=DS.marches||{titre:"Marché"},ob=PC.filter(function(p){return p.obligatoire}),ok=ob.filter(function(p){return p.fait}).length,j=m.date_limite?Math.ceil((new Date(m.date_limite)-Date.now())/864e5):null;
 var h='<div class="card"><h2>'+esc(m.titre)+'</h2><p class="note">'+esc(m.acheteur||"")+(j!=null?' · '+(j>=0?'date limite le '+new Date(m.date_limite).toLocaleDateString("fr-FR")+' ('+j+' jour'+(j>1?'s':'')+' restant'+(j>1?'s':'')+')':'date limite dépassée'):'')+'</p><div class="bar2"><i style="width:'+(ob.length?Math.round(100*ok/ob.length):0)+'%"></i></div><p class="note">'+ok+' pièce(s) obligatoire(s) prête(s) sur '+ob.length+'</p>'
 +'<div class="row"><div><label for="d_st">Statut du dossier</label><select id="d_st">'+Object.keys(ST).map(function(k){return'<option value="'+k+'"'+(k==DS.statut?' selected':'')+'>'+ST[k]+'</option>'}).join("")+'</select></div></div>'
 +(okurl(m.url)?'<p><a href="'+esc(m.url)+'" target="_blank" rel="noopener">Voir l’avis officiel</a></p>':'')
 +'<p class="note">Cette liste est un aide-mémoire. Seuls l’avis et le règlement de consultation font foi.</p></div>';
 var cat="";
 PC.forEach(function(p,i){
  if(p.categorie!=cat){if(cat)h+='</div>';cat=p.categorie;h+='<div class="card"><h2>'+esc(cat)+'</h2>'}
  h+='<div class="line"><label style="display:flex;gap:10px;align-items:flex-start;color:var(--tx);font-size:15px"><input type="checkbox" style="width:auto;margin-top:4px" data-f="'+i+'"'+(p.fait?' checked':'')+'><span><b>'+esc(p.libelle)+'</b>'+(p.obligatoire?'':' <small class="note">(selon l’avis)</small>')+'<br><small class="note">'+esc(p.aide||"")+'</small></span></label>'
  +'<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0 0 30px">'
  +(p.fichier_path?'<button class="chip" data-o="'+i+'">Ouvrir « '+esc(p.fichier_nom||"fichier")+' »</button><button class="chip" data-x="'+i+'">Retirer</button>':'<label class="chip" style="display:inline-block;margin:0;color:var(--tx);font-size:13px;position:relative">Joindre un fichier<input type="file" class="vh" data-u="'+i+'"></label>')
  +(okurl(p.url_aide)?'<a href="'+esc(p.url_aide)+'" target="_blank" rel="noopener">Modèle officiel</a>':'')
  +(p.code=="prix"?'<button class="chip" data-q="1">Créer un devis BatiDoc</button>':'')+'</div></div>'});
 if(cat)h+='</div>';
 h+='<div class="card"><h2>Notes</h2><textarea id="d_n" placeholder="Questions à poser à l’acheteur, idées pour le mémoire…">'+esc(DS.notes||"")+'</textarea><p class="note">Enregistré automatiquement quand vous quittez le champ.</p></div>'
 +'<div class="card"><button class="btn sm danger" data-del="1">Supprimer ce dossier</button><p class="note">Supprime la checklist et les fichiers joints. Le marché reste dans la liste.</p></div>';
 $("d_c").innerHTML=h}
$("d_c").onchange=async function(e){var t=e.target,d=t.dataset,p,r;
 if(t.id=="d_st"){var old=DS.statut;r=await SB.from("dossiers").update({statut:t.value}).eq("id",DS.id);if(r.error){t.value=old;dmsg("Statut non enregistré. Réessayez.");return}DS.statut=t.value;dmsg("Statut enregistré ✓")}
 else if(t.id=="d_n"){r=await SB.from("dossiers").update({notes:t.value}).eq("id",DS.id);if(r.error){dmsg("Notes non enregistrées. Réessayez.");return}DS.notes=t.value;dmsg("Notes enregistrées ✓")}
 else if(d.f!=null){p=PC[+d.f];r=await SB.from("dossier_pieces").update({fait:t.checked}).eq("id",p.id);if(r.error){t.checked=!t.checked;dmsg("Non enregistré. Réessayez.");return}p.fait=t.checked;rendu()}
 else if(d.u!=null){p=PC[+d.u];var f=t.files[0];if(!f)return;
  if(f.size>10485760){t.value="";dmsg("Fichier trop lourd (10 Mo maximum).");return}
  dmsg("Envoi de « "+f.name+" »…",1);
  var path=E.id+"/"+DS.id+"/"+p.code+"-"+Date.now()+"-"+f.name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\w.\-]+/g,"_").slice(-80),u=await SB.storage.from("dossiers").upload(path,f,{contentType:f.type||"application/octet-stream"});
  if(u.error){t.value="";dmsg("Envoi impossible. Vérifiez votre connexion et réessayez.");return}
  r=await SB.from("dossier_pieces").update({fichier_path:path,fichier_nom:f.name,fait:true}).eq("id",p.id);
  if(r.error){await SB.storage.from("dossiers").remove([path]);dmsg("Envoi impossible. Réessayez.");return}
  p.fichier_path=path;p.fichier_nom=f.name;p.fait=true;dmsg("Fichier joint ✓");rendu()}};
$("d_c").onclick=async function(e){var d=e.target.dataset,p,r;
 if(d.o!=null){p=PC[+d.o];var w=window.open("","_blank"),s=await SB.storage.from("dossiers").createSignedUrl(p.fichier_path,300);if(s.data&&w)w.location=s.data.signedUrl;else{if(w)w.close();dmsg("Impossible d’ouvrir le fichier.")}}
 else if(d.x!=null){p=PC[+d.x];if(!confirm("Retirer « "+(p.fichier_nom||"ce fichier")+" » du dossier ?"))return;
  r=await SB.from("dossier_pieces").update({fichier_path:null,fichier_nom:null}).eq("id",p.id);if(r.error){dmsg("Impossible de retirer le fichier. Réessayez.");return}
  await SB.storage.from("dossiers").remove([p.fichier_path]);p.fichier_path=null;p.fichier_nom=null;dmsg("Fichier retiré");rendu()}
 else if(d.del!=null){if(!confirm("Supprimer ce dossier et tous ses fichiers joints ? Cette action est définitive."))return;
  var fs=PC.filter(function(x){return x.fichier_path}).map(function(x){return x.fichier_path});
  r=await SB.from("dossiers").delete().eq("id",DS.id);if(r.error){dmsg("Suppression impossible. Réessayez.");return}
  if(fs.length)await SB.storage.from("dossiers").remove(fs);
  DID=null;DS=null;PC=[];try{localStorage.removeItem("bd_did")}catch(x){}location.hash="#marches"}
 else if(d.q!=null){if(L.length&&!confirm("Le document ouvert dans « Mon espace » va être remplacé par un nouveau devis. Pensez à l’enregistrer avant. Continuer ?"))return;
  var m=DS.marches||{},i=TERR.indexOf(m.territoire);$("type").value="Devis";if(typeof ongletEspace=="function")ongletEspace("doc");$("nw").click();$("cli").value=m.acheteur||"";$("cha").value=(m.titre||"").slice(0,120);if(i>-1){$("terr").selectedIndex=i;$("terr").onchange()}tot();location.hash="#espace"}};
async function dossiers(){if(!E)return;
 var r=await SB.from("dossiers").select("id,statut,marches(titre),dossier_pieces(obligatoire,fait)").eq("entreprise_id",E.id).order("created_at",{ascending:false});
 $("ds_l").innerHTML=(r.data||[]).map(function(d){var ps=(d.dossier_pieces||[]).filter(function(p){return p.obligatoire}),ok=ps.filter(function(p){return p.fait}).length;return'<div class="item"><span><b>'+esc(d.marches?d.marches.titre:"Marché")+'</b><br><small>'+ST[d.statut]+' · '+ok+'/'+ps.length+' pièces prêtes</small></span><button class="chip" data-g="'+d.id+'">Ouvrir</button></div>'}).join("")||'<div class="empty">Aucun dossier. Touchez « Répondre » sur un marché pour commencer.</div>'}
$("ds_l").onclick=function(e){var g=e.target.dataset.g;if(g){DID=g;location.hash="#dossier"}};
