// Kazdom — dossier 📁 Clients de « Mes documents » et choix du client dans un devis (choix de l'utilisateur, 19/12/2026).
// Table clients (RLS : membres de l'entreprise). Un client qui a des documents ne peut pas être supprimé.
var CLIENTS=[],CLX=null,CLSUG=""; // CLX : id du client en cours de modification ("new" pour un nouveau)
async function chargerClients(){if(!S||!E){CLIENTS=[];majChoixClient();return}var r=await SB.from("clients").select("id,nom,adresse,siren,email,telephone,categorie").eq("entreprise_id",E.id).order("nom");CLIENTS=r.data||[];majChoixClient()}
function docsClient(c){return DOCS.filter(function(d){return d.clients&&d.clients.nom==c.nom}).length}
// Particulier ou entreprise (choix de l'utilisateur, 21/12/2026) : pour une entreprise, le nom propose les entreprises
// de l'annuaire public (recherche-entreprises.api.gouv.fr, comme à l'inscription) et remplit nom, adresse et SIRET.
function catClient(c){return c.categorie||(c.siren?"entreprise":"particulier")}
function formClient(c){c=c||{};var k=catClient(c),en=k=="entreprise";return'<div class="cl-f"><div class="cl-k" role="radiogroup" aria-label="Type de client"><label><input type="radio" name="cl_k" value="particulier"'+(en?'':' checked')+'> 👤 Particulier</label><label><input type="radio" name="cl_k" value="entreprise"'+(en?' checked':'')+'> 🏢 Entreprise</label></div><label for="cl_n" id="cl_nl">'+(en?"Nom de l’entreprise *":"Nom du client *")+'</label><input id="cl_n" maxlength="120" autocomplete="off" value="'+esc(c.nom||"")+'" placeholder="'+(en?"Tapez son nom, puis choisissez":"Ex. : M. et Mme Joseph")+'"><div class="sug" id="cl_sug"></div><p class="note ok" id="cl_ok" hidden></p><label for="cl_a">Adresse</label><input id="cl_a" maxlength="300" value="'+esc(c.adresse||"")+'" placeholder="Obligatoire sur une facture"><div id="cl_sw"'+(en?'':' hidden')+'><label for="cl_s">SIREN ou SIRET</label><input id="cl_s" inputmode="numeric" maxlength="20" value="'+esc(c.siren||"")+'" placeholder="9 chiffres, ou son SIRET (14)"></div><div class="row"><div><label for="cl_t">Téléphone</label><input id="cl_t" type="tel" maxlength="30" value="'+esc(c.telephone||"")+'"></div><div><label for="cl_m">E-mail</label><input id="cl_m" type="email" maxlength="120" value="'+esc(c.email||"")+'"></div></div><p class="note" id="cl_e" hidden></p><div class="row"><button class="btn sm" type="button" data-cl="ok">Enregistrer le client</button><button class="btn o sm" type="button" data-cl="annul">Annuler</button></div></div>'}
function listeClients(){var h='<div class="row cl-h"><button class="btn o sm" type="button" data-cl="new">+ Nouveau client</button></div>';
 if(CLX=="new")h+=(CLRET?'<p class="note cl-ret">Remplissez la fiche du client : après « Enregistrer », vous revenez à votre document avec ce client choisi.</p>':'')+formClient();
 if(!CLIENTS.length&&CLX!="new")h+='<div class="empty">Aucun client pour l’instant. Ajoutez-les ici, puis choisissez-les dans vos devis.</div>';
 CLIENTS.forEach(function(c){if(CLX==c.id){h+=formClient(c);return}var n=docsClient(c);
  h+='<div class="item cl" data-c="'+c.id+'"><span>'+(catClient(c)=="entreprise"?"🏢 ":"👤 ")+esc(c.nom)+'<br><small>'+esc([c.adresse,c.telephone,c.email].filter(Boolean).join(" · ")||"Coordonnées à compléter")+' · '+n+' document'+(n>1?'s':'')+'</small></span><span class="cl-b"><button class="chip" data-cl="devis">Faire un devis</button><button class="chip" data-cl="mod">Modifier</button>'+(n?'':'<button class="chip dng" data-cl="del">Supprimer</button>')+'</span></div>'});
 return h}
