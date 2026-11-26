window.App = window.App || {};
(function () {
  var transport=App.islandTransport,picker=document.getElementById('task-picker');
  var previous=document.getElementById('previous-task'),next=document.getElementById('next-task');
  var status=document.getElementById('task-switch-status'),error=document.getElementById('task-switch-error'),retry=document.getElementById('retry-tasks');
  var trigger=document.getElementById('change-task'),form=document.getElementById('task-switch-form');
  var nextPlanned=document.getElementById('next-planned-task'),nextTitle=document.getElementById('next-planned-title');
  var confirm=document.getElementById('confirm-task'),cancel=document.getElementById('cancel-task');
  if(!transport||!picker||!previous||!next||!status||!error||!retry||!trigger||!form||!confirm||!cancel)return;
  var tasks=[],current='',draft='',loaded=false,pending='',timer=null,signature='',unsubscribe=null;
  function text(el,value){if(el.textContent!==value)el.textContent=value;}
  function contains(id){return tasks.some(function(task){return task.id===id;});}
  function planned() { return tasks.find(task => task.id !== current && task.state !== 'running'); }
  function render(){
    var candidate=planned();
    if(nextPlanned&&nextTitle){
      nextPlanned.hidden=!candidate;
      nextPlanned.disabled=!!pending;
      if(candidate){
        text(nextTitle,candidate.title+' · '+candidate.page);
        nextPlanned.title='Choose '+candidate.title;
      }
    }
    var key=JSON.stringify([loaded,candidate?.id,tasks.map(function(task){return[task.id,task.title,task.page,task.state];})]);
    if(key!==signature){
      signature=key;
      var placeholder=document.createElement('option');
      placeholder.value='';
      text(placeholder,!loaded?'Loading tasks…':tasks.length?'Choose a task':'No unfinished tasks');
      var groups = new Map();
      tasks.forEach(function(task){
        if(!groups.has(task.pageId)){
          var group=document.createElement('optgroup');
          group.label=task.page;
          groups.set(task.pageId,group);
        }
        var option=document.createElement('option');
        option.value=task.id;
        var mark=task.id===candidate?.id?'Up next · ':task.state==='running'?'Running · ':task.state==='paused'?'Paused · ':'';
        text(option,mark+task.title);
        groups.get(task.pageId).appendChild(option);
      });
      picker.replaceChildren(placeholder,...groups.values());
    }
    var selected=form.hidden?current:draft;
    picker.value=contains(selected)?selected:'';
    picker.disabled=!loaded||!tasks.length||!!pending;
    previous.disabled=next.disabled=!loaded||!!pending||tasks.length<2;
    confirm.disabled=!loaded||!!pending||!contains(draft)||draft===current;
    var choice=tasks.find(task=>task.id===draft);
    var label=choice?.state==='paused'?'Resume task':current?'Switch task':'Start task';
    confirm.title=label;confirm.setAttribute('aria-label',label);
    var caption=confirm.querySelector('span');if(caption)text(caption,label);
    cancel.disabled=!!pending;trigger.disabled=!!pending;
    form.setAttribute('aria-busy',String(!!pending));
  }
  function fail(message){text(error,message);retry.hidden=false;}
  function clearPending(){clearTimeout(timer);timer=null;pending='';render();}
  function request(){
    text(error,'');retry.hidden=true;
    if(pending)return Promise.resolve();
    clearTimeout(timer);
    timer=setTimeout(function(){if(!loaded)fail('Open Notes to load tasks, then retry.');},8000);
    return transport.post({source:'notes-task-picker',type:'request-tasks'},'main').catch(function(err){fail(err.message||String(err));});
  }
  function close(restore){
    if(pending)return;
    form.hidden=true;trigger.setAttribute('aria-expanded','false');draft='';
    text(status,'');text(error,'');retry.hidden=true;render();
    if(restore)trigger.focus({preventScroll:true});
  }
  function show(preselect){
    if(pending)return;
    if(!form.hidden&&!preselect){close(true);return;}
    var capture=document.getElementById('capture-form'),captureToggle=document.getElementById('capture-toggle');
    if(capture&&!capture.hidden&&captureToggle)captureToggle.click();
    var limit=document.getElementById('limit-form'),limitCancel=document.getElementById('cancel-limit');
    if(limit&&!limit.hidden){if(!limitCancel||limitCancel.disabled)return;limitCancel.click();if(!limit.hidden)return;}
    draft=preselect||planned()?.id||'';
    form.hidden=false;trigger.setAttribute('aria-expanded','true');
    text(status,'');text(error,'');retry.hidden=true;render();request();
    if(!picker.disabled)picker.focus({preventScroll:true});else cancel.focus({preventScroll:true});
  }
  function submit(event){
    event.preventDefault();if(pending||form.hidden||!contains(draft))return;
    if(draft===current){close(true);return;}
    var task=tasks.find(function(item){return item.id===draft;});
    pending=Date.now().toString(36)+Math.random().toString(36).slice(2);
    var requestId=pending;
    text(error,'');retry.hidden=true;text(status,'Switching task…');render();
    clearTimeout(timer);
    timer=setTimeout(function(){clearPending();text(status,'');fail('Notes did not respond. Retry to refresh the current task.');},8000);
    transport.post({source:'notes-task-picker',type:'switch-task',requestId:requestId,pageId:task.pageId,blockId:task.blockId},'main').catch(function(err){
      if(pending!==requestId)return;clearPending();text(status,'');fail(err.message||String(err));
    });
  }
  function step(direction){
    if(form.hidden||pending||!tasks.length)return;
    var index=tasks.findIndex(function(task){return task.id===draft;});
    draft=tasks[index<0?(direction>0?0:tasks.length-1):(index+direction+tasks.length)%tasks.length].id;
    text(error,'');render();
  }
  function receive(event){
    var data=event&&event.type==='message'&&event.data;
    if(!data||data.source!=='notes-task-picker-main')return;
    if(data.type==='tasks'){
      current=data.currentId||'';
      tasks=App.orderedIslandTasks(Array.isArray(data.tasks)?data.tasks:[],current);loaded=true;
      if(!draft&&!form.hidden)draft=planned()?.id||'';
      if(draft&&!contains(draft))draft='';
      if(!pending){clearTimeout(timer);text(error,'');retry.hidden=true;}
      render();return;
    }
    if(data.type!=='switch-result'||!pending||data.requestId!==pending)return;
    if(data.task)current=JSON.stringify([data.task.pageId,data.task.blockId]);
    clearPending();
    if(data.error){text(status,'');fail(data.error);}else close(true);
  }
  function connect(){if(unsubscribe)unsubscribe();unsubscribe=transport.on(receive);request();}
  trigger.addEventListener('click',()=>show());
  if(nextPlanned)nextPlanned.addEventListener('click',()=>show(planned()?.id));
  form.addEventListener('submit',submit);
  cancel.addEventListener('click',function(){close(true);});
  form.addEventListener('keydown',function(event){if(event.key==='Escape'){event.preventDefault();event.stopPropagation();if(!pending)close(true);}});
  picker.addEventListener('change',function(){draft=picker.value;text(error,'');render();});
  previous.addEventListener('click',function(){step(-1);});next.addEventListener('click',function(){step(1);});
  retry.addEventListener('click',request);
  var editLimit=document.getElementById('edit-limit');
  if(editLimit)editLimit.addEventListener('click',function(){if(!pending)close(false);});
  if(window.MutationObserver){
    var limitForm=document.getElementById('limit-form');
    if(limitForm)new MutationObserver(function(){if(!limitForm.hidden&&!pending&&!form.hidden)close(false);}).observe(limitForm,{attributes:true,attributeFilter:['hidden']});
  }
  window.addEventListener('pagehide',function(){clearTimeout(timer);pending='';if(unsubscribe)unsubscribe();unsubscribe=null;});
  window.addEventListener('pageshow',function(event){if(event.persisted){close(false);connect();}});
  render();connect();
})();
