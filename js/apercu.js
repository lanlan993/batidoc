// BatiDoc — aperçu des devis et factures sur téléphone (choix de l'utilisateur, 19/12/2026) : le document est mis en page
// à la largeur d'une page (A4L px), puis réduit (CSS zoom) pour tenir dans l'écran : même rendu que le PDF, sans mots coupés.
// « Agrandir » l'ouvre en plein écran à taille réelle (défilement et zoom avec les doigts).
var A4L=760;
function ajusterApercu(el){if(!el)return;var p=el.parentElement;if(!p||!p.clientWidth)return;var cs=getComputedStyle(p),dispo=p.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
 if(dispo>=A4L||!el.innerHTML.trim()){el.style.width="";el.style.zoom="";el.classList.remove("a4");majBoutonA4(el,false);return}
 el.style.width=A4L+"px";el.style.zoom=String(Math.floor(dispo/A4L*1000)/1000);el.classList.add("a4");majBoutonA4(el,true)}
function majBoutonA4(el,on){var id=el.id+"_z",b=$(id);if(!on){if(b)b.hidden=true;return}
 if(!b){b=document.createElement("div");b.className="a4-z noprint";b.id=id;b.innerHTML='<button class="btn o sm" type="button">🔍 Agrandir le document</button>';b.querySelector("button").onclick=function(){agrandirA4(el)};el.parentElement.insertBefore(b,el)}b.hidden=false}
function agrandirA4(el,ajuste){var z=$("a4_plein");if(!z){z=document.createElement("div");z.id="a4_plein";z.setAttribute("role","dialog");z.setAttribute("aria-label","Document en grand");document.body.appendChild(z)}
 z.innerHTML='<button class="btn sm a4-x" type="button">Fermer ✕</button><div class="a4-in pdf-s">'+el.innerHTML+'</div>';var zi=z.querySelector(".a4-in");var zf=Math.min(1,(innerWidth-20)/(A4L+56));zi.style.zoom=String(ajuste?zf:Math.max(zf,0.8));z.hidden=false;z.scrollTop=0;document.body.classList.add("a4-on");
 z.querySelector(".a4-x").onclick=function(){z.hidden=true;z.innerHTML="";document.body.classList.remove("a4-on")}}
(function(){var ids=["sheet","dv_s"],tout=function(){ids.forEach(function(i){ajusterApercu($(i))})};
 if(window.ResizeObserver){var ro=new ResizeObserver(tout);ids.forEach(function(i){var e=$(i);if(e&&e.parentElement)ro.observe(e.parentElement)})}
 window.addEventListener("resize",tout);
 var mo=new MutationObserver(function(ms){ms.forEach(function(m){ajusterApercu(m.target.closest?m.target.closest("#sheet,#dv_s"):null)})});
 ids.forEach(function(i){var e=$(i);if(e)mo.observe(e,{childList:true})});tout()})();
