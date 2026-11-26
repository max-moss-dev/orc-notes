window.App = window.App || {};
(function () {
  const island = window.orc?.island;
  if (!island) return;
  var A=App,settings=window.orc.settings,surfaces=A.islandTransport;
  var last='',lastPageState='',shown=false,active=true,pending=false,dirty=false,failed=false,pagePending=false;
  var alternatingTask='',alternatingSince=0;
  function preference(id,fallback){var value=settings?settings.get(id):null;return value==null?fallback:value;}
  function current(){return A.store.loaded?A.taskPauses.current():null;}
  function taskKey(item){return[item.page.id,item.block.id,item.block.startedAt||item.block.pausedAt].join(':');}
  function report(error){if(failed)return;failed=true;A.setStatus('Dynamic Island: '+(error.message||String(error)),true);}
  function nativeCall(fn){return Promise.resolve().then(fn);}
  function post(message){return surfaces.post(message,'island');}
  function displayFor(item,d,now){
    if(item.block.pausedAt)return{text:'Paused',kind:'paused'};
    var mode=preference('islandOverLimitDisplay','alternate'),total=preference('islandTotalSeconds',25),secondary=preference('islandOvertimeSeconds',5);
    var key=[taskKey(item),d.limit,d.state==='over',mode,total,secondary].join(':');
    if(alternatingTask!==key){alternatingTask=key;alternatingSince=now;}
    return A.islandDisplay({limit:d.limit,over:d.state==='over',elapsed:A.timer.format(d.elapsed,true),remaining:A.timer.format(Math.max(0,d.limit-d.elapsed),true)+' left',overtime:'+'+A.timer.format(Math.max(0,d.elapsed-d.limit),true),mode:mode,totalSeconds:total,secondarySeconds:secondary,since:alternatingSince,now:now});
  }
  function statusFor(item){
    var now=Date.now(),d=A.limits.info(item.block,now),page=item.page.title.trim()||'Untitled',paused=!!item.block.pausedAt;
    var elapsed=A.timer.format(d.elapsed,true),over='+'+A.timer.format(Math.max(0,d.elapsed-d.limit),true),remaining=A.timer.format(Math.max(0,d.limit-d.elapsed),true);
    var display=displayFor(item,d,now),trailing=display.text;
    if(trailing.length>12)trailing=trailing.replace(/ left$/,'');
    var subtitle=d.limit?(d.state==='over'?'Over limit: '+over:'Time left: '+remaining)+' · Total time: '+elapsed:'Total time: '+elapsed;
    var logged=A.productive&&A.productive.logged?A.productive.logged(item.block,now):null;
    if(logged!=null)subtitle+=' · Productive today: '+A.productive.format(logged);
    if(paused)subtitle='Paused: '+A.timer.format(now-item.block.pausedAt,true)+' · '+subtitle;
    var status={playing:!paused,timer:true,status:d.state==='over'?'error':d.state==='near'?'warning':'information',title:(item.block.text||'').trim()||'To-do',subtitle:subtitle+' · '+page,icon:paused?'pause.fill':d.state==='over'?'exclamationmark.circle.fill':d.state==='near'?'exclamationmark.triangle.fill':(item.block.todoIcon&&item.block.todoIcon.sf)||'checklist',tint:paused?'#AAAAAA':d.state==='over'?'#E34D43':d.state==='near'?'#E8952F':'#FFFFFF',trailing:trailing.slice(0,12),actions:[{id:paused?'resume':'pause',title:paused?'Resume task':'Pause task',icon:paused?'play.fill':'pause.fill'},{id:'stop',title:'Stop timer',icon:'stop.fill'},{id:'show',title:'Open to-do',icon:'note.text',open:true}]};
    if(d.limit&&preference('islandShowProgress',true)!==false)status.progress=Math.max(0,Math.min(1,d.ratio));
    /* A generated to-do icon shows as the mark left of the camera while nothing warns. */
    if(item.block.todoIcon&&item.block.todoIcon.image&&!paused&&!d.state)status.image=item.block.todoIcon.image;
    return status;
  }
  A.islandTaskStatus=statusFor;
  async function sendState(force){
    if(!force&&pagePending)return;
    var item=current(),data=null;
    if(item){
      var now=Date.now(),d=A.limits.info(item.block,now),display=displayFor(item,d,now);
      data={key:taskKey(item),title:(item.block.text||'').trim()||'To-do',page:item.page.title.trim()||'Untitled',limit:d.limit,remaining:d.limit?(d.state==='over'?'+'+A.timer.format(d.elapsed-d.limit,true)+' over':A.timer.format(d.limit-d.elapsed,true)+' left'):'No limit',elapsed:'Total time: '+A.timer.format(d.elapsed,true),display:display.text,displayKind:display.kind,paused:!!item.block.pausedAt,pausedAt:Number(item.block.pausedAt)||0};
    }
    var live=!data&&A.productive&&A.productive.view?A.productive.view():null;
    var message={source:'notes-main',type:'state',task:data,productive:live},key=JSON.stringify(message);
    if(!force&&key===lastPageState)return;
    pagePending=true;
    try{await post(message);lastPageState=key;}finally{pagePending=false;}
  }
  async function sync(){
    if(!active)return;
    if(pending){dirty=true;return;}
    pending=true;
    try{
      await sendState(false);
      var item=current(),status=item?statusFor(item):null;
      if(!item){alternatingTask='';alternatingSince=0;}
      var key=status?JSON.stringify(status):'';
      if(key!==last||(!status&&shown)){
        if(status){await island.update(status);shown=true;}
        else if(shown){await island.end('main');shown=false;}
        last=key;
      }
      failed=false;
    }catch(error){report(error);}
    finally{pending=false;if(!active)nativeCall(function(){return island.end('main');}).catch(report);else if(dirty){dirty=false;sync();}}
  }
  function openTask(item){A.act.select(item.page.id);A.act.focus(item.block.id,'end');}
  function change(item,type){
    if(type==='stop')A.taskPauses.stop(item.page,item.block);
    else if(type==='pause')A.taskPauses.pause(item.page,item.block);
    else if(type==='resume')A.taskPauses.resume(item.page,item.block);
    A.flush();
  }
  nativeCall(function(){return island.on('action',function(event){
    nativeCall(async function(){
      var item=current();if(!item){await sync();return;}
      if(['pause','resume','stop'].indexOf(event.id)!==-1){change(item,event.id);A.setStatus(event.id==='pause'?'Task paused.':event.id==='resume'?'Task resumed.':'Timer stopped.');}
      else if(event.id==='show')openTask(item);
      else if(event.id==='limit'){await sendState(true);await post({source:'notes-main',type:'edit-limit',key:taskKey(item)});}
      await sync();
    }).catch(report);
  });}).catch(report);
  surfaces.on(function(event){
    var data=event&&event.type==='message'&&event.data;
    if(!data||data.source!=='notes-island')return;
    nativeCall(async function(){
      if(data.type==='ready'){await sendState(true);return;}
      var pr=A.productive,prMap={'productive-stop':'stopLive','productive-pause':'pauseLive','productive-resume':'resumeLive','productive-open':'openTask'};
      if(data.type==='productive-limit'){if(pr&&pr.setLimit)await pr.setLimit(data.minutes);await post({source:'notes-main',type:'result',error:''});await sendState(true);return;}
      if(prMap[data.type]){if(pr&&pr[prMap[data.type]])await pr[prMap[data.type]]();await post({source:'notes-main',type:'result',error:''});await sendState(true);return;}
      var item=current(),error='';
      try{
        if(!item||data.key!==taskKey(item))throw new Error('The current task changed. Try again.');
        if(data.type==='set-limit')A.limits.set(item.page,item.block,data.minutes);
        else if(data.type==='remove-limit')A.limits.clear(item.page,item.block);
        else if(['pause','resume','stop'].indexOf(data.type)!==-1)change(item,data.type);
        else if(data.type==='open'){openTask(item);if(window.orc.app&&window.orc.app.open)await window.orc.app.open();}
      }catch(e){error=e.message||String(e);}
      await post({source:'notes-main',type:'result',error:error});await sendState(true);await sync();
    }).catch(report);
  });
  if(settings&&settings.on)nativeCall(function(){return settings.on(function(id){if(['islandOverLimitDisplay','islandTotalSeconds','islandOvertimeSeconds','islandShowProgress','taskWarningMinutes'].indexOf(id)!==-1)sync();});}).catch(report);
  A.subscribe(sync);
  var timer=setInterval(sync,1000);
  window.addEventListener('pagehide',function(){active=false;clearInterval(timer);A.unsubscribe(sync);nativeCall(function(){return island.end('main');}).catch(report);last='';lastPageState='';shown=false;alternatingTask='';alternatingSince=0;});
  window.addEventListener('pageshow',function(){if(active)return;active=true;A.subscribe(sync);timer=setInterval(sync,1000);sync();});
})();
