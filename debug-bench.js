/* FenixCut Debug Bench v1 - mede onde o desenho de cada imagem gasta tempo (GPU/canvas). So mede, nao altera a exportacao. */
(function(){
'use strict';
var D=window.__fcDebug;if(!D||window.__fcBench)return;window.__fcBench=1;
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
  b.onclick=async function(){if(D.cur){tx.value='Espera pelo fim da exportacao.';return;}b.disabled=true;var lines=[];var log=function(s){lines.push(s);D.ev('info','BENCH '+s);tx.value=lines.join('\n');};tx.value='A medir\u2026';
    try{await bench(log);log('Fim. Carrega em "Copiar tudo": estas linhas ficam no relatorio (seccao EVENTOS).');}catch(e){log('erro: '+e.message);}b.disabled=false;};
  h.insertBefore(b,x);
}
addBtn();document.addEventListener('DOMContentLoaded',addBtn);window.addEventListener('load',addBtn);
D.ev('info','debug-bench v1 ativo');
})();
