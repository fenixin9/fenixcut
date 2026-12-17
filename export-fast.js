(function(){
if(typeof createRenderer!=='function'||typeof getSink!=='function'||typeof S==='undefined')return;
var _cr=createRenderer,LW=0,LH=0;
createRenderer=function(w,h){if(S.exporting){LW=w;LH=h;}return _cr.apply(this,arguments);};
var cache={};
function sw(id){
  var s=SRC[id];if(!s||!s.vw||!s.vh||!LW)return 0;
  var k=(S.fit==='contain'?Math.min(LW/s.vw,LH/s.vh):Math.max(LW/s.vw,LH/s.vh))*1.3;
  return k>=1?0:Math.max(2,Math.round(s.vw*k/2)*2);
}
getSink=async function(MB,id){
  var wd=sw(id),key=id+'|'+wd;
  if(key in cache)return cache[key];
  var r=null;
  try{
    var inp=new MB.Input({formats:MB.ALL_FORMATS,source:new MB.BlobSource(SRC[id].file)});
    var tr=await inp.getPrimaryVideoTrack();
    if(tr&&await tr.canDecode()){
      try{r=new MB.CanvasSink(tr,wd?{width:wd,poolSize:3}:{poolSize:3});}
      catch(e){console.warn('sink opts',e);r=new MB.CanvasSink(tr);}
    }
  }catch(e){console.warn('sink',e);}
  cache[key]=r;return r;
};
})();
