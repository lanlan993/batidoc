// Kazdom — marchés publics et privés, suivi, alertes, « Je suis intéressé », signalements
function fillM(){var o='<option value="">Tous</option>'+cats.slice(1).map(function(c){return'<option>'+esc(c)+'</option>'}).join("");["m_c","a_c"].forEach(function(i){var v=$(i).value;$(i).innerHTML=o;$(i).value=v})}
function okurl(u){return/^https?:\/\//.test(u||"")}
// Annonces privées (et leur messagerie) : toutes les formules (choix de l'utilisateur, 23/12/2026, pour le lancement).
// Marchés publics : formules Pro et Équipe. Alertes sur les marchés publics et dossiers de réponse : Équipe (23/12/2026).
function offrePublics(){return'<div class="empty m-eq">Les marchés publics de votre territoire sont inclus dans les formules Pro et Équipe.<br><br><button type="button" class="btn sm" '+(ABO&&ABO.stripe_subscription_id&&ABO.statut!="annule"?'data-portail="1">Changer de formule':'data-payer="pro">Choisir la formule Pro')+'</button></div>'}
// Rien n'est affiché tant qu'aucun territoire n'est choisi (demande de l'utilisateur, 23/12/2026). mN : seule la dernière recherche s'affiche.
var mN=0;
function ongletsM(ty){document.querySelectorAll("#m_tabs [data-ty]").forEach(function(x){x.classList.toggle("on",x.dataset.ty===ty)})}
async function marches(){
 var l=$("m_l"),no=++mN;if(!E)return;
 if(!AB){l.innerHTML='<div class="empty">Votre essai est terminé : choisissez une formule pour accéder aux marchés.</div>';return}
 var pub=niveauPro();if(!pub&&$("m_ty").value=="public"){l.innerHTML=offrePublics();return}
 if(!$("m_t").value){l.innerHTML='<div class="empty m-ch">👆 Choisissez votre territoire pour voir les marchés.</div>';return}
 if(!document.querySelector("#m_tabs .on"))ongletsM($("m_ty").value);
 var q=SB.from("marches").select("id,type,titre,description,acheteur,commune,territoire,montant_estime,date_limite,url,publie_par,entreprise_id").eq("statut","publie").order("date_limite",{ascending:true,nullsFirst:false}).limit(50);
 if($("m_t").value!="tous")q=q.eq("territoire",$("m_t").value);if(!pub)q=q.eq("type","prive");else if($("m_ty").value)q=q.eq("type",$("m_ty").value);if($("m_c").value)q=q.contains("corps_metier",[$("m_c").value]);
 var k=$("m_q").value.trim().replace(/[%,()*]/g," ");if(k)q=q.or("titre.ilike.%"+k+"%,description.ilike.%"+k+"%");
 var rs=await Promise.all([q,SB.from("marches_suivis").select("marche_id").eq("entreprise_id",E.id),SB.from("marches_interets").select("marche_id").eq("entreprise_id",E.id)]);
 if(no!=mN)return;
 MK=(rs[0].data||[]).filter(function(m){return m.type!="prive"||!m.date_limite||new Date(m.date_limite)>Date.now()});SU={};IN={};(rs[1].data||[]).forEach(function(x){SU[x.marche_id]=1});(rs[2].data||[]).forEach(function(x){IN[x.marche_id]=1});
 l.innerHTML=MK.length?MK.map(function(m,i){return'<div class="item" style="cursor:default" id="mk'+i+'"><span><b>'+esc(m.titre)+'</b>'+(m.type=="prive"&&m.description?'<small class="desc">'+esc(m.description.length>220?m.description.slice(0,220)+"…":m.description)+'</small>':'<br>')+'<small>'+(m.type=="public"?"Public":"Privé")+' · '+esc(m.acheteur||"")+' · '+esc(m.commune||TN[m.territoire]||m.territoire)+(m.date_limite?' · limite '+new Date(m.date_limite).toLocaleDateString("fr-FR"):"")+(m.montant_estime?' · '+(m.type=="prive"?"budget ":"")+eur(+m.montant_estime):"")+'</small></span><span>'+(okurl(m.url)?'<a href="'+esc(m.url)+'" target="_blank" rel="noopener">Voir</a> ':"")+'<button class="chip'+(SU[m.id]?" on":"")+'" data-s="'+i+'">'+(SU[m.id]?"Suivi":"Suivre")+'</button>'+(m.type!="prive"?'<button class="chip" data-d="'+i+'">Répondre</button>':m.publie_par==S.user.id||m.entreprise_id==E.id?'<a class="chip" href="#annonces" data-an-go="'+m.id+'">Votre annonce</a>':'<button class="chip'+(IN[m.id]?" on":"")+'" data-i="'+i+'">'+(IN[m.id]?"Intéressé ✓":"Je suis intéressé")+'</button>'+(IN[m.id]?'<button class="chip" data-cvm="'+m.id+'" data-cve="'+E.id+'">💬 Discuter</button>':'')+'<button class="chip" data-sg="'+i+'">Signaler</button>')+'</span></div>'}).join(""):'<div class="empty">'+($("m_ty").value=="prive"||!pub?"Aucune annonce privée pour le moment.":"Aucun marché ne correspond à votre recherche.")+'</div>';
 if(!pub&&!$("m_ty").value)l.insertAdjacentHTML("beforeend",offrePublics())}
["m_t","m_ty","m_c"].forEach(function(i){$(i).onchange=marches});
var mT;$("m_q").oninput=function(){clearTimeout(mT);mT=setTimeout(marches,350)};
$("m_l").onclick=async function(e){var ds=e.target.dataset;if(ds.d!=null){creerDossier(MK[+ds.d],e.target);return}
 if(ds.i!=null){interet(+ds.i);return}if(ds.sg!=null){signaler(MK[+ds.sg]);return}if(ds.is!=null){envoyerInteret(+ds.is,e.target);return}if(ds.ic!=null){var f=document.querySelector(".ifo");if(f)f.remove();return}var i=e.target.dataset.s;if(i==null)return;var m=MK[+i];
 if(SU[m.id])await SB.from("marches_suivis").delete().eq("entreprise_id",E.id).eq("marche_id",m.id);else await SB.from("marches_suivis").insert({entreprise_id:E.id,marche_id:m.id});marches()};
// Nom affiché : « Guyane · Peinture » (les alertes créées avant le 27/12/2026 ont été enregistrées « guyane · Peinture »)
function nomAlerte(n){n=String(n||"");for(var k in TN){var c=k.replace("_"," ");if(n==c||n.indexOf(c+" · ")==0)return TN[k]+n.slice(c.length)}return n}
async function alertes(){if(!E)return;var am=$("a_mail");if(am){am.checked=E.alertes_email!==false;am.disabled=ROLE=="membre"}if($("a_n"))$("a_n").hidden=niveauEquipe();var r=await SB.from("alertes_marches").select("id,nom").eq("entreprise_id",E.id).order("created_at");
 $("a_l").innerHTML=(r.data||[]).map(function(a){return'<div class="item" style="cursor:default"><span>'+esc(nomAlerte(a.nom))+'</span><button class="x" data-a="'+a.id+'" aria-label="Supprimer">×</button></div>'}).join("")||'<div class="empty">Aucune alerte</div>'}
$("a_ok").onclick=async function(){var t=$("a_t").value,c=$("a_c").value,k=$("a_k").value.split(",").map(function(x){return x.trim()}).filter(Boolean);
 if(!E||(!t&&!c&&!k.length))return;
 await SB.from("alertes_marches").insert({entreprise_id:E.id,nom:[TN[t]||"",c,k.join(" ")].filter(Boolean).join(" · "),territoires:t?[t]:[],corps_metier:c?[c]:[],mots_cles:k});
 $("a_k").value="";alertes()};
if($("a_mail"))$("a_mail").onchange=async function(){if(!E||ROLE=="membre")return;var v=this.checked,r=await SB.from("entreprises").update({alertes_email:v}).eq("id",E.id);if(!r.error)E.alertes_email=v;else this.checked=!v};
$("a_l").onclick=async function(e){var a=e.target.dataset.a;if(a){await SB.from("alertes_marches").delete().eq("id",a);alertes()}};
document.querySelectorAll("#m_tabs [data-ty]").forEach(function(b){b.onclick=function(){$("m_ty").value=b.dataset.ty;ongletsM(b.dataset.ty);marches()}});
// Page ouverte depuis le menu : choix remis à zéro. Retour d'un dossier ou d'une annonce : choix gardé.
addEventListener("hashchange",function(e){if(location.hash!="#marches"||/#(dossier|annonces|marches)$/.test(e.oldURL||""))return;["m_t","m_ty","m_c","m_q"].forEach(function(i){$(i).value=""});ongletsM(null);marches()});
function interet(i){var m=MK[i],old=document.querySelector(".ifo");if(old)old.remove();
 if(IN[m.id]){if(!confirm("Retirer votre intérêt pour cette annonce ? L’auteur ne verra plus vos coordonnées et votre conversation sera effacée."))return;
  SB.from("marches_interets").delete().eq("marche_id",m.id).eq("entreprise_id",E.id).then(function(r){if(!r.error){delete IN[m.id];marches()}});return}
 var f=document.createElement("div");f.className="ifo";
 f.innerHTML='<p class="note" style="margin-top:0">L’auteur de l’annonce verra le nom de votre entreprise, votre SIRET et les coordonnées ci-dessous.</p><div class="row"><div><label>Téléphone</label><input id="if_t" type="tel" maxlength="40" value="'+esc(E.telephone||"")+'"></div><div><label>E-mail</label><input id="if_e" type="email" maxlength="200" value="'+esc(E.email||"")+'"></div></div><label>Message (facultatif)</label><textarea id="if_m" maxlength="1000" placeholder="Ex. : disponible dès la semaine prochaine pour une visite."></textarea><div style="display:flex;gap:8px;margin-top:8px"><button class="btn sm" data-is="'+i+'" type="button">Envoyer mes coordonnées</button><button class="btn sm o" data-ic="1" type="button">Annuler</button></div><p class="note" id="if_msg"></p>';
 $("mk"+i).after(f);$("if_t").focus()}
async function envoyerInteret(i,btn){var m=MK[i],t=$("if_t").value.trim(),em=$("if_e").value.trim(),x=$("if_msg");
 if(!telOk(t)&&!mailOk(em)){x.textContent="Indiquez au moins un téléphone ou un e-mail valide.";return}
 if(em&&!mailOk(em)){x.textContent="L’adresse e-mail ne semble pas valide.";return}
 btn.disabled=true;var r=await SB.from("marches_interets").insert({marche_id:m.id,entreprise_id:E.id,telephone:t||null,email:em||null,message:$("if_m").value.trim()||null});btn.disabled=false;
 if(r.error){x.textContent="Envoi impossible. Réessayez.";return}
 IN[m.id]=1;marches()}
async function signaler(m){var mo=prompt("Pourquoi signalez-vous cette annonce ? (fausse annonce, contenu inapproprié, coordonnées personnelles…)");if(mo==null)return;
 var r=await SB.from("marches_signalements").insert({marche_id:m.id,motif:mo.slice(0,500)});
 alert(r.error?(/duplicate|unique/i.test(r.error.message)?"Vous avez déjà signalé cette annonce.":"Signalement impossible. Réessayez."):"Merci. L’annonce a été signalée. Elle sera masquée si plusieurs personnes la signalent.")}