async function enregistrerClient(){var nom=$("cl_n").value.trim(),e=$("cl_e"),sd=$("cl_s").value.replace(/\D/g,""),sn=sd.length==14?sd.slice(0,9):sd.length==9?sd:null;e.hidden=true;
 var err=function(t){e.textContent=t;e.hidden=false;return false};
 if(!nom)return err("Indiquez le nom du client.");
 if(sd&&!sn)return err("Le SIREN a 9 chiffres (ou le SIRET 14).");
 if(CLIENTS.some(function(c){return c.id!=CLX&&c.nom.toLowerCase()==nom.toLowerCase()}))return err("Un client porte déjà ce nom.");
 var cat=kindClient();if(cat=="particulier")sn=null;var o={nom:nom,categorie:cat,adresse:$("cl_a").value.trim()||null,siren:sn,telephone:$("cl_t").value.trim()||null,email:$("cl_m").value.trim()||null};
 var r=CLX=="new"?await SB.from("clients").insert(Object.assign({entreprise_id:E.id},o)):await SB.from("clients").update(o).eq("id",CLX);
 if(r.error)return err("Enregistrement impossible : "+r.error.message);
 CLX=null;await chargerClients();listeDocs();docs().catch(function(){});return nom} // la liste est redessinée tout de suite, le reste se recharge ensuite
function faireDevisClient(c){ongletEspace("doc");$("nw").click();$("type").value="Devis";choisirClient(c.id);$("cli_s").scrollIntoView({block:"center"})}
// Choix du client dans « Nouveau document » (choix de l'utilisateur, 19/12/2026) : une fois connecté, on CHOISIT
// seulement un client qui a sa fiche. « + Nouveau client » envoie vers 📁 Clients pour remplir la fiche complète,
// puis revient au document avec ce client choisi (CLRET). Sans compte, la saisie libre du nom reste.
var CLRET=false;
function clientsEnLigne(){return !!(S&&E)}
function majChoixClient(){var s=$("cli_s");if(!s)return;var v=s.value;
 s.innerHTML='<option value="">Choisir…</option>'+CLIENTS.map(function(c){return'<option value="'+c.id+'">'+esc(c.nom)+'</option>'}).join("")+'<option value="new">+ Nouveau client (fiche complète)</option>';
 $("cli_sw").hidden=!clientsEnLigne();syncCli(v=="new"||v=="x"?"":v)}
function syncCli(v){var s=$("cli_s");if(!s)return;var c=null;if(v)c=CLIENTS.find(function(x){return x.id==v})||null;var nom=$("cli").value.trim().toLowerCase();if(!c&&nom)c=CLIENTS.find(function(x){return x.nom.toLowerCase()==nom})||null;
 if(c&&$("cli").value.trim().toLowerCase()!=c.nom.toLowerCase())c=null;s.value=c?c.id:"";afficherCli(c)}
function afficherCli(c){var en=clientsEnLigne(),s=$("cli_s"),r=$("cli_r"),nom=$("cli").value.trim(),x=s.querySelector('option[value="x"]');if(x)x.remove();
 $("cli").hidden=en||!!c;$("cli_x").hidden=en||!!c;
 if(c){r.hidden=false;r.innerHTML=esc([c.adresse||"Adresse à compléter",c.siren?"SIREN "+c.siren:""].filter(Boolean).join(" · "))+(EDIT?'':' — <button type="button" class="lnk" data-cl="fiche">modifier la fiche</button>');return}
 if(en&&nom){// nom sans fiche : ancien document, devis préparé depuis un marché
  var o=document.createElement("option");o.value="x";o.textContent=nom+" (sans fiche)";s.insertBefore(o,s.options[1]||null);s.value="x";
  r.hidden=false;r.innerHTML='Ce client n’a pas encore de fiche — <button type="button" class="lnk" data-cl="creer">créer sa fiche</button>';return}
 r.hidden=true}
