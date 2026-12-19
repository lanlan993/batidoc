// BatiDoc — dossier 📁 Clients de « Mes documents » et choix du client dans un devis (choix de l'utilisateur, 19/12/2026).
// Table clients (RLS : membres de l'entreprise). Un client qui a des documents ne peut pas être supprimé.
var CLIENTS=[],CLX=null; // CLX : id du client en cours de modification ("new" pour un nouveau)
async function chargerClients(){if(!S||!E){CLIENTS=[];majChoixClient();return}var r=await SB.from("clients").select("id,nom,adresse,siren,email,telephone").eq("entreprise_id",E.id).order("nom");CLIENTS=r.data||[];majChoixClient()}
function docsClient(c){return DOCS.filter(function(d){return d.clients&&d.clients.nom==c.nom}).length}
function formClient(c){c=c||{};return'<div class="cl-f"><label for="cl_n">Nom du client *</label><input id="cl_n" maxlength="120" value="'+esc(c.nom||"")+'" placeholder="Ex. : Mme Joseph, Commune du Lamentin"><label for="cl_a">Adresse</label><input id="cl_a" maxlength="300" value="'+esc(c.adresse||"")+'" placeholder="Obligatoire sur une facture"><label for="cl_s">SIREN (si c’est une entreprise)</label><input id="cl_s" inputmode="numeric" maxlength="20" value="'+esc(c.siren||"")+'" placeholder="9 chiffres, ou son SIRET"><div class="row"><div><label for="cl_t">Téléphone</label><input id="cl_t" type="tel" maxlength="30" value="'+esc(c.telephone||"")+'"></div><div><label for="cl_m">E-mail</label><input id="cl_m" type="email" maxlength="120" value="'+esc(c.email||"")+'"></div></div><p class="note" id="cl_e" hidden></p><div class="row"><button class="btn sm" type="button" data-cl="ok">Enregistrer le client</button><button class="btn o sm" type="button" data-cl="annul">Annuler</button></div></div>'}
function listeClients(){var h='<div class="row cl-h"><button class="btn o sm" type="button" data-cl="new">+ Nouveau client</button></div>';
 if(CLX=="new")h+=formClient();
 if(!CLIENTS.length&&CLX!="new")h+='<div class="empty">Aucun client pour l’instant. Ajoutez-les ici, puis choisissez-les dans vos devis.</div>';
 CLIENTS.forEach(function(c){if(CLX==c.id){h+=formClient(c);return}var n=docsClient(c);
  h+='<div class="item cl" data-c="'+c.id+'"><span>'+esc(c.nom)+'<br><small>'+esc([c.adresse,c.telephone,c.email].filter(Boolean).join(" · ")||"Coordonnées à compléter")+' · '+n+' document'+(n>1?'s':'')+'</small></span><span class="cl-b"><button class="chip" data-cl="devis">Faire un devis</button><button class="chip" data-cl="mod">Modifier</button>'+(n?'':'<button class="chip dng" data-cl="del">Supprimer</button>')+'</span></div>'});
 return h}
async function enregistrerClient(){var nom=$("cl_n").value.trim(),e=$("cl_e"),sd=$("cl_s").value.replace(/\D/g,""),sn=sd.length==14?sd.slice(0,9):sd.length==9?sd:null;e.hidden=true;
 var err=function(t){e.textContent=t;e.hidden=false};
 if(!nom)return err("Indiquez le nom du client.");
 if(sd&&!sn)return err("Le SIREN a 9 chiffres (ou le SIRET 14).");
 if(CLIENTS.some(function(c){return c.id!=CLX&&c.nom.toLowerCase()==nom.toLowerCase()}))return err("Un client porte déjà ce nom.");
 var o={nom:nom,adresse:$("cl_a").value.trim()||null,siren:sn,telephone:$("cl_t").value.trim()||null,email:$("cl_m").value.trim()||null};
 var r=CLX=="new"?await SB.from("clients").insert(Object.assign({entreprise_id:E.id},o)):await SB.from("clients").update(o).eq("id",CLX);
 if(r.error)return err("Enregistrement impossible : "+r.error.message);
 CLX=null;await docs()}
