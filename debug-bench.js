/* FenixCut Debug Bench v1 - mede onde o desenho de cada imagem gasta tempo (GPU/canvas). So mede, nao altera a exportacao. */
(function(){
'use strict';
var D=window.__fcDebug;if(!D||window.__fcBench)return;window.__fcBench=1;

var P={hold:false,wasCur:false};D.panel=P;
function initPanel(){
  var tx=document.getElementById('fcdTxt'),h=document.getElementById('fcdHead'),pan=document.getElementById('fcdPan');
  if(!tx||!h||tx.__fcp)return !!(tx&&tx.__fcp);tx.__fcp=1;
  var d=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value'),force=false;
  Object.defineProperty(tx,'value',{configurable:true,get:function(){return d.get.call(tx);},set:function(v){if(P.hold&&!force)return;d.set.call(tx,v);}});
  P.show=function(t){force=true;try{tx.value=t;}finally{force=false;}tx.scrollTop=tx.scrollHeight;};
  P.release=function(){P.hold=false;if(D.ui)D.ui.refresh(true);};
  var x=document.getElementById('fcdX'),rep=document.createElement('button');rep.id='fcdRep';rep.textContent='Ver relatorio';rep.onclick=function(){P.release();};h.insertBefore(rep,x);
  var clr=document.getElementById('fcdClr');
  if(clr){var oc=clr.onclick;clr.onclick=function(e){if(oc)oc.call(this,e);try{localStorage.removeItem('fc_debug_last');}catch(z){}D.bench=null;P.hold=true;P.show('Painel limpo: registos, exportacoes e resultados de testes apagados.\n\nA proxima exportacao ou teste volta a registar.\n"Ver relatorio" mostra o estado atual e "Copiar tudo" copia-o.');};}
  var cp=document.getElementById('fcdCopy');if(cp)cp.addEventListener('click',function(){P.hold=false;},true);
  var ls=document.getElementById('fcdLast');if(ls){ls.addEventListener('click',function(){P.hold=false;},true);ls.addEventListener('click',function(){P.hold=true;});}
  var bt=document.getElementById('fcdBtn');if(bt)bt.addEventListener('click',function(){if(pan&&!pan.classList.contains('on')&&!D.benchBusy)P.hold=false;},true);

  var ust=document.createElement('style');
  ust.textContent='#fcdBtn[data-in]{position:static!important;right:auto!important;top:auto!important;opacity:1!important;margin-left:6px;padding:8px 10px!important;font-size:12px!important;border-radius:10px!important;white-space:nowrap;flex:0 0 auto}#fcdHead{cursor:move;touch-action:none;user-select:none;-webkit-user-select:none}#fcdHead button{cursor:pointer}#fcdPan.fcdMoved{box-sizing:border-box;resize:both;overflow:hidden;min-width:300px;min-height:180px}';
  document.head.appendChild(ust);
  var hb=h.querySelector('b');if(hb)hb.textContent='\u283f FenixCut Debug \u00b7 arrasta aqui';
  var hx=0,hy=0,dragging=false,KEY='fc_dbg_pos';
  function saveRect(){try{var r=pan.getBoundingClientRect();localStorage.setItem(KEY,JSON.stringify({l:r.left,t:r.top,w:r.width,h:r.height}));}catch(z){}}
  function toAbs(r){if(pan.classList.contains('fcdMoved'))return;r=r||pan.getBoundingClientRect();pan.style.left=r.left+'px';pan.style.top=r.top+'px';pan.style.width=r.width+'px';pan.style.height=r.height+'px';pan.style.right='auto';pan.style.bottom='auto';pan.style.margin='0';pan.style.maxWidth='none';pan.classList.add('fcdMoved');}
  function clampPan(){if(!pan.classList.contains('fcdMoved'))return;var w=Math.min(pan.offsetWidth,innerWidth),l=Math.min(Math.max(80-w,parseFloat(pan.style.left)||0),innerWidth-80),t=Math.min(Math.max(0,parseFloat(pan.style.top)||0),innerHeight-40);pan.style.left=l+'px';pan.style.top=t+'px';if(pan.offsetWidth>innerWidth)pan.style.width=innerWidth+'px';if(pan.offsetHeight>innerHeight)pan.style.height=innerHeight+'px';}
  function resetPan(){['left','top','width','height','right','bottom','margin','maxWidth'].forEach(function(k){pan.style[k]='';});pan.classList.remove('fcdMoved');try{localStorage.removeItem(KEY);}catch(z){}}
  try{var sv=JSON.parse(localStorage.getItem(KEY)||'null');if(sv&&sv.w>0){toAbs({left:sv.l,top:sv.t,width:sv.w,height:sv.h});clampPan();}}catch(z){}
  h.addEventListener('pointerdown',function(e){if(e.target.closest('button'))return;toAbs();var r=pan.getBoundingClientRect();hx=e.clientX-r.left;hy=e.clientY-r.top;dragging=true;try{h.setPointerCapture(e.pointerId);}catch(z){}e.preventDefault();});
  h.addEventListener('pointermove',function(e){if(!dragging)return;var w=pan.offsetWidth,l=Math.min(Math.max(80-w,e.clientX-hx),innerWidth-80),t=Math.min(Math.max(0,e.clientY-hy),innerHeight-40);pan.style.left=l+'px';pan.style.top=t+'px';});
  ['pointerup','pointercancel'].forEach(function(n){h.addEventListener(n,function(){if(!dragging)return;dragging=false;saveRect();});});
  pan.addEventListener('pointerup',function(){if(!dragging&&pan.classList.contains('fcdMoved'))saveRect();});
  h.addEventListener('dblclick',function(e){if(e.target.closest('button'))return;resetPan();});
  window.addEventListener('resize',clampPan);
  placeBtn();
  setInterval(function(){var c=!!D.cur;if(c&&!P.wasCur&&P.hold&&!D.benchBusy)P.release();P.wasCur=c;},500);
  return true;
}
function placeBtn(){var bt=document.getElementById('fcdBtn'),ex=document.getElementById('btnExport');if(!bt)return false;if(bt.getAttribute('data-in'))return true;if(!ex||!ex.parentNode)return false;ex.parentNode.insertBefore(bt,ex.nextSibling);bt.setAttribute('data-in','1');return true;}

D.runUI=async function(tag,fn){
  if(!initPanel()){return;}
  if(D.cur){P.hold=true;P.show('Espera pelo fim da exportacao e tenta de novo.');return;}
  if(D.benchBusy)return;
  D.benchBusy=true;P.hold=true;['fcdBench','fcdBench2'].forEach(function(i){var e=document.getElementById(i);if(e)e.disabled=true;});
  var lines=[],log=function(s){lines.push(s);D.ev('info',tag+' '+s);P.show(lines.join('\n'));};
  log('A iniciar o teste. Nao feches o painel nem mudes de separador.');
  try{await fn(log);}catch(e){log('erro: '+(e&&e.message));}
  D.benchBusy=false;['fcdBench','fcdBench2'].forEach(function(i){var e=document.getElementById(i);if(e)e.disabled=false;});
  log('--- Fim. "Copiar tudo" copia o relatorio completo (inclui estas linhas). "Ver relatorio" volta ao relatorio. ---');
};
initPanel();placeBtn();document.addEventListener('DOMContentLoaded',function(){initPanel();placeBtn();});window.addEventListener('load',function(){initPanel();placeBtn();setTimeout(placeBtn,800);});
var now=function(){return performance.now();};
var G={tex:0,texN:0,texSrc:{},draw:0,drawN:0,d2:0,d2N:0,d2Src:{},fin:0};
function tn(x){try{return x&&x.constructor?x.constructor.name:typeof x;}catch(e){return '?';}}
function rst(){G={tex:0,texN:0,texSrc:{},draw:0,drawN:0,d2:0,d2N:0,d2Src:{},fin:0};}
function wrap(P,name,fn){try{var o=P[name];if(!o)return;P[name]=function(){if(!D.cur)return o.apply(this,arguments);return fn.call(this,o,arguments);};}catch(e){}}
['WebGLRenderingContext','WebGL2RenderingContext'].forEach(function(k){var C=window[k];if(!C)return;var P=C.prototype;
  wrap(P,'texImage2D',function(o,a){var t=now();try{return o.apply(this,a);}finally{G.tex+=now()-t;G.texN++;var s=tn(a[a.length-1]);G.texSrc[s]=(G.texSrc[s]||0)+1;}});
  wrap(P,'drawArrays',function(o,a){var t=now();try{return o.apply(this,a);}finally{G.draw+=now()-t;G.drawN++;}});
});
if(window.CanvasRenderingContext2D)wrap(CanvasRenderingContext2D.prototype,'drawImage',function(o,a){var t=now();try{return o.apply(this,a);}finally{var d=now()-t,s=tn(a[0]);G.d2+=d;G.d2N++;G.d2Src[s]=G.d2Src[s]||{n:0,ms:0};G.d2Src[s].n++;G.d2Src[s].ms+=d;}});
function f1(x){return (Math.round(x*10)/10).toFixed(1);}
function summary(){
  var n=Math.max(1,G.drawN);
  var l='GL por imagem (ms): texImage2D '+f1(G.tex/n)+' [origem: '+JSON.stringify(G.texSrc)+'] \u00b7 drawArrays '+f1(G.draw/n)+' \u00b7 drawImage 2D total '+f1(G.d2/n)+' [por origem: '+Object.keys(G.d2Src).map(function(k){return k+' x'+G.d2Src[k].n+' '+f1(G.d2Src[k].ms/n)+' ms/img';}).join(', ')+'] \u00b7 imagens(drawArrays)='+G.drawN;
  return l;
}
try{if(typeof runExport==='function'){var _re=runExport;runExport=async function(){rst();var t=setInterval(function(){if(D.cur&&G.drawN&&G.drawN%300<40)D.ev('info','amostra '+summary());},9000);try{return await _re.apply(this,arguments);}finally{clearInterval(t);D.ev('info','RESUMO GL '+summary());}};}}catch(e){D.ev('warn','bench hook: '+e.message);}

var wait=function(ms){return new Promise(function(r){setTimeout(r,ms||0);});};
async function bench(log){
  var W=1664,H=1082,OW=1280,OH=720,N=40,R=[];
  var src=document.createElement('canvas');src.width=W;src.height=H;var sc=src.getContext('2d');sc.fillStyle='#345';sc.fillRect(0,0,W,H);
  for(var i=0;i<300;i++){sc.fillStyle='hsl('+(i*11%360)+',70%,50%)';sc.fillRect(Math.random()*W,Math.random()*H,220,120);}
  var gc=document.createElement('canvas');gc.width=OW;gc.height=OH;
  var gl=gc.getContext('webgl',{alpha:false,preserveDrawingBuffer:true,antialias:false});
  if(!gl){log('WebGL indisponivel');return;}
  var vs='attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,1.-(p.y*.5+.5));gl_Position=vec4(p,0.,1.);}';
  var fs='precision highp float;varying vec2 uv;uniform sampler2D tex;void main(){vec3 c=texture2D(tex,uv).rgb;gl_FragColor=vec4(c,1.);}';
  var sh=function(t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o;};
  var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr);
  var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  var l=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
  var tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(function(x){gl.texParameteri(gl.TEXTURE_2D,x[0],x[1]);});
  gl.viewport(0,0,OW,OH);
  var px=new Uint8Array(4),sync=function(){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);};
  var out=document.createElement('canvas');out.width=OW;out.height=OH;var oc=out.getContext('2d');
  async function run(name,fn,cleanup){
    try{for(var i=0;i<3;i++){var r=await fn();if(cleanup)cleanup(r);}
      var t=now();for(var j=0;j<N;j++){var r2=await fn();if(cleanup)cleanup(r2);}
      var ms=(now()-t)/N;R.push([name,ms]);log('  '+name+': '+f1(ms)+' ms/img');
    }catch(e){R.push([name,null]);log('  '+name+': indisponivel ('+e.message+')');}
    await wait(0);
  }
  log('Teste de render (media de '+N+' repeticoes; origem '+W+'x'+H+' -> saida '+OW+'x'+OH+'):');
  await run('A. texImage2D(canvas 2D)+sync',function(){gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);sync();});
  if(window.OffscreenCanvas){var oc2=new OffscreenCanvas(W,H);oc2.getContext('2d').drawImage(src,0,0);
    await run('B. texImage2D(OffscreenCanvas)+sync',function(){gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,oc2);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);sync();});}
  await run('C. createImageBitmap+texImage2D+sync',async function(){var bm=await createImageBitmap(src);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bm);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);sync();return bm;},function(bm){bm&&bm.close&&bm.close();});
  if(window.VideoFrame)await run('D. VideoFrame(canvas)+texImage2D+sync',function(){var vf=new VideoFrame(src,{timestamp:0});gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,vf);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);sync();return vf;},function(vf){vf.close();});
  gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
  await run('E. so desenhar (textura ja carregada)+sync',function(){gl.drawArrays(gl.TRIANGLE_STRIP,0,4);sync();});
  await run('F. desenhar + drawImage(WebGL->2D)',function(){gl.drawArrays(gl.TRIANGLE_STRIP,0,4);oc.drawImage(gc,0,0);var d=oc.getImageData(0,0,1,1);});
  if(window.VideoFrame)await run('G. desenhar + new VideoFrame(canvas WebGL)',function(){gl.drawArrays(gl.TRIANGLE_STRIP,0,4);var vf=new VideoFrame(gc,{timestamp:0});return vf;},function(vf){vf.close();});
  if(window.VideoFrame)await run('H. new VideoFrame(canvas 2D de saida)',function(){return new VideoFrame(out,{timestamp:0});},function(vf){vf.close();});
  D.bench=R;return R;
}
D.runBench=bench;
function addBtn(){
  var h=document.getElementById('fcdHead'),x=document.getElementById('fcdX'),tx=document.getElementById('fcdTxt');
  if(!h||!x||document.getElementById('fcdBench'))return;
  var b=document.createElement('button');b.id='fcdBench';b.textContent='Teste de render';
  b.onclick=function(){D.runUI('BENCH',bench);};
  h.insertBefore(b,x);
}
addBtn();document.addEventListener('DOMContentLoaded',addBtn);window.addEventListener('load',addBtn);
D.ev('info','debug-bench v1 ativo');
})();
/* ---------- teste de descodificacao no ficheiro real ---------- */
(function(){
var now=function(){return performance.now();},f1=function(x){return (Math.round(x*10)/10).toFixed(1);};
async function bench2(log){
  var c=(typeof S!=='undefined'&&S.clips&&S.clips[0]);if(!c){log('Sem clips no projeto.');return;}
  var MB=await loadMB(),f=SRC[c.src].file;
  var t0=Math.min(c.in+20,Math.max(c.in,c.out-8)),dur=5,fps=24,n=dur*fps,ts=[];for(var i=0;i<n;i++)ts.push(t0+i/fps);
  log('Teste de descodificacao no ficheiro real: '+n+' imagens a '+fps+' fps, a partir de '+f1(t0)+' s da origem');
  var inp=new MB.Input({formats:MB.ALL_FORMATS,source:new MB.BlobSource(f)}),tr=await inp.getPrimaryVideoTrack();
  log('  faixa: '+tr.codec+' '+tr.displayWidth+'x'+tr.displayHeight);
  var gc=document.createElement('canvas');gc.width=1280;gc.height=720;
  var gl=gc.getContext('webgl',{alpha:false,preserveDrawingBuffer:true,antialias:false}),px=new Uint8Array(4),tex=null;
  if(gl){var vs='attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,1.-(p.y*.5+.5));gl_Position=vec4(p,0.,1.);}',fs='precision highp float;varying vec2 uv;uniform sampler2D tex;void main(){gl_FragColor=vec4(texture2D(tex,uv).rgb,1.);}';
    var sh=function(t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o;},pr=gl.createProgram();
    gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr);
    var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    var l=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
    tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(function(x){gl.texParameteri(gl.TEXTURE_2D,x[0],x[1]);});
    gl.viewport(0,0,1280,720);}
  var up=function(src){gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);};
  async function T(name,fn){try{log('  a medir: '+name+' ...');var t=now(),r=await Promise.race([fn(),new Promise(function(_,rej){setTimeout(function(){rej(new Error('excedeu 40 s'));},40000);})]),ms=now()-t;log('  '+name+': '+f1(ms/r.n)+' ms por '+(r.unit||'imagem')+' ('+f1(r.n/(ms/1000))+' por s; '+r.n+' em '+Math.round(ms)+' ms)');}catch(e){log('  '+name+': falhou ('+e.message+')');}}
  await T('1. so descodificar tudo (VideoSampleSink, imagens da origem)',async function(){var s=new MB.VideoSampleSink(tr),k=0;for await(var x of s.samples(t0,t0+dur)){x.close();k++;}return{n:k,unit:'imagem da origem'};});
  await T('2. descodificar a 24 fps (VideoSampleSink, sem desenhar)',async function(){var s=new MB.VideoSampleSink(tr),k=0;for await(var x of s.samplesAtTimestamps(ts)){if(x)x.close();k++;}return{n:k};});
  await T('3. CanvasSink tamanho original, so iterar',async function(){var s=new MB.CanvasSink(tr),k=0;for await(var r of s.canvasesAtTimestamps(ts)){k++;}return{n:k};});
  await T('4. CanvasSink largura 1664, so iterar',async function(){var s=new MB.CanvasSink(tr,{width:1664,poolSize:3}),k=0;for await(var r of s.canvasesAtTimestamps(ts)){k++;}return{n:k};});
  if(gl){
    await T('5. CanvasSink largura 1664 + texImage2D (o que a app faz hoje)',async function(){var s=new MB.CanvasSink(tr,{width:1664,poolSize:3}),k=0;for await(var r of s.canvasesAtTimestamps(ts)){up(r.canvas);k++;}return{n:k};});
    await T('6. VideoSampleSink + VideoFrame + texImage2D',async function(){var s=new MB.VideoSampleSink(tr),k=0;for await(var x of s.samplesAtTimestamps(ts)){if(!x)continue;var vf=x.toVideoFrame();try{up(vf);}finally{vf.close();x.close();}k++;}return{n:k};});
  }
  }
var D=window.__fcDebug;D.runBench2=bench2;
function addBtn2(){
  var h=document.getElementById('fcdHead'),x=document.getElementById('fcdX'),tx=document.getElementById('fcdTxt');
  if(!h||!x||document.getElementById('fcdBench2'))return;
  var b=document.createElement('button');b.id='fcdBench2';b.textContent='Teste de descodificacao';
  b.onclick=function(){D.runUI('BENCH2',bench2);};
  h.insertBefore(b,x);
}
addBtn2();document.addEventListener('DOMContentLoaded',addBtn2);window.addEventListener('load',addBtn2);
})();

