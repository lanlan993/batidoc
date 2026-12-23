// Kazdom — accueil visiteur : chaque partie apparaît en douceur quand on arrive dessus en descendant (demande de l'utilisateur, 23/12/2026).
// Sans JavaScript, sans IntersectionObserver ou avec « Réduire les animations » : tout est affiché tout de suite.
// Une seule fois par visite de la page ; les classes sont retirées ensuite, pour ne rien changer aux effets des boutons et des cartes.
(function(){
 if(!("IntersectionObserver" in window)||(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches))return;
 function montrer(el,i){el.style.transitionDelay=Math.min(i,3)*90+"ms";el.classList.add("vu");setTimeout(function(){el.classList.remove("ap","vu");el.style.transitionDelay=""},1100)}
 var o=new IntersectionObserver(function(l){
  var v=l.filter(function(e){return e.isIntersecting});if(!v.length)return;
  v.forEach(function(e,i){o.unobserve(e.target);montrer(e.target,i)});
  // Parties sautées au-dessus (saut direct plus bas dans la page) : affichées sans attendre
  document.querySelectorAll(".ap:not(.vu)").forEach(function(el){if(el.offsetParent&&el.getBoundingClientRect().bottom<0){o.unobserve(el);el.classList.remove("ap")}})
 },{rootMargin:"0px 0px -50px 0px"});
 document.querySelectorAll("#acc_pub .hs>.kick,#acc_pub .hs>.pt,#acc_pub .hs>.pt-s,#acc_pub .feat>*,#acc_part,#acc_tarifs>.pt,#p_note,#acc_pub .plan,#cmp_p,#acc_app>.pt,#acc_app>.note,#acc_app>.app-btns").forEach(function(el){
  if(el.offsetParent&&el.getBoundingClientRect().top<innerHeight)return; // déjà à l'écran à l'ouverture
  el.classList.add("ap");o.observe(el)})
})();
// Flèche « remonter en haut » : visible seulement après avoir descendu d'un écran et demi (demande de l'utilisateur, 23/12/2026)
(function(){
 var b=$("haut"),t=0;
 function voir(){t=0;b.classList.toggle("on",scrollY>innerHeight*1.5)}
 addEventListener("scroll",function(){if(!t)t=requestAnimationFrame(voir)},{passive:true});
 b.onclick=function(){var r=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;scrollTo({top:0,behavior:r?"auto":"smooth"});b.blur()};
})();
