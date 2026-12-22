// Kazdom — annonces de travaux (particuliers et entreprises)
var AN=[];
function fillAn(){var s_=$("an_c");if(s_.options.length>1)return;s_.innerHTML='<option value="">Je ne sais pas</option>'+cats.slice(1).map(function(c){return'<option>'+esc(c)+'</option>'}).join("");
 var d=new Date(Date.now()+30*864e5);$("an_dl").max=d.toISOString().slice(0,10);$("an_dl").min=new Date().toISOString().slice(0,10)}
async function mesAnnonces(){if(!S)return;fillAn();$("an_back").hidden=estPart();var l=$("an_l");
 var r=await Promise.all([SB.from("marches").select("id,titre,territoire,commune,statut,date_limite,montant_estime").or(E&&E.id?"publie_par.eq."+S.user.id+",entreprise_id.eq."+E.id:"publie_par.eq."+S.user.id).eq("type","prive").order("created_at",{ascending:false}),SB.rpc("interets_mes_annonces")]);
 if(r[0].error){l.innerHTML='<div class="empty">Impossible de charger vos annonces. Rechargez la page.</div>';return}
 AN=r[0].data||[];var I=r[1].data||[],now=Date.now();
 l.innerHTML=AN.length?AN.map(function(a,i){var ints=I.filter(function(x){return x.marche_id==a.id}),fin=a.date_limite?new Date(a.date_limite):null,on=a.statut=="publie"&&(!fin||fin>now);
  var st=on?"En ligne"+(fin?" jusqu’au "+fin.toLocaleDateString("fr-FR"):""):a.statut=="retire"?"Masquée après des signalements":"Terminée";
  return'<div class="line"><b>'+esc(a.titre)+'</b><br><small class="note">'+st+' · '+esc(a.commune||TN[a.territoire]||"")+(a.montant_estime?' · budget '+eur(+a.montant_estime):'')+'</small>'
  +'<p style="margin:8px 0 4px"><b>'+ints.length+' entreprise'+(ints.length>1?'s':'')+' intéressée'+(ints.length>1?'s':'')+'</b></p>'
  +ints.map(function(x){var t=telOk(x.telephone);return'<div class="int"><b>'+esc(x.entreprise||"Entreprise")+'</b>'+(x.siret?' <small class="note">SIRET '+esc(x.siret)+'</small>':'')+'<br>'+(t?'<a href="tel:'+esc(t)+'">'+esc(x.telephone)+'</a>':'')+(t&&mailOk(x.email)?' · ':'')+(mailOk(x.email)?'<a href="mailto:'+esc(x.email)+'">'+esc(x.email)+'</a>':'')+(x.message?'<br><small>'+esc(x.message)+'</small>':'')+(x.entreprise_id?'<br><button type="button" class="chip cv-go" data-cvm="'+a.id+'" data-cve="'+x.entreprise_id+'">💬 Discuter</button>':'')+'</div>'}).join("")
  +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">'+(on?'<button class="chip" data-cl="'+i+'">Marquer comme pourvue</button>':'')+'<button class="chip" data-rm="'+i+'">Supprimer</button></div></div>'}).join(""):'<div class="empty">Aucune annonce pour le moment.</div>'}
var TN={martinique:"Martinique",guadeloupe:"Guadeloupe",guyane:"Guyane",saint_martin:"Saint-Martin"};
$("an_l").onclick=async function(e){var d=e.target.dataset,a,r;
 if(d.cl!=null){a=AN[+d.cl];if(!confirm("Marquer cette annonce comme pourvue ? Elle ne sera plus visible par les entreprises."))return;r=await SB.from("marches").update({statut:"clos"}).eq("id",a.id);if(r.error)alert("Impossible pour le moment. Réessayez.");mesAnnonces()}
 else if(d.rm!=null){a=AN[+d.rm];if(!confirm("Supprimer définitivement cette annonce ?"))return;r=await SB.from("marches").delete().eq("id",a.id);if(r.error)alert("Impossible pour le moment. Réessayez.");mesAnnonces()}};
$("an_ok").onclick=async function(){var m=$("an_m"),t=$("an_ti").value.trim(),b=$("an_ok");
 if(t.length<5){m.textContent="Indiquez un titre d’au moins 5 caractères.";return}
 if(!$("an_d").value.trim()){m.textContent="Décrivez vos travaux en quelques lignes.";return}
 var dl=$("an_dl").value?new Date($("an_dl").value+"T23:59:00"):null,p=estPart();
 if(!p&&!E){m.textContent="Chargement en cours, réessayez dans un instant.";return}
 b.disabled=true;m.textContent="Publication…";
 var r=await SB.from("marches").insert({type:"prive",titre:t,description:$("an_d").value.trim(),territoire:$("an_t").value,commune:$("an_co").value.trim()||null,corps_metier:$("an_c").value?[$("an_c").value]:[],montant_estime:+$("an_b").value>0?+$("an_b").value:null,date_limite:dl?dl.toISOString():null,publie_par:S.user.id,entreprise_id:p?null:E.id,acheteur:p?"Particulier":E.nom});
 b.disabled=false;
 if(r.error){m.textContent=/trop_d_annonces/.test(r.error.message)?"Vous avez déjà 10 annonces en ligne. Retirez-en une avant d’en publier une nouvelle.":/titre_invalide/.test(r.error.message)?"Le titre doit faire entre 5 et 150 caractères.":"Publication impossible. Réessayez.";return}
 ["an_ti","an_co","an_d","an_b","an_dl"].forEach(function(i){$(i).value=""});m.textContent="Annonce publiée ✓ Elle est visible par les entreprises pendant 30 jours au maximum.";mesAnnonces()};
