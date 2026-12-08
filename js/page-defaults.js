window.App=window.App||{};
(function(){
  var A=App,KEY='notes.page-defaults.v1';
  function choices(){return A.TYPES.filter(function(t){return A.TEXT_TYPES.indexOf(t.type)!==-1;});}
  function read(){var raw=localStorage.getItem(KEY);var value=raw?JSON.parse(raw):{};return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}
  function get(page){if(!page)return 'p';try{var value=read()[page.id];return choices().some(function(t){return t.type===value;})?value:'p';}catch(e){return 'p';}}
  function label(page){var type=get(page),item=choices().find(function(t){return t.type===type;});return item?item.label:'Text';}
  function blank(page,type){var b=page&&page.blocks[page.blocks.length-1];return !!(b&&b.type===type&&!b.text&&!b.parentId&&!b.startedAt&&!b.pausedAt&&!b.checked&&!b.priority&&!b.schedule&&!b.productive&&!b.todoIcon&&!b.timeLimitMs&&!b.spent&&!(b.sessions&&b.sessions.length)&&!page.blocks.some(function(item){return item.parentId===b.id;}));}
  function set(page,type){
    if(!page||!choices().some(function(t){return t.type===type;}))throw new Error('Choose a supported default component.');
    var values=read(),previous=get(page),convert=blank(page,previous);
    values[page.id]=type;localStorage.setItem(KEY,JSON.stringify(values));
    if(convert){var tail=page.blocks[page.blocks.length-1];tail.type=type;tail.rev=(tail.rev||0)+1;}
    A.act.touch(page);return type;
  }
  function create(page,text){return A.blk(get(page),text||'');}
  function enter(page,block,start,end){
    var before=block.text||'',suffix=before.slice(end),type=get(page);
    var children=A.tree.descendants(page,block.id);
    if(start===0&&end===0&&before&&children.length){
      var blankRow=create(page,'');
      if(block.parentId)blankRow.parentId=block.parentId;
      page.blocks.splice(page.blocks.indexOf(block),0,blankRow);
      A.store.menu=null;A.store.focus={id:block.id,pos:'start'};A.act.touch(page);return block;
    }
    block.text=before.slice(0,start);block.rev=(block.rev||0)+1;
    var at=A.tree.end(page,block.id),tail=page.blocks[at],next;
    if(!suffix&&!block.parentId&&at===page.blocks.length-1&&tail&&blank(page,type))next=tail;
    else{next=create(page,suffix);if(block.parentId)next.parentId=block.parentId;page.blocks.splice(at,0,next);}
    A.store.menu=null;A.store.focus={id:next.id,pos:'start'};A.act.touch(page);return next;
  }
  A.pageDefaults={get:get,set:set,label:label,choices:choices,blank:blank,create:create,enter:enter};
})();