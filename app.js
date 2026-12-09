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
  const player=video.closest('.promo-player'),button=player.querySelector('.promo-fullscreen');
  if(player.requestFullscreen||video.webkitEnterFullscreen){
    button.hidden=false;
    const updateFullscreen=()=>{
      const active=document.fullscreenElement===player;
      button.hidden=video.readyState>0&&!active;
      button.textContent=active?'Exit fullscreen':'Fullscreen';
      button.setAttribute('aria-label',`${button.textContent}: ${video.getAttribute('aria-label')}`);
    };
    document.addEventListener('fullscreenchange',updateFullscreen);
    video.addEventListener('loadedmetadata',updateFullscreen);
    button.addEventListener('click',async()=>{
      const error=player.parentElement.querySelector('.promo-player-error');
      error.hidden=true;
      try{
        if(document.fullscreenElement===player)await document.exitFullscreen();
        else if(player.requestFullscreen)await player.requestFullscreen();
        else{
          // Older iOS players need metadata before entering their native fullscreen.
          if(!video.readyState){
            await new Promise((resolve,reject)=>{
              const cleanup=()=>{video.removeEventListener('loadedmetadata',ready);video.removeEventListener('error',failed);};
              const ready=()=>{cleanup();resolve();},failed=()=>{cleanup();reject(video.error);};
              video.addEventListener('loadedmetadata',ready,{once:true});video.addEventListener('error',failed,{once:true});
              video.preload='metadata';video.load();
            });
          }
          video.webkitEnterFullscreen();
        }
      }catch{error.hidden=false;}
    });
  }
}
const promoGallery=document.querySelector('.promo-grid');
if(promoGallery){
  const navigation=document.querySelector('.promo-navigation');
  const previous=navigation.querySelector('[data-promo-step="-1"]'),next=navigation.querySelector('[data-promo-step="1"]');
  const slides=[...promoGallery.children];
  const updateGallery=()=>{
    const end=promoGallery.scrollWidth-promoGallery.clientWidth;
    navigation.hidden=end<=2;
    previous.disabled=promoGallery.scrollLeft<=2;
    next.disabled=promoGallery.scrollLeft>=end-2;
    const bounds=promoGallery.getBoundingClientRect();
    for(const slide of slides){
      const rect=slide.getBoundingClientRect();
      if(rect.right<=bounds.left+2||rect.left>=bounds.right-2)slide.querySelector('video').pause();
    }
  };
  const slideBy=step=>{
    const distance=slides[0].getBoundingClientRect().width+parseFloat(getComputedStyle(promoGallery).columnGap);
    promoGallery.scrollBy({left:step*distance,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };
  navigation.addEventListener('click',event=>{const button=event.target.closest('[data-promo-step]');if(button)slideBy(Number(button.dataset.promoStep));});
  promoGallery.addEventListener('keydown',event=>{
    if(event.target!==promoGallery)return;
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();slideBy(event.key==='ArrowRight'?1:-1);}
    if(event.key==='Home'||event.key==='End'){event.preventDefault();promoGallery.scrollTo({left:event.key==='Home'?0:promoGallery.scrollWidth,behavior:'instant'});}
  });
  promoGallery.addEventListener('scroll',updateGallery,{passive:true});
  new ResizeObserver(updateGallery).observe(promoGallery);
  updateGallery();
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