function choisirClient(id){var c=CLIENTS.find(function(x){return x.id==id});if(!c){$("cli_s").value="";afficherCli(null);return}
 $("cli").value=c.nom;$("cadr").value=c.adresse||"";$("csiren").value=c.siren||"";$("cli_s").value=c.id;afficherCli(c);if(typeof tot=="function")tot()}
function msgCli(t){var m=$("cli_m");m.textContent=t||"";m.hidden=!t}
// Nouveau client : fiche complète dans 📁 Clients (pendant une modification sur place, la fiche s'ouvre dans la carte).
function nouveauClient(nom){var pre={};if(nom)pre={nom:nom,adresse:$("cadr").value.trim(),siren:$("csiren").value.replace(/\D/g,"")};syncCli();msgCli("");
 if(EDIT){CLX="new";$("cli_nf").innerHTML='<p class="note">Nouveau client : remplissez sa fiche.</p>'+formClient(pre);$("cli_nf").hidden=false;$("cl_n").focus();return}
 CLRET=true;ongletEspace("docs");$("dl").innerHTML="";CLX="new";ouvrirClasseur("clients");
 if(nom){$("cl_n").value=pre.nom;$("cl_a").value=pre.adresse;$("cl_s").value=pre.siren;if(pre.siren)majKindClient("entreprise")}
 $("dl").scrollIntoView({block:"start"});$("cl_n").focus({preventScroll:true})}
function revenirDocument(nom){CLRET=false;var nf=$("cli_nf");nf.hidden=true;nf.innerHTML="";if(!EDIT)ongletEspace("doc");
 var c=nom&&CLIENTS.find(function(x){return x.nom.toLowerCase()==String(nom).toLowerCase()});
 if(c){choisirClient(c.id);msgCli("Fiche de «\u00a0"+c.nom+"\u00a0» enregistrée\u00a0: client choisi.")}
 $("cli_s").scrollIntoView({block:"center"})}
// Si la liste est redessinée pendant la saisie d'une fiche (rechargement en arrière-plan), on garde ce qui est tapé.
function rendreClients(){var ids=["cl_n","cl_a","cl_s","cl_t","cl_m"],f=document.querySelector("#dl .cl-f");
 if(f&&f.dataset.x==String(CLX)){var v={},a=document.activeElement&&document.activeElement.id;ids.forEach(function(i){v[i]=$(i).value});var kk=kindClient();
  Promise.resolve().then(function(){var g=document.querySelector("#dl .cl-f");if(!g||g.dataset.x!=String(CLX))return;ids.forEach(function(i){$(i).value=v[i]});majKindClient(kk);if($("cl_sug"))$("cl_sug").innerHTML=CLSUG;if(ids.indexOf(a)>=0)$(a).focus({preventScroll:true})})}
 return listeClients().replace('<div class="cl-f">','<div class="cl-f" data-x="'+esc(String(CLX))+'">')}
