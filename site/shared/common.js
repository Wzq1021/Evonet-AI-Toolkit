<script>
(function(){
"use strict";
var $=function(s){return document.querySelector(s)};
var tt;function toast(m){var t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(function(){t.classList.remove('on')},1500)}
function copy(text){
  function fb(){var a=document.createElement('textarea');a.value=text;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();try{document.execCommand('copy');toast('已复制')}catch(e){toast('复制失败，请手动选择')}document.body.removeChild(a)}
  if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(text).then(function(){toast('已复制')},fb)}else fb()
}
document.addEventListener('click',function(e){var b=e.target.closest('.cb');if(b){copy(document.getElementById(b.dataset.copy).textContent)}});
if('IntersectionObserver' in window){
  var links=[].slice.call(document.querySelectorAll('#tocl a'));
  var map={};links.forEach(function(a){map[a.getAttribute('href').slice(1)]=a});
  var so=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting&&map[e.target.id]){links.forEach(function(l){l.classList.remove('on')});map[e.target.id].classList.add('on')}})},{rootMargin:'-20% 0px -70% 0px'});
  Object.keys(map).forEach(function(id){var el=document.getElementById(id);if(el)so.observe(el)});
}
})();
</script>
