// The browser's video menu can't accept extra actions. Enhance only promos,
// leaving native controls available until the shared player is ready.
const icons={
  Play:'M6 4v16l13-8z',
  Pause:'M5 4h5v16H5zM14 4h5v16h-5z',
  Replay:'M5 9a8 8 0 1 1 0 6M5 4v5h5',
  Mute:'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q5 6 0 12',
  Unmute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
  Fullscreen:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  'Exit fullscreen':'M10 4v6H4m16 0h-6V4m0 16v-6h6M4 14h6v6',
  'More options':'M12 5h.01M12 12h.01M12 19h.01'
};
function setIcon(button,label){
  button.setAttribute('aria-label',label);
  const fill=['Play','Pause'].includes(label)?'currentColor':'none';
  button.innerHTML=`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor"
    stroke-width="${label==='More options'?4:2}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[label]}"/></svg>`;
}
const clock=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');

function setupPlayer(player){
  const video=player.querySelector('video');
  const controls=document.createElement('div');
  controls.className='video-controls';
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label',video.getAttribute('aria-label'));
  controls.innerHTML=`
    <input class="seek" type="range" min="0" value="0" step="0.1" aria-label="Seek">
    <button class="play"></button>
    <span class="time"></span>
    <button class="sound"></button>
    <input class="volume" type="range" min="0" max="1" step="0.05" aria-label="Volume">
    <button class="fullscreen"></button>
    <button class="more" aria-expanded="false"></button>
    <div class="video-options" hidden>
      <button class="copy-link">Copy link</button>
      <label hidden>Copy manually<input type="text" readonly></label>
      <label>Speed <select aria-label="Playback speed">
        ${[0.25,0.5,0.75,1,1.25,1.5,1.75,2].map(rate=>`<option value="${rate}">${rate}×</option>`).join('')}
      </select></label>
      <button class="pip">Picture in picture</button>
      <a download>Download</a>
    </div>
    <span class="video-status" role="status"></span>`;
  const find=selector=>controls.querySelector(selector);
  const play=find('.play'),seek=find('.seek'),time=find('.time');
  const sound=find('.sound'),volume=find('.volume'),speed=find('select');
  const fullscreen=find('.fullscreen'),more=find('.more'),menu=find('.video-options');
  const copy=find('.copy-link'),manual=find('input[readonly]'),pip=find('.pip');
  const status=find('.video-status');
  let statusTimer,idleTimer,revealOnly;
  function notify(message){
    clearTimeout(statusTimer);
    status.textContent=message;
    statusTimer=setTimeout(()=>status.textContent='',2500);
  }
  function showControls(){
    clearTimeout(idleTimer);
    player.classList.remove('idle');
    if(!video.paused)idleTimer=setTimeout(()=>player.classList.add('idle'),2500);
  }
  function syncPlayback(){
    controls.classList.remove('overview-start');
    player.classList.toggle('ended',video.ended);
    setIcon(play,video.ended?'Replay':video.paused?'Play':'Pause');
    showControls();
  }
  function togglePlay(){
    if(!video.paused)return video.pause();
    video.play().catch(error=>{
      if(error.name!=='AbortError'){
        syncPlayback();
        notify('Unable to play. Try Download in More options.');
      }
    });
  }
  function syncTime(){
    const ready=Number.isFinite(video.duration);
    seek.disabled=!ready;
    if(ready)seek.max=video.duration;
    seek.value=video.currentTime;
    seek.style.setProperty('--played',ready?100*video.currentTime/video.duration+'%':'0%');
    const elapsed=clock(video.currentTime);
    time.textContent=ready?elapsed+' / '+clock(video.duration):elapsed;
    seek.setAttribute('aria-valuetext',time.textContent);
  }
  function syncVolume(){
    const silent=video.muted||video.volume===0;
    setIcon(sound,silent?'Unmute':'Mute');
    volume.value=silent?0:video.volume;
  }
  for(const event of ['play','pause','ended','seeked'])video.addEventListener(event,syncPlayback);
  for(const event of ['durationchange','timeupdate'])video.addEventListener(event,syncTime);
  video.addEventListener('volumechange',syncVolume);
  video.addEventListener('ratechange',()=>speed.value=video.playbackRate);
  play.onclick=togglePlay;
  // Tapping to reveal controls or dismiss the menu shouldn't toggle playback.
  video.onpointerdown=event=>{
    revealOnly=!menu.hidden||(event.pointerType==='touch'&&player.classList.contains('idle'));
  };
  video.onclick=()=>revealOnly?showControls():togglePlay();
  seek.oninput=()=>video.currentTime=seek.valueAsNumber;
  sound.onclick=()=>{
    if(video.volume===0){video.volume=1;video.muted=false;}
    else video.muted=!video.muted;
  };
  volume.oninput=()=>{video.volume=volume.valueAsNumber;video.muted=false;};
  speed.value=video.playbackRate;
  speed.onchange=()=>video.playbackRate=Number(speed.value);

  // Fullscreen the wrapper so the return link can appear over the final frame.
  const isFull=()=>document.fullscreenElement===player||document.webkitFullscreenElement===player;
  const canFullscreen=document.fullscreenEnabled||document.webkitFullscreenEnabled;
  function syncFullscreen(){
    setIcon(fullscreen,isFull()?'Exit fullscreen':'Fullscreen');
    showControls();
  }
  document.addEventListener('fullscreenchange',syncFullscreen);
  document.addEventListener('webkitfullscreenchange',syncFullscreen);
  fullscreen.onclick=async()=>{
    try{
      if(isFull())await (document.exitFullscreen??document.webkitExitFullscreen).call(document);
      else if(canFullscreen)
        await (player.requestFullscreen??player.webkitRequestFullscreen).call(player);
      else if(video.webkitEnterFullscreen)video.webkitEnterFullscreen();
      else notify('Fullscreen unavailable');
    }catch{notify('Fullscreen unavailable');}
  };
  video.ondblclick=()=>fullscreen.click();
  video.addEventListener('ended',()=>{
    if(video.webkitDisplayingFullscreen)video.webkitExitFullscreen();
  });

  function closeMenu(){
    menu.hidden=true;
    more.setAttribute('aria-expanded','false');
    manual.parentElement.hidden=true;
    showControls();
  }
  setIcon(more,'More options');
  more.onclick=()=>{
    if(!menu.hidden)return closeMenu();
    status.textContent='';
    menu.hidden=false;
    more.setAttribute('aria-expanded','true');
    menu.scrollTop=0;
    copy.focus({preventScroll:true});
  };
  controls.addEventListener('focusout',event=>{
    if(!menu.hidden&&event.relatedTarget&&!controls.contains(event.relatedTarget))closeMenu();
  });
  document.addEventListener('pointerdown',event=>{
    if(!menu.hidden&&!menu.contains(event.target)&&!more.contains(event.target))closeMenu();
  });
  copy.onclick=async()=>{
    const url=new URL(player.dataset.link,location.href).href;
    try{
      await navigator.clipboard.writeText(url);
      closeMenu();
      more.focus({preventScroll:true});
      notify('Link copied');
    }catch{
      manual.value=url;
      manual.parentElement.hidden=false;
      manual.select();
    }
  };
  find('a').href=video.querySelector('source').src;
  pip.hidden=!document.pictureInPictureEnabled;
  pip.onclick=async()=>{
    closeMenu();
    try{
      if(document.pictureInPictureElement===video)await document.exitPictureInPicture();
      else await video.requestPictureInPicture();
    }catch{notify('Picture in picture unavailable');}
  };
  player.addEventListener('keydown',event=>{
    showControls();
    if(event.key==='Escape'&&!menu.hidden){
      event.preventDefault();
      closeMenu();
      more.focus({preventScroll:true});
      return;
    }
    if(event.target!==video)return;
    switch(event.key){
      case ' ':case 'Enter':togglePlay();break;
      case 'ArrowLeft':video.currentTime-=5;break;
      case 'ArrowRight':video.currentTime+=5;break;
      case 'm':sound.click();break;
      case 'f':fullscreen.click();break;
      default:return;
    }
    event.preventDefault();
  });
  player.addEventListener('pointermove',event=>{if(event.pointerType==='mouse')showControls();});
  player.addEventListener('focusin',showControls);
  syncTime();
  syncVolume();
  syncPlayback();
  syncFullscreen();
  if(video.dataset.promoContext==='intro'&&video.paused){
    controls.classList.add('overview-start');
    play.removeAttribute('aria-label');
    play.insertAdjacentHTML('beforeend','Watch overview <span>1:24</span>');
  }
  video.controls=false;
  video.tabIndex=0;
  player.append(controls);
}
document.querySelectorAll('.promo-player').forEach(setupPlayer);
