// Kazdom — libération de la retenue de garantie (loi n° 71-584 du 16 juillet 1971).
// La retenue (0 à 5 % du TTC des situations et du solde) n'est pas dans le « net à payer » des factures.
// Dans le devis affiché, cadre « Retenue de garantie » (#rgl, dans « Facturation du devis ») : total retenu, reçu, reste,
// date de réception des travaux (`documents.date_reception` du devis), libérable un an après ; demande de libération
// (e-mail, WhatsApp, SMS, copier) ; « Retenue reçue » : paiements `objet = 'retenue'` répartis sur les factures concernées.
// Vue `suivi_factures` : retenue, retenue_payee, retenue_reste, date_reception, liberation. Rappel dans « À encaisser ».
var RGL=null;
function ajouterUnAn(d){if(!d)return null;var x=new Date(String(d).slice(0,10)+"T12:00:00");x.setFullYear(x.getFullYear()+1);return x.toLocaleDateString("en-CA")}
function etatRetenue(reste,lib){if(!(reste>0.005))return{c:"ok",t:"✅ Retenue récupérée"};if(!lib)return{c:"att",t:"Indiquez la date de réception des travaux"};
 var n=Math.round((new Date(lib+"T12:00:00")-new Date(aujourdhui()+"T12:00:00"))/864e5);
 return n<=0?{c:"att",t:"🔔 Libérable depuis le "+dFr(lib)}:{c:"att",t:"Libérable le "+dFr(lib)+" (dans "+n+" jour"+(n>1?"s":"")+")"}}
function texteLiberation(r){var ent=(E&&E.nom)||"",fs=r.fs.filter(function(s){return s.retenue_reste>0.005}).map(function(s){return s.numero}).sort().join(", ");
 return"Bonjour"+(r.client?" "+r.client:"")+",\n\nObjet : libération de la retenue de garantie — devis n° "+r.devis+"\n\nLes travaux ont été réceptionnés le "+dFr(r.rec)+". Le délai d’un an prévu par la loi n° 71-584 du 16 juillet 1971 "+(r.lib<=aujourdhui()?"est écoulé depuis le ":"prend fin le ")+dFr(r.lib)+".\n\nNous vous remercions de bien vouloir nous régler la retenue de garantie de "+eur(r.reste)+" (facture"+(fs.indexOf(",")>-1?"s":"")+" n° "+fs+")"+(r.lib<=aujourdhui()?".":" à cette date.")+"\n\nCordialement,\n"+ent}
async function blocRetenue(f){var b=$("rgl");RGL=null;if(!b)return;b.hidden=true;b.innerHTML="";
 var q=await Promise.all([SB.from("suivi_factures").select("id,numero,date_emission,retenue,retenue_payee,retenue_reste,client_nom,client_email,client_tel").eq("devis_origine",f.id).gt("retenue",0).order("date_emission"),
  SB.from("paiements").select("id,montant,date_paiement,mode,documents!inner(devis_origine)").eq("objet","retenue").eq("documents.devis_origine",f.id).order("date_paiement")]);
 if(DVF!==f)return;var fs=(q[0].data||[]).map(function(s){["retenue","retenue_payee","retenue_reste"].forEach(function(k){s[k]=+s[k]||0});return s});if(!fs.length)return;
 var tot=0,rec=0;fs.forEach(function(s){tot=rd(tot+s.retenue);rec=rd(rec+s.retenue_payee)});
 var reste=rd(tot-rec),dr=f.date_reception||null,lib=ajouterUnAn(dr),et=etatRetenue(reste,lib),ps=q[1].data||[];
 RGL={f:f,fs:fs,reste:reste,rec:dr,lib:lib,devis:f.numero,client:fs[0].client_nom,mail:fs[0].client_email,tel:fs[0].client_tel};
 var h='<h3>Retenue de garantie</h3><p class="pay-e '+et.c+'">'+et.t+'</p><div class="sv-l"><div><span>Retenue totale</span><b>'+eur(tot)+'</b></div><div><span>Déjà reçue</span><b>'+eur(rec)+'</b></div><div><span>Reste à récupérer</span><b>'+eur(Math.max(0,reste))+'</b></div></div>';
 if(ps.length)h+='<ul class="sv-f">'+ps.map(function(p){return'<li>'+dFr(p.date_paiement)+' · '+esc(MODES[p.mode]||p.mode)+' · <b>'+eur(+p.montant)+'</b> <button class="x" type="button" data-rgd="'+p.id+'" aria-label="Supprimer">×</button></li>'}).join("")+'</ul>';
 if(reste>0.005){
  h+='<label for="rg_rec">Date de réception des travaux</label><div class="row rg-rec"><input id="rg_rec" type="date" max="'+aujourdhui()+'" value="'+(dr||"")+'"><button class="btn o sm" type="button" data-rgl="rec">Enregistrer la date</button></div>';
  if(dr)h+='<h3 class="pay-r">Demander la libération</h3><div class="row sg-b"><button class="btn o sm" type="button" data-rgl="mail">E-mail</button><button class="btn o sm" type="button" data-rgl="wa">WhatsApp</button><button class="btn o sm" type="button" data-rgl="sms">SMS</button><button class="btn o sm" type="button" data-rgl="copie">Copier le texte</button></div>';
  h+='<h3 class="pay-r">Retenue reçue</h3><div class="row pay-f"><div><label for="rg_m">Montant reçu (€)</label><input id="rg_m" type="number" min="0.01" step="0.01" value="'+reste.toFixed(2)+'"></div><div><label for="rg_d">Date</label><input id="rg_d" type="date" value="'+aujourdhui()+'"></div><div><label for="rg_mo">Moyen</label><select id="rg_mo">'+Object.keys(MODES).map(function(k){return'<option value="'+k+'">'+MODES[k]+'</option>'}).join("")+'</select></div></div><button class="btn o sm" type="button" data-rgl="ok">Enregistrer la retenue reçue</button>'
   +'<p class="note">La retenue est libérée un an après la réception des travaux, avec ou sans réserves, sauf si le client s’y oppose par lettre recommandée motivée (loi n° 71-584 du 16 juillet 1971).</p>'}
 b.innerHTML=h+'<p class="note" id="rg_msg" role="status"></p>';b.hidden=false}