CLASSEURS_EXT.clients={titre:"Clients",u:" client",nb:function(){return CLIENTS.length},rendu:rendreClients};
(function(){
 $("cli_s").onchange=function(){var v=$("cli_s").value;msgCli("");if(v=="new"){nouveauClient("");return}if(v=="x")return;if(v)choisirClient(v);else{$("cli").value="";$("cadr").value="";$("csiren").value="";afficherCli(null);if(!clientsEnLigne())$("cli").focus();if(typeof tot=="function")tot()}};
 $("cli_r").onclick=function(e){var k=e.target.dataset.cl;if(k=="creer"){nouveauClient($("cli").value.trim());return}if(k=="fiche"){var id=$("cli_s").value;CLRET=true;ongletEspace("docs");CLX=id||null;ouvrirClasseur("clients")}};
 $("cli_nf").addEventListener("click",function(e){var b=e.target.closest("[data-cl]");if(!b)return;
  if(b.dataset.cl=="annul"){CLX=null;$("cli_nf").hidden=true;$("cli_nf").innerHTML="";return}
  if(b.dataset.cl=="ok")enregistrerClient().then(function(nom){if(nom)revenirDocument(nom)})});
 $("es_tabs").addEventListener("click",function(){CLRET=false},true);
 $("dl").addEventListener("click",function(e){var b=e.target.closest("[data-cl]");if(!b||DLF!="clients")return;var k=b.dataset.cl,it=b.closest("[data-c]"),c=it&&CLIENTS.find(function(x){return x.id==it.dataset.c});
  if(k=="new"){CLX="new";CLSUG="";listeDocs();$("cl_n").focus();return}
  if(k=="annul"){CLX=null;if(CLRET){revenirDocument(null);return}listeDocs();return}
  if(k=="ok"){var ret=CLRET;enregistrerClient().then(function(nom){if(nom&&ret&&CLRET)revenirDocument(nom)});return}
  if(!c)return;
  if(k=="mod"){CLX=c.id;CLSUG="";listeDocs();return}
  if(k=="devis"){faireDevisClient(c);return}
  if(k=="del"){if(b.dataset.c2!="1"){b.dataset.c2="1";b.textContent="Confirmer la suppression";return}
   SB.from("clients").delete().eq("id",c.id).then(function(r){if(r.error){b.textContent="Suppression impossible";return}docs()})}});
 $("nw").addEventListener("click",function(){$("cli_s").value="";msgCli("");$("cli_nf").hidden=true;$("cli_nf").innerHTML="";afficherCli(null)});
 var cd=chargerDoc;chargerDoc=function(f){cd.apply(this,arguments);syncCli()};
 var re=remettreEditeur;remettreEditeur=function(o){re.apply(this,arguments);syncCli()};
 var dc=docs;docs=async function(){await chargerClients();return dc.apply(this,arguments)};
})();

function kindClient(){var r=document.querySelector('input[name="cl_k"]:checked');return r?r.value:"particulier"}
function majKindClient(k){var r=document.querySelector('input[name="cl_k"][value="'+k+'"]');if(r)r.checked=true;var en=k=="entreprise";
 if($("cl_nl"))$("cl_nl").textContent=en?"Nom de l’entreprise *":"Nom du client *";if($("cl_n"))$("cl_n").placeholder=en?"Tapez son nom, puis choisissez":"Ex. : M. et Mme Joseph";
 if($("cl_sw"))$("cl_sw").hidden=!en;if(!en&&$("cl_sug"))$("cl_sug").innerHTML="";if($("cl_ok"))$("cl_ok").hidden=true}
(function(){var t,rs=[];
 document.addEventListener("change",function(e){if(e.target.name=="cl_k"){majKindClient(e.target.value);if(e.target.value=="entreprise"&&$("cl_n"))$("cl_n").dispatchEvent(new Event("input",{bubbles:true}))}});
 document.addEventListener("input",function(e){if(e.target.id!="cl_n")return;var box=$("cl_sug");if(!box)return;if($("cl_ok"))$("cl_ok").hidden=true;
  clearTimeout(t);var q=e.target.value.trim();if(kindClient()!="entreprise"||q.length<3){box.innerHTML=CLSUG="";return}
  t=setTimeout(async function(){var r=await rech(q);if(!$("cl_n")||$("cl_n").value.trim()!=q||kindClient()!="entreprise")return;rs=r;box=$("cl_sug");if(!box)return; // la liste a pu être redessinée entre-temps
   
   box.innerHTML=CLSUG=r.length?r.map(function(x,i){var f=fl(x),s=x.siege||{};return'<button type="button" class="item" data-cls="'+i+'"><span>'+esc(f.nom)+'<br><small>SIRET '+esc(f.siret)+' · '+esc((s.code_postal||"")+" "+(s.libelle_commune||""))+'</small></span></button>'}).join(""):'<p class="note">Aucune entreprise trouvée : remplissez la fiche à la main.</p>'},350)});
 document.addEventListener("click",function(e){var b=e.target.closest("[data-cls]");if(!b)return;var f=fl(rs[+b.dataset.cls]||{});
  $("cl_n").value=f.nom;$("cl_a").value=f.adr;$("cl_s").value=f.siret;$("cl_sug").innerHTML=CLSUG="";
  var ok=$("cl_ok");ok.textContent="Entreprise trouvée : nom, adresse et SIRET remplis. Ajoutez son téléphone et son e-mail.";ok.hidden=false;$("cl_t").focus()});
})();