function faireDevisClient(c){ongletEspace("doc");$("nw").click();$("type").value="Devis";choisirClient(c.id);$("cli_s").scrollIntoView({block:"center"})}
// Choix du client dans « Nouveau document »
function majChoixClient(){var s=$("cli_s");if(!s)return;var v=s.value;s.innerHTML='<option value="">— Nouveau client (à saisir ci-dessous) —</option>'+CLIENTS.map(function(c){return'<option value="'+c.id+'">'+esc(c.nom)+'</option>'}).join("");$("cli_sw").hidden=!CLIENTS.length;syncCli(v)}
function syncCli(v){var s=$("cli_s");if(!s)return;var c=null;if(v)c=CLIENTS.find(function(x){return x.id==v})||null;var nom=$("cli").value.trim().toLowerCase();if(!c&&nom)c=CLIENTS.find(function(x){return x.nom.toLowerCase()==nom})||null;
 if(c&&$("cli").value.trim().toLowerCase()!=c.nom.toLowerCase())c=null;s.value=c?c.id:"";afficherCli(c)}
function afficherCli(c){var on=!!c;$("cli").hidden=on;$("cli_x").hidden=on;$("cli_r").hidden=!on;
 if(on)$("cli_r").innerHTML=esc([c.adresse||"Adresse à compléter",c.siren?"SIREN "+c.siren:""].filter(Boolean).join(" · "))+' — <button type="button" class="lnk" data-cl="fiche">modifier la fiche</button>'}
function choisirClient(id){var c=CLIENTS.find(function(x){return x.id==id});if(!c){$("cli_s").value="";afficherCli(null);return}
 $("cli").value=c.nom;$("cadr").value=c.adresse||"";$("csiren").value=c.siren||"";$("cli_s").value=c.id;afficherCli(c);if(typeof tot=="function")tot()}
CLASSEURS_EXT.clients={titre:"Clients",u:" client",nb:function(){return CLIENTS.length},rendu:listeClients};
(function(){
 $("cli_s").onchange=function(){var v=$("cli_s").value;if(v)choisirClient(v);else{$("cli").value="";$("cadr").value="";$("csiren").value="";afficherCli(null);$("cli").focus();if(typeof tot=="function")tot()}};
 $("cli_r").onclick=function(e){if(e.target.dataset.cl=="fiche"){var id=$("cli_s").value;ongletEspace("docs");CLX=id||null;ouvrirClasseur("clients")}};
 $("dl").addEventListener("click",function(e){var b=e.target.closest("[data-cl]");if(!b||DLF!="clients")return;var k=b.dataset.cl,it=b.closest("[data-c]"),c=it&&CLIENTS.find(function(x){return x.id==it.dataset.c});
  if(k=="new"){CLX="new";listeDocs();$("cl_n").focus();return}
  if(k=="annul"){CLX=null;listeDocs();return}
  if(k=="ok"){enregistrerClient();return}
  if(!c)return;
  if(k=="mod"){CLX=c.id;listeDocs();return}
  if(k=="devis"){faireDevisClient(c);return}
  if(k=="del"){if(b.dataset.c2!="1"){b.dataset.c2="1";b.textContent="Confirmer la suppression";return}
   SB.from("clients").delete().eq("id",c.id).then(function(r){if(r.error){b.textContent="Suppression impossible";return}docs()})}});
 $("nw").addEventListener("click",function(){$("cli_s").value="";afficherCli(null)});
 var cd=chargerDoc;chargerDoc=function(f){cd.apply(this,arguments);syncCli()};
 var re=remettreEditeur;remettreEditeur=function(o){re.apply(this,arguments);syncCli()};
 var dc=docs;docs=async function(){await chargerClients();return dc.apply(this,arguments)};
})();