// Répartit un montant reçu sur les factures dont la retenue n'est pas encore récupérée (de la plus ancienne à la plus récente).
function repartirRetenue(fs,mt){var out=[],r=mt;fs.forEach(function(s){if(r<=0.005||!(s.retenue_reste>0.005))return;var m=Math.min(r,s.retenue_reste);m=Math.round(m*100)/100;out.push({id:s.id,m:m});r=rd(r-m)});return{l:out,surplus:r>0.005?r:0}}
$("dv_suivi").addEventListener("click",async function(e){var k=e.target.dataset.rgl,pd=e.target.dataset.rgd,r=RGL;if((!k&&!pd)||!r)return;var f=r.f,m=function(t){$("rg_msg").textContent=t};
 if(pd){if(!confirm("Supprimer ce paiement de la retenue ?"))return;await SB.from("paiements").delete().eq("id",pd);await blocRetenue(f);if(typeof resumePaiements=="function")resumePaiements();return}
 if(k=="rec"){var d=$("rg_rec").value||null;if(d&&d>aujourdhui()){m("La date de réception ne peut pas être dans le futur.");return}
  e.target.disabled=true;var u=await SB.from("documents").update({date_reception:d}).eq("id",f.id);e.target.disabled=false;
  if(u.error){m(/policy|abonnement/.test(u.error.message)?"Abonnement requis.":"La date n’a pas pu être enregistrée.");return}
  f.date_reception=d;await blocRetenue(f);resumePaiements();$("rg_msg").textContent=d?"Date de réception enregistrée.":"Date retirée.";return}
 if(k=="ok"){var mt=Math.round((+$("rg_m").value||0)*100)/100;if(!(mt>0)){m("Indiquez le montant reçu.");return}
  var rp=repartirRetenue(r.fs,mt);if(rp.surplus){m("Ce montant dépasse le reste de la retenue ("+eur(r.reste)+").");return}
  e.target.disabled=true;var ins=await SB.from("paiements").insert(rp.l.map(function(x){return{document_id:x.id,entreprise_id:f.entreprise_id,montant:x.m,date_paiement:$("rg_d").value||aujourdhui(),mode:$("rg_mo").value,objet:"retenue"}}));
  if(ins.error){e.target.disabled=false;m(/retenue_trop_elevee/.test(ins.error.message)?"Ce montant dépasse le reste de la retenue.":/abonnement|policy/.test(ins.error.message)?"Abonnement requis.":"Le paiement n’a pas pu être enregistré.");return}
  await blocRetenue(f);resumePaiements();$("rg_msg").textContent="Retenue reçue enregistrée.";return}
 if(!r.rec)return;var t=texteLiberation(r),sujet="Libération de la retenue de garantie — devis "+r.devis+((E&&E.nom)?" — "+E.nom:"");
 if(k=="mail"){composerEmail({doc:f.id,to:r.mail||"",sujet:sujet,texte:t,titre:"Demander la libération de la retenue",
  ok:function(a,cp){garderEmailClient(f.client_id,a);m("✅ Demande envoyée à "+a+(cp?" (copie envoyée)":"")+".")},
  autre:function(a,s2,t2){ouvrirLien("mailto:"+encodeURIComponent(a)+"?subject="+encodeURIComponent(s2)+"&body="+encodeURIComponent(t2),false);m("Message prêt.")}});return}
 if(k=="wa")ouvrirLien("https://wa.me/"+telWa(r.tel)+"?text="+encodeURIComponent(t),true);
 if(k=="sms")ouvrirLien("sms:"+String(r.tel||"").replace(/\s/g,"")+"?body="+encodeURIComponent(t),false);
 if(k=="copie"){try{await navigator.clipboard.writeText(t)}catch(x){prompt("Copiez ce texte :",t)}}
 m(k=="copie"?"Texte copié.":"Message prêt.")});
