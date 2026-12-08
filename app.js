const filters=document.querySelector('.filters');
filters.hidden=false;
const shelfItems=[...document.querySelectorAll('.shelf-item')];
const projectSections=[...document.querySelectorAll('article[data-type]')];
const groups=[...document.querySelectorAll('.app-details,.web-details,.experiments')];
function filterProjects(type){
  filters.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.filter===type)));
  for(const item of [...shelfItems,...projectSections])item.hidden=type!=='all'&&!item.dataset.platforms.split(' ').includes(type);
  for(const group of groups)group.hidden=![...group.querySelectorAll('article[data-type]')].some(article=>!article.hidden);
  for(const video of document.querySelectorAll('article[hidden] .promo-video video'))video.pause();
}
// Every promo uses the same native player in the gallery and app details.
// Starting another video stops the previous soundtrack without resetting it.
const promoVideos=[...document.querySelectorAll('.promo-video video')];
for(const video of promoVideos){
  video.addEventListener('play',()=>{for(const other of promoVideos)if(other!==video)other.pause();});
}
document.querySelector('.promo-grid')?.addEventListener('click',event=>{
  const link=event.target.closest('figcaption a');
  if(link)for(const video of promoVideos)if(video.dataset.promoContext==='gallery')video.pause();
});
filters.addEventListener('click',event=>{
  const button=event.target.closest('button[data-filter]');if(!button)return;
  filterProjects(button.dataset.filter);
});
// A direct link still opens its project when it belongs to another platform.
window.addEventListener('hashchange',()=>{
  let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
  const project=document.getElementById(id)?.closest('article[data-type]');
  if(project?.hidden){
    filterProjects(project.dataset.type);
    project.scrollIntoView({block:'start'});
    project.focus({preventScroll:true});
  }
});
const dialog=document.querySelector('.image-dialog');
const fullImage=dialog.querySelector('img');
const caption=dialog.querySelector('figcaption');
document.addEventListener('click',event=>{
  const button=event.target.closest('button[data-image]');if(!button)return;
  fullImage.src=button.dataset.image;fullImage.alt=button.dataset.caption;caption.textContent=button.dataset.caption;dialog.showModal();
});
dialog.querySelector('.close-image').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}});
// Short muted clips play over their still while a visitor hovers or focuses the print.
const calm=matchMedia('(prefers-reduced-motion: reduce)');
for(const print of document.querySelectorAll('.print.has-clip')){
  const video=print.querySelector('video');
  const play=()=>{if(calm.matches)return;video.play().then(()=>print.classList.add('is-playing')).catch(()=>{});};
  const stop=()=>{video.pause();print.classList.remove('is-playing');};
  const stage=print.closest('.project-visual')??print;
  stage.addEventListener('pointerenter',play);stage.addEventListener('pointerleave',stop);
  print.addEventListener('focus',play);print.addEventListener('blur',stop);
}
// Touch screens have no hover: play a clip while it is mostly in view.
if(matchMedia('(hover: none)').matches&&'IntersectionObserver' in window){
  const seen=new IntersectionObserver(entries=>{for(const e of entries){const print=e.target,video=print.querySelector('video');
    if(e.isIntersecting&&!calm.matches)video.play().then(()=>print.classList.add('is-playing')).catch(()=>{});else{video.pause();print.classList.remove('is-playing');}}},{threshold:.7});
  document.querySelectorAll('.print.has-clip').forEach(p=>seen.observe(p));
}
