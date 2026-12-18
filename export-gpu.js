/* FenixCut: exportacao rapida - envia cada imagem descodificada (VideoFrame) direto para a GPU, sem canvas intermedio. */
(function(){
'use strict';
if(typeof getSink!=='function'||typeof VideoFrame==='undefined')return;
try{var VP=VideoFrame.prototype;
  if(!('width' in VP))Object.defineProperty(VP,'width',{configurable:true,get:function(){return this.displayWidth;}});
  if(!('height' in VP))Object.defineProperty(VP,'height',{configurable:true,get:function(){return this.displayHeight;}});
}catch(e){}
var _g=getSink,cache={};
async function* gen(vs,times){
  var cur=null;
  try{
    for await(var s of vs.samplesAtTimestamps(times)){
      if(!s){yield null;continue;}
      if(s!==cur){if(cur){try{cur.close();}catch(e){}}cur=s;}
      var vf=null;
      try{vf=cur.toVideoFrame();yield{canvas:vf};}
      finally{try{if(vf)vf.close();}catch(e){}}
    }
  }finally{if(cur){try{cur.close();}catch(e){}}}
}
getSink=async function(MB,id){
  var base=await _g.apply(this,arguments);
  if(!base)return base;
  try{
    if(localStorage.getItem('fc_nogpu')==='1')return base;
    if(!MB||!MB.VideoSampleSink||!MB.Input)return base;
    if(id in cache)return cache[id]||base;
    var inp=new MB.Input({formats:MB.ALL_FORMATS,source:new MB.BlobSource(SRC[id].file)});
    var tr=await inp.getPrimaryVideoTrack();
    if(!tr||!(await tr.canDecode())||(tr.rotation&&tr.rotation%360!==0)){cache[id]=null;return base;}
    var vs=new MB.VideoSampleSink(tr);
    cache[id]={canvasesAtTimestamps:function(times){return gen(vs,times);}};
    console.info('export-gpu: VideoSampleSink ativo para '+(SRC[id].name||id));
    return cache[id];
  }catch(e){console.warn('export-gpu: a usar o caminho antigo ('+e.message+')');cache[id]=null;return base;}
};
})();
