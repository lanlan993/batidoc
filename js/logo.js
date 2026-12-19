// BatiDoc — logo de l'entreprise (« Mon entreprise »), affiché en haut des devis et factures, du PDF et de la page de signature.
// L'image est réduite dans le navigateur (600 × 240 au plus) et gardée en texte (data:image/png ou jpeg) dans
// `entreprises.logo` (contrôlé par la base : PNG ou JPEG seulement, 200 000 caractères au plus). Pas de SVG (risque de script).
// Seul le patron le change ; sans compte, il est gardé sur l'appareil (localStorage « bd_logo »).
function logoVue(){var ok=/^data:image\/(png|jpeg);base64,/.test(LOGO),m=typeof ROLE!="undefined"&&ROLE=="membre";
 $("e_logo_v").hidden=!ok;if(ok)$("e_logo_v").src=LOGO;else $("e_logo_v").removeAttribute("src");$("e_logo_n").hidden=ok;
 $("e_logo_b").hidden=m;$("e_logo_x").hidden=m||!ok;$("e_logo_b").textContent=ok?"Changer le logo":"Choisir un logo"}
function reduireLogo(file){return new Promise(function(ok,ko){var r=new FileReader();r.onerror=ko;r.onload=function(){var im=new Image();im.onerror=ko;im.onload=function(){
 var essais=[[600,240,file.type=="image/png"?"image/png":"image/jpeg",.9],[600,240,"image/jpeg",.85],[400,160,"image/jpeg",.8],[300,120,"image/jpeg",.75]];
 for(var i=0;i<essais.length;i++){var e=essais[i],k=Math.min(1,e[0]/im.width,e[1]/im.height),c=document.createElement("canvas");c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));
  var x=c.getContext("2d");if(e[2]=="image/jpeg"){x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height)}x.drawImage(im,0,0,c.width,c.height);var u=c.toDataURL(e[2],e[3]);if(u.length<=190000)return ok(u)}
 ko(new Error("trop_lourd"))};im.src=r.result};r.readAsDataURL(file)})}
async function enregistrerLogo(u){var m=$("e_logo_m");
 if(E&&S){var r=await SB.from("entreprises").update({logo:u||null}).eq("id",E.id);if(r.error){m.textContent="Le logo n’a pas pu être enregistré, réessayez.";return false}E.logo=u||null}
 else{try{if(u)localStorage.setItem("bd_logo",u);else localStorage.removeItem("bd_logo")}catch(x){}}
 LOGO=u||"";logoVue();tot();return true}
$("e_logo_b").onclick=function(){$("e_logo_f").click()};
$("e_logo_f").onchange=async function(){var f=this.files&&this.files[0],m=$("e_logo_m");this.value="";if(!f)return;
 if(!/^image\/(png|jpeg)$/.test(f.type)){m.textContent="Choisissez une image PNG ou JPG.";return}
 m.textContent="Préparation du logo…";try{var u=await reduireLogo(f)}catch(x){m.textContent="Cette image n’a pas pu être utilisée. Essayez une autre image PNG ou JPG.";return}
 if(await enregistrerLogo(u))m.textContent="Logo enregistré. Il apparaît sur vos devis et factures."};
$("e_logo_x").onclick=async function(){if(await enregistrerLogo(""))$("e_logo_m").textContent="Logo retiré."};
logoVue();
