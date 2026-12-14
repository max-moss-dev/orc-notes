window.App = window.App || {};
(function () {
  var orc=window.orc,surfaces=App.islandTransport,island=orc&&orc.island;
  var task=document.getElementById('task'),page=document.getElementById('page'),remaining=document.getElementById('remaining'),elapsed=document.getElementById('elapsed'),limitTime=document.getElementById('limit-time');
  var form=document.getElementById('limit-form'),hours=document.getElementById('hours'),minutes=document.getElementById('minutes'),error=document.getElementById('error');
  var save=document.getElementById('save'),remove=document.getElementById('remove'),stop=document.getElementById('stop'),open=document.getElementById('open');
  var edit=document.getElementById('edit-limit'),cancel=document.getElementById('cancel-limit'),editLabel=document.getElementById('edit-limit-label');
  var progress=document.getElementById('limit-progress'),progressFill=document.getElementById('limit-progress-fill'),actions=document.querySelector('.actions');
  if(!task||!page||!remaining||!elapsed||!limitTime||!form||!hours||!minutes||!error||!save||!remove||!stop||!open||!edit||!cancel||!editLabel||!progress||!progressFill||!actions)return;
  var current=null,editing=false,pending=false,expanded=false,requested=false;
  var requestTimer=null,sizeFrame=null,lastHeight=0,unsubscribe=null,generation=0,focusVersion=0;
  function post(data){return surfaces.post(data,'main');}
  function pinViewport(){
    var root=document.scrollingElement||document.documentElement;
    if(root.scrollTop)root.scrollTop=0;
    if(root.scrollLeft)root.scrollLeft=0;
    if(document.body.scrollTop)document.body.scrollTop=0;
  }
  function focusWithoutScroll(element){
    if(!element||element.disabled)return;
    element.focus({preventScroll:true});
    pinViewport();
  }
  function resize(){
    pinViewport();
    if(!island||!island.resize||sizeFrame!==null)return;
    sizeFrame=requestAnimationFrame(function(){
      sizeFrame=null;var main=document.querySelector('main');if(!main)return;
      var height=Math.max(60,Math.min(360,Math.ceil(main.getBoundingClientRect().height)));
      if(height===lastHeight){pinViewport();return;}lastHeight=height;
      Promise.resolve().then(function(){return island.resize(height);}).then(function(){pinViewport();}).catch(function(){lastHeight=0;});
    });
  }
  function message(value){error.textContent=value||'';resize();}
  function setText(element,value){if(element.textContent!==value)element.textContent=value;}
  function progressInfo(data){
    var limit=data?Number(data.limit)||0:0,match=data&&/Total time:\s*(\d+(?::\d+){1,2})/.exec(data.elapsed||'');
    var parts=match?match[1].split(':').map(Number):[],total=0;
    parts.forEach(function(part){total=total*60+part;});
    var elapsedMs=total*1000,rawWarning=orc&&orc.settings?orc.settings.get('taskWarningMinutes'):null;
    var warning=rawWarning==null?5:Number(rawWarning);if(!isFinite(warning))warning=5;
    warning=Math.max(0,Math.min(120,warning))*60000;
    var state=!limit?'':elapsedMs>=limit?'over':warning>0&&limit-elapsedMs<=warning?'near':'';
    return{visible:limit>0,ratio:limit?Math.max(0,Math.min(1,elapsedMs/limit)):0,state:state};
  }
  App.islandProgressInfo=progressInfo;
  function paintProgress(){
    var info=progressInfo(current);progress.hidden=!info.visible;document.body.setAttribute('data-status',info.state);
    var transform='scaleX('+info.ratio+')';if(progressFill.style.transform!==transform)progressFill.style.transform=transform;
    progress.setAttribute('aria-valuenow',String(Math.round(info.ratio*100)));
    progress.setAttribute('aria-valuetext',current?current.remaining+' · '+current.elapsed:'No running task');
  }
  function paintTime(){
    var view=App.expandedIslandTime(current);
    setText(remaining,view.value);setText(elapsed,view.caption);setText(limitTime,view.limit);
    limitTime.hidden=!view.limit;
    remaining.setAttribute('aria-label',current?'Total time: '+view.value:'No running task');
  }
  function enable(){
    var on=!!current;actions.hidden=!on;
    edit.disabled=!on||pending;setText(editLabel,current&&current.limit?'Edit limit':'Set limit');
    save.disabled=!on||pending;remove.disabled=!on||pending||!current.limit;
    remove.hidden=!current||!current.limit;stop.disabled=!on||pending;open.disabled=!on;
    hours.disabled=!on||pending;minutes.disabled=!on||pending;cancel.disabled=pending;
  }
  function fill(limit){var total=limit/60000;hours.value=limit?String(Math.floor(total/60)):'';minutes.value=limit?String(Math.round((total%60)*1000000)/1000000):'';}
  function showEditor(focus){
    if(!current||pending||!App.prepareIslandLimit())return;
    expanded=true;editing=false;fill(current.limit);
    form.hidden=false;edit.setAttribute('aria-expanded','true');message('');enable();resize();
    var version=++focusVersion;
    if(focus)requestAnimationFrame(function(){
      if(version===focusVersion&&expanded&&!form.hidden)focusWithoutScroll(hours);
    });
  }
  function closeEditor(focus){focusVersion++;expanded=false;editing=false;requested=false;form.hidden=true;edit.setAttribute('aria-expanded','false');message('');resize();if(focus&&!edit.disabled)focusWithoutScroll(edit);}
  function clearPending(){pending=false;clearTimeout(requestTimer);requestTimer=null;}
  function sendAction(type,extra){
    if(!current||pending)return;pending=true;enable();
    requestTimer=setTimeout(function(){clearPending();enable();message('Notes did not respond. Open Notes, then try again.');},8000);
    post(Object.assign({source:'notes-island',type:type,key:current.key},extra||{})).catch(function(e){clearPending();enable();message(e.message||String(e));});
  }
  function receive(event){
    if(!event||event.type!=='message'||!event.data||event.data.source!=='notes-main')return;
    var data=event.data;
    if(data.type==='edit-limit'){requested=true;if(current&&(!data.key||data.key===current.key)){requested=false;showEditor(true);}return;}
    if(data.type==='result'){if(!pending)return;clearPending();enable();if(data.error)message(data.error);else closeEditor(true);return;}
    if(data.type!=='state')return;
    var oldKey=current&&current.key;current=data.task||null;
    if(oldKey!==(current&&current.key)){var shouldOpen=requested;clearPending();closeEditor(false);requested=shouldOpen;}
    paintProgress();paintTime();
    if(!current){setText(task,'No running task');setText(page,'');fill(0);enable();resize();return;}
    setText(task,current.title);setText(page,current.page);
    if(expanded&&!editing&&!pending)fill(current.limit);enable();
    if(requested){requested=false;showEditor(true);}resize();
  }
  function connectionError(e){setText(task,'Notes connection unavailable');message(e.message||String(e));}
  function connect(){
    var version=++generation;
    Promise.resolve().then(function(){if(!surfaces)throw new Error('Island connection is unavailable. Reopen Notes and try again.');return surfaces.on(receive);}).then(function(cleanup){
      if(version!==generation){if(typeof cleanup==='function')cleanup();return;}
      unsubscribe=typeof cleanup==='function'?cleanup:null;return post({source:'notes-island',type:'ready'});
    }).catch(connectionError);
  }
  edit.addEventListener('click',function(){if(expanded)closeEditor(true);else showEditor(true);});
  cancel.addEventListener('click',function(){if(!pending)closeEditor(true);});
  form.addEventListener('keydown',function(event){if(event.key==='Escape'&&!pending){event.preventDefault();event.stopPropagation();closeEditor(true);}});
  form.addEventListener('input',function(){editing=true;message('');});
  form.addEventListener('submit',function(event){
    event.preventDefault();if(!current||pending)return;
    var hh=hours.value.trim()?Number(hours.value):0,mm=minutes.value.trim()?Number(minutes.value):0;
    if(!isFinite(hh)||hh<0||Math.floor(hh)!==hh){message('Hours must be a whole number of 0 or more.');return;}
    if(!isFinite(mm)||mm<0||mm>=60){message('Minutes must be 0 or more and less than 60.');return;}
    if(hh*60+mm<=0||hh*60+mm>525600){message('Enter a limit greater than zero and no more than 8760 hours.');return;}
    sendAction('set-limit',{minutes:hh*60+mm});
  });
  remove.addEventListener('click',function(){sendAction('remove-limit');});stop.addEventListener('click',function(){sendAction('stop');});
  open.addEventListener('click',function(){if(current)post({source:'notes-island',type:'open',key:current.key}).catch(function(e){message(e.message||String(e));});});
  window.addEventListener('resize',resize);
  document.addEventListener('scroll',pinViewport,true);
  document.addEventListener('focusin',function(){pinViewport();requestAnimationFrame(pinViewport);});
  if(window.ResizeObserver){var observer=new ResizeObserver(resize);observer.observe(document.body);}
  if(orc&&orc.settings&&orc.settings.on)Promise.resolve().then(function(){return orc.settings.on(function(id){if(id==='taskWarningMinutes')paintProgress();});}).catch(function(e){message(e.message||String(e));});
  window.addEventListener('pagehide',function(){generation++;focusVersion++;clearPending();if(sizeFrame!==null){cancelAnimationFrame(sizeFrame);sizeFrame=null;}var cleanup=unsubscribe;unsubscribe=null;if(cleanup)Promise.resolve().then(cleanup).catch(connectionError);});
  window.addEventListener('pageshow',function(event){if(event.persisted){connect();resize();}});
  closeEditor(false);enable();paintProgress();resize();connect();
})();
