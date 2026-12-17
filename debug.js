/* FenixCut Debug v1 \u2014 ferramenta de diagnostico (nao altera a exportacao, so mede e regista). */
(function(){
'use strict';
if(window.__fcDebug)return;
var now=function(){return performance.now();};
var D=window.__fcDebug={v:1,sessions:[],events:[],cur:null,probe:[],probeDone:false,loadedAt:Date.now()};
var H={};
function clip(s,n){s=String(s);return s.length>n?s.slice(0,n)+'\u2026':s;}
function sj(o,n){try{var seen=[];return clip(JSON.stringify(o,function(k,v){if(typeof v==='function')return undefined;if(typeof Node!=='undefined'&&v instanceof Node)return '[Node]';if(v&&typeof v==='object'){if(seen.indexOf(v)>-1)return '[circ]';seen.push(v);}return v;}),n||300);}catch(e){return '[obj]';}}
function g(f,d){try{var r=f();return r===undefined?d:r;}catch(e){return d;}}
function pad(n,l){n=String(n);while(n.length<l)n='0'+n;return n;}
function pads(n,l){n=String(n);while(n.length<l)n=' '+n;return n;}
function ts(ms){ms=Math.max(0,ms);var s=ms/1000;return pad(Math.floor(s/60),2)+':'+pad((s%60).toFixed(1),4);}
function dur(ms){if(ms<10000)return f1(ms/1000)+' s';var s=Math.round(ms/1000);return s>=60?Math.floor(s/60)+' min '+pad(s%60,2)+' s':s+' s';}
function f1(x){return (Math.round(x*10)/10).toFixed(1);}
function ev(lvl,msg){var e={t:now(),lvl:lvl,msg:clip(msg,700)};if(D.cur)e.st=e.t-D.cur.t0;D.events.push(e);if(D.events.length>700)D.events.shift();}
D.ev=ev;

['warn','error','info'].forEach(function(k){var o=console[k];if(!o)return;console[k]=function(){try{ev(k,Array.prototype.map.call(arguments,function(a){return a instanceof Error?(a.message+(a.stack?' | '+a.stack.split('\n')[0]:'')):(a&&typeof a==='object'?sj(a,200):String(a));}).join(' '));}catch(e){}return o.apply(console,arguments);};});
window.addEventListener('error',function(e){try{if(e.target&&e.target!==window&&(e.target.src||e.target.href)){ev('error','falha a carregar recurso: '+(e.target.src||e.target.href));}else{ev('error','erro nao tratado: '+e.message+' @'+String(e.filename||'').split('/').pop()+':'+e.lineno+':'+e.colno);}}catch(x){}},true);
window.addEventListener('unhandledrejection',function(e){try{var r=e.reason;ev('error','promessa rejeitada: '+(r&&r.message?r.message:String(r)));}catch(x){}});
window.addEventListener('online',function(){ev('info','rede: online');});
window.addEventListener('offline',function(){ev('warn','rede: offline');});
document.addEventListener('visibilitychange',function(){var s=D.cur;if(document.hidden){ev('warn','pagina oculta (separador em segundo plano)');if(s)s.hidSince=now();}else{ev('info','pagina visivel de novo');if(s&&s.hidSince){s.hiddenMs+=now()-s.hidSince;s.hidSince=0;}}});

var T={decode:0,decodeN:0,render:0,addSync:0,addAll:0,addN:0,aDec:0,aRender:0,aAdd:0,aSec:0,frames:0};
function snapT(){var o={};for(var k in T)o[k]=T[k];return o;}

function begin(opts){
  if(D.cur)return D.cur;
  for(var k in T)T[k]=0;
  var s={id:D.sessions.length+1,start:new Date().toISOString(),t0:now(),opts:{},phases:[],attempts:[],progress:[],samples:[],lastKey:'',lastProg:-1e9,hiddenMs:0,hidSince:document.hidden?now():0,firstFrame:null,maxLag:0,lagSum:0,lagN:0,wLag:0,res:null,err:null,cancelled:false,end:null,sinks:[],tracks:[],project:null,env:null};
  try{['w','h','fps','method','codec','bitrate','mbps','bm','audio','quality','q','res'].forEach(function(k){if(opts&&opts[k]!==undefined)s.opts[k]=opts[k];});}catch(e){}
  s.project=projectSnap();
  s.last=snapT();s.lastF=0;s.lastS=s.t0;
  D.cur=s;D.sessions.push(s);if(D.sessions.length>6)D.sessions.shift();
  var lt=now();
  s.lagTimer=setInterval(function(){var n=now(),l=Math.max(0,n-lt-200);lt=n;s.wLag=Math.max(s.wLag,l);s.maxLag=Math.max(s.maxLag,l);s.lagSum+=l;s.lagN++;},200);
  s.sampTimer=setInterval(function(){sample(s);},3000);
  ev('info','=== exportacao #'+s.id+' iniciada \u00b7 '+sj(s.opts,300));
  return s;
}
function sample(s){
  var n=now(),dt=(n-s.lastS)/1000,df=T.frames-s.lastF;if(dt<=0)return;
  var per=function(k){return df>0?(T[k]-s.last[k])/df:0;};
  var row={t:Math.round((n-s.t0)/1000),fps:df/dt,frames:T.frames,dec:per('decode'),ren:per('render'),add:per('addAll'),addS:per('addSync'),aud:df>0?((T.aDec-s.last.aDec)+(T.aRender-s.last.aRender)+(T.aAdd-s.last.aAdd))/df:0,lag:s.wLag,heap:g(function(){return Math.round(performance.memory.usedJSHeapSize/1048576);},null)};
  s.samples.push(row);if(s.samples.length>500)s.samples=s.samples.filter(function(_,i){return i%2===0;});
  s.last=snapT();s.lastF=T.frames;s.lastS=n;s.wLag=0;
  D.live=row;
}
function phase(s,msg){s.phases.push({t:Math.round(now()-s.t0),msg:clip(msg,120)});}
function onProg(s,p,m){
  if(typeof m!=='string')return;
  var key=m.replace(/\d+(\.\d+)?/g,'#');
  if(key!==s.lastKey){s.lastKey=key;phase(s,m);}
  var n=now();if(n-s.lastProg>=10000){s.lastProg=n;s.progress.push({t:Math.round(n-s.t0),p:p,m:clip(m,100)});if(s.progress.length>200)s.progress.shift();}
}
function finish(s,out,err){
  clearInterval(s.lagTimer);clearInterval(s.sampTimer);sample(s);
  s.end=now();s.wall=s.end-s.t0;if(s.hidSince){s.hiddenMs+=s.end-s.hidSince;s.hidSince=0;}
  s.T=snapT();
  if(err){s.err={msg:err.message||String(err),stack:clip((err.stack||'').split('\n').slice(0,4).join(' | '),500)};s.cancelled=(err.message==='cancelado');}
  else if(out){s.res={ext:out.ext,size:out.blob&&out.blob.size,info:out.info};}
  D.cur=null;D.live=null;
  ev(err?'error':'info','=== exportacao #'+s.id+(err?(s.cancelled?' cancelada':' FALHOU: '+s.err.msg):' concluida em '+dur(s.wall)));
  try{localStorage.setItem('fc_debug_last',clip(buildReport(),180000));}catch(e){}
  if(D.ui)D.ui.refresh(true);
}
function projectSnap(){
  var p={ratio:null,fit:null,total:null,scal:{},arr:{},clips:[],src:[]};
  try{if(typeof S!=='undefined'&&S){p.ratio=S.ratio;p.fit=S.fit;p.total=S.total;
    Object.keys(S).forEach(function(k){var v=S[k];if(Array.isArray(v))p.arr[k]=v.length;else if(v===null||['number','string','boolean'].indexOf(typeof v)>-1)p.scal[k]=typeof v==='string'?clip(v,60):v;});
    (S.clips||[]).slice(0,40).forEach(function(c){p.clips.push(sj(c,420));});}}catch(e){}
  try{if(typeof SRC!=='undefined'&&SRC){Object.keys(SRC).forEach(function(id){var x=SRC[id];p.src.push({id:id,name:clip(x.name||'',70),size:g(function(){return x.file.size;},null),type:g(function(){return x.file.type;},''),vw:x.vw,vh:x.vh,dur:g(function(){return x.video.duration;},null)});});}}catch(e){}
  return p;
}

function patchMB(m){
  if(!m||m.__fcp)return;try{m.__fcp=1;}catch(e){}
  var P;
  try{P=m.Input&&m.Input.prototype;if(P&&P.getPrimaryVideoTrack){var o1=P.getPrimaryVideoTrack;P.getPrimaryVideoTrack=async function(){var tr=await o1.apply(this,arguments);try{if(tr){var d={codec:tr.codec,w:tr.displayWidth,h:tr.displayHeight,rot:tr.rotation};if(typeof tr.computePacketStats==='function'){try{var ps=await tr.computePacketStats(120);d.pktRate=ps&&ps.averagePacketRate;d.kbps=ps&&Math.round(ps.averageBitrate/1000);}catch(e){}}if(D.cur)D.cur.tracks.push('video '+sj(d,200));ev('info','faixa de video de origem: '+sj(d,200));}}catch(e){}return tr;};}
    if(P&&P.getPrimaryAudioTrack){var o2=P.getPrimaryAudioTrack;P.getPrimaryAudioTrack=async function(){var tr=await o2.apply(this,arguments);try{if(tr){var d={codec:tr.codec,sr:tr.sampleRate,ch:tr.numberOfChannels};if(D.cur)D.cur.tracks.push('audio '+sj(d,200));ev('info','faixa de audio de origem: '+sj(d,200));}else ev('warn','video de origem sem faixa de audio');}catch(e){}return tr;};}}catch(e){ev('warn','patch Input falhou: '+e.message);}
  try{P=m.CanvasSink&&m.CanvasSink.prototype;if(P&&P.canvasesAtTimestamps){var o3=P.canvasesAtTimestamps;P.canvasesAtTimestamps=function(){var it=o3.apply(this,arguments);return{[Symbol.asyncIterator]:function(){return this;},next:async function(v){var t=now();try{return await it.next(v);}finally{T.decode+=now()-t;T.decodeN++;}},return:function(v){return it.return?it.return(v):Promise.resolve({done:true,value:v});},throw:function(e){return it.throw?it.throw(e):Promise.reject(e);}};};}}catch(e){ev('warn','patch CanvasSink falhou: '+e.message);}
  try{P=m.CanvasSource&&m.CanvasSource.prototype;if(P&&P.add){var o4=P.add;P.add=function(){var t=now(),p=o4.apply(this,arguments);T.addSync+=now()-t;T.addN++;return Promise.resolve(p).then(function(r){T.addAll+=now()-t;return r;},function(e){T.addAll+=now()-t;ev('error','CanvasSource.add falhou: '+(e&&e.message));throw e;});};}}catch(e){ev('warn','patch CanvasSource falhou: '+e.message);}
  try{P=m.AudioBufferSource&&m.AudioBufferSource.prototype;if(P&&P.add){var o5=P.add;P.add=function(b){var t=now();var r;try{r=o5.apply(this,arguments);}catch(e){ev('error','AudioBufferSource.add falhou: '+e.message);throw e;}return Promise.resolve(r).then(function(x){T.aAdd+=now()-t;T.aSec+=g(function(){return b.duration;},0);return x;},function(e){ev('error','AudioBufferSource.add rejeitou: '+(e&&e.message));throw e;});};}}catch(e){}
  try{P=m.AudioBufferSink&&m.AudioBufferSink.prototype;if(P&&P.buffers){var o6=P.buffers;P.buffers=function(){var it=o6.apply(this,arguments);return{[Symbol.asyncIterator]:function(){return this;},next:async function(v){var t=now();try{return await it.next(v);}finally{T.aDec+=now()-t;}},return:function(v){return it.return?it.return(v):Promise.resolve({done:true,value:v});},throw:function(e){return it.throw?it.throw(e):Promise.reject(e);}};};}}catch(e){}
  try{P=m.Output&&m.Output.prototype;['start','finalize','cancel'].forEach(function(nm){if(P&&P[nm]){var o=P[nm];P[nm]=async function(){var t=now();ev('info','Output.'+nm+' (inicio)');try{return await o.apply(this,arguments);}finally{ev('info','Output.'+nm+' terminou em '+Math.round(now()-t)+' ms');if(D.cur&&nm==='finalize')D.cur.finalizeMs=now()-t;}};}});}catch(e){}
}

function install(){
  try{if(!H.run&&typeof runExport==='function'){var _re=runExport;H.run=1;runExport=async function(options,set,ctl){var s=begin(options);var set2=function(p,m){try{onProg(s,p,m);}catch(e){}if(set)return set.apply(this,arguments);};try{var out=await _re.call(this,options,set2,ctl);finish(s,out,null);return out;}catch(e){finish(s,null,e);throw e;}};}}catch(e){ev('warn','hook runExport: '+e.message);}
  function att(name,f){return async function(){var s=D.cur||begin(arguments[0]);var a={name:name,t:Math.round(now()-s.t0)};s.attempts.push(a);ev('info','metodo: '+name+' iniciado');try{var r=await f.apply(this,arguments);a.ok=true;a.ms=Math.round(now()-s.t0-a.t);return r;}catch(e){a.ok=false;a.err=e&&e.message;a.ms=Math.round(now()-s.t0-a.t);ev(e&&e.message==='cancelado'?'info':'error','metodo '+name+' terminou com erro: '+(e&&e.message));throw e;}};}
  try{if(!H.mb&&typeof exportMB==='function'){H.mb=1;exportMB=att('rapido (exportMB)',exportMB);}}catch(e){}
  try{if(!H.wc&&typeof exportWebCodecs==='function'){H.wc=1;exportWebCodecs=att('alternativo (frame a frame)',exportWebCodecs);}}catch(e){}
  try{if(!H.rt&&typeof exportRealtime==='function'){H.rt=1;exportRealtime=att('compativel (tempo real)',exportRealtime);}}catch(e){}
  try{if(!H.rs&&typeof renderScene==='function'){var _rs=renderScene;H.rs=1;renderScene=function(){var s=D.cur;if(!s)return _rs.apply(this,arguments);var t=now();if(s.firstFrame===null){s.firstFrame=t-s.t0;ev('info','1a imagem desenhada aos '+Math.round(s.firstFrame)+' ms');}try{return _rs.apply(this,arguments);}finally{T.render+=now()-t;T.frames++;}};}}catch(e){}
  try{if(!H.lm&&typeof loadMB==='function'){var _lm=loadMB;H.lm=1;loadMB=async function(){var t=now(),had=g(function(){return !!_mb;},false);try{var m=await _lm.apply(this,arguments);patchMB(m);if(!had)ev('info','modulo de exportacao carregado em '+Math.round(now()-t)+' ms');return m;}catch(e){ev('error','modulo de exportacao falhou: '+e.message);throw e;}};}}catch(e){}
  try{if(!H.gs&&typeof getSink==='function'){var _gs=getSink;H.gs=1;getSink=async function(MB,id){var t=now();var r=await _gs.apply(this,arguments);var nm=g(function(){return SRC[id].name;},id);var msg='descodificador "'+clip(nm,50)+'": '+(r?'CanvasSink OK':'INDISPONIVEL (usa seek no <video>, muito mais lento)')+' ('+Math.round(now()-t)+' ms)';if(D.cur)D.cur.sinks.push(msg);ev(r?'info':'warn',msg);return r;};}}catch(e){}
  try{if(!H.le&&typeof logErr==='function'){var _le=logErr;H.le=1;logErr=function(m){ev('error','logErr: '+m);return _le.apply(this,arguments);};}}catch(e){}
  try{if(!H.cr&&typeof createRenderer==='function'){var _cr=createRenderer;H.cr=1;createRenderer=function(w,h){ev('info','createRenderer '+w+'x'+h);return _cr.apply(this,arguments);};}}catch(e){}
  try{if(!H.oa&&window.OfflineAudioContext){var P=OfflineAudioContext.prototype,o=P.startRendering;H.oa=1;P.startRendering=function(){var t=now(),len=this.length,sr=this.sampleRate;var r=o.apply(this,arguments);return Promise.resolve(r).then(function(b){T.aRender+=now()-t;return b;});};}}catch(e){}
}
install();window.addEventListener('load',function(){install();setTimeout(install,500);});

function runProbe(){
  var L=[],ps=[];
  function add(p){ps.push(p);}
  try{
    if(window.VideoEncoder){
      [[1280,720],[1920,1080],[2560,1440],[3840,2160]].forEach(function(d){['prefer-hardware','prefer-software'].forEach(function(hw){add(VideoEncoder.isConfigSupported({codec:'avc1.640033',width:d[0],height:d[1],bitrate:20e6,framerate:24,hardwareAcceleration:hw}).then(function(r){L.push('H.264 '+d[0]+'x'+d[1]+' '+hw+': '+(r.supported?'sim':'nao'));},function(e){L.push('H.264 '+d[0]+'x'+d[1]+' '+hw+': erro '+e.message);}));});});
      [['HEVC','hvc1.1.6.L120.B0'],['VP9','vp09.00.40.08'],['AV1','av01.0.08M.08']].forEach(function(c){add(VideoEncoder.isConfigSupported({codec:c[1],width:1280,height:720,bitrate:8e6,framerate:24}).then(function(r){L.push(c[0]+' 1280x720: '+(r.supported?'sim':'nao'));},function(){L.push(c[0]+': erro');}));});
    }else L.push('VideoEncoder: indisponivel');
    if(window.AudioEncoder)add(AudioEncoder.isConfigSupported({codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:160000}).then(function(r){L.push('AAC (AudioEncoder): '+(r.supported?'sim':'nao'));},function(){L.push('AAC: erro');}));else L.push('AudioEncoder: indisponivel');
    if(window.VideoDecoder)['avc1.640033','hvc1.1.6.L153.B0','vp09.00.40.08'].forEach(function(c){add(VideoDecoder.isConfigSupported({codec:c,codedWidth:2940,codedHeight:1912}).then(function(r){L.push('descodificar '+c+' 2940x1912: '+(r.supported?'sim':'nao'));},function(){L.push('descodificar '+c+': erro');}));});
    if(navigator.storage&&navigator.storage.estimate)add(navigator.storage.estimate().then(function(e){L.push('armazenamento: usado '+Math.round((e.usage||0)/1048576)+' MB de ~'+Math.round((e.quota||0)/1048576)+' MB');}).catch(function(){}));
  }catch(e){L.push('sondagem falhou: '+e.message);}
  return Promise.all(ps).then(function(){D.probe=L.sort();D.probeDone=true;});
}
D.runProbe=runProbe;
setTimeout(function(){runProbe().catch(function(){});},1500);

function flags(s){
  var F=[],T2=s.T||snapT(),f=Math.max(1,T2.frames);
  if(s.attempts.length>1||s.attempts.some(function(a){return a.ok===false&&a.err!=='cancelado';}))F.push('Houve mais do que um metodo/falha: '+s.attempts.map(function(a){return a.name+(a.ok===true?' ok':a.ok===false?' FALHOU('+a.err+')':' ...');}).join(' -> '));
  s.sinks.forEach(function(x){if(/INDISPONIVEL/.test(x))F.push('Sem descodificacao rapida: '+x);});
  if(s.hiddenMs>1000)F.push('Pagina oculta durante '+dur(s.hiddenMs)+' (o Safari abranda separadores em segundo plano)');
  if(s.maxLag>300)F.push('Thread principal bloqueada ate '+Math.round(s.maxLag)+' ms (maximo numa janela de 200 ms)');
  if(s.firstFrame!==null&&s.firstFrame>15000)F.push('Arranque lento: '+dur(s.firstFrame)+' ate a 1a imagem (modulos/audio/descodificador)');
  var info=s.res&&s.res.info;if(info&&/sem \u00e1udio|sem audio|parcial|MAS/.test(info.method||''))F.push('Audio: '+info.method);
  var ev2=D.events.filter(function(e){return e.lvl==='error'&&e.t>=s.t0&&(!s.end||e.t<=s.end);});if(ev2.length)F.push(ev2.length+' erro(s) registados durante a exportacao (ver EVENTOS)');
  return F;
}
function bottleneck(s){
  var t=s.T||snapT(),f=t.frames;if(!f||!(s.wall>0))return null;
  var wall=(s.end?s.wall:now()-s.t0);
  var parts=[['descodificar o video de origem',t.decode/f],['desenhar a cena (efeitos, texto, cortes)',t.render/f],['codificador de video (espera por cada imagem)',t.addAll/f],['audio (ler+misturar+codificar)',(t.aDec+t.aRender+t.aAdd)/f]];
  var tot=parts.reduce(function(a,b){return a+b[1];},0),perFrame=wall/f;
  parts.push(['resto (JS, GPU, pausas, arranque)',Math.max(0,perFrame-tot)]);
  parts.sort(function(a,b){return b[1]-a[1];});
  return{parts:parts,perFrame:perFrame};
}

function buildReport(){
  var L=[],now0=new Date();
  var s=D.cur||D.sessions[D.sessions.length-1];
  L.push('=== FENIXCUT DEBUG v1 \u00b7 gerado '+now0.toISOString()+' ===');
  L.push('');L.push('[1] RESUMO');
  if(!s)L.push('Ainda nao houve nenhuma exportacao nesta sessao. Exporta e volta a copiar.');
  else{
    var live=!!D.cur,st=live?'EM CURSO':(s.err?(s.cancelled?'CANCELADA':'FALHOU'):'CONCLUIDA');
    var wall=live?now()-s.t0:s.wall,t=live?snapT():s.T,fr=Math.max(0,t.frames);
    L.push('Exportacao #'+s.id+': '+st+' \u00b7 '+dur(wall)+' \u00b7 '+fr+' imagens'+(wall>0?' \u00b7 '+f1(fr/(wall/1000))+' fps medios':''));
    if(s.opts.fps)L.push('Pedido: '+s.opts.w+'x'+s.opts.h+' @'+s.opts.fps+' fps \u00b7 projeto '+f1(g(function(){return S.total;},0))+' s');
    var b=bottleneck({T:t,wall:wall,end:live?0:s.end,t0:s.t0});
    if(b){L.push('Tempo medio por imagem: '+f1(b.perFrame)+' ms. Onde se gasta:');b.parts.forEach(function(p){L.push('  - '+p[0]+': '+f1(p[1])+' ms ('+Math.round(p[1]/b.perFrame*100)+'%)');});L.push('Gargalo principal: '+b.parts[0][0]+'.');}
    var F=flags(s);if(F.length){L.push('Alertas:');F.forEach(function(x){L.push('  ! '+x);});}else L.push('Alertas: nenhum.');
    if(s.err)L.push('ERRO: '+s.err.msg+(s.err.stack?' | '+s.err.stack:''));
    if(s.res&&s.res.info)L.push('Resultado: '+sj({ext:s.res.ext,MB:s.res.size?f1(s.res.size/1048576):null,codec:s.res.info.codec,bitrate:s.res.info.bitrate,w:s.res.info.width,h:s.res.info.height,dur:s.res.info.duration&&f1(s.res.info.duration),mbps:s.res.info.averageMbps&&f1(s.res.info.averageMbps)},400)+' \u00b7 '+s.res.info.method);
  }
  L.push('');L.push('[2] AMBIENTE');
  var n=navigator;
  L.push('navegador: '+n.userAgent);
  L.push('plataforma: '+(n.platform||'?')+' \u00b7 idioma '+n.language+' \u00b7 CPUs '+n.hardwareConcurrency+' \u00b7 memoria '+(n.deviceMemory||'n/d')+' GB');
  L.push('ecra: '+screen.width+'x'+screen.height+' @'+window.devicePixelRatio+'x \u00b7 janela '+innerWidth+'x'+innerHeight+' \u00b7 '+(document.hidden?'OCULTA':'visivel'));
  L.push('APIs: '+['VideoEncoder','VideoDecoder','VideoFrame','AudioEncoder','AudioDecoder','OffscreenCanvas','MediaRecorder','OfflineAudioContext'].map(function(k){return k+'='+(k in window?'sim':'nao');}).join(' ')+' \u00b7 isolado='+(window.crossOriginIsolated?'sim':'nao'));
  L.push('rede: '+(n.onLine?'online':'OFFLINE')+(n.connection?' \u00b7 '+n.connection.effectiveType:'')+' \u00b7 modo poupanca/bateria: n/d no Safari');
  if(window.performance&&performance.memory)L.push('memoria JS: '+Math.round(performance.memory.usedJSHeapSize/1048576)+' MB');
  L.push(D.probeDone?'Suporte de codecs (sondagem):':'Suporte de codecs: a sondar\u2026 (abre o painel e copia de novo)');D.probe.forEach(function(x){L.push('  '+x);});
  L.push('');L.push('[3] SCRIPTS CARREGADOS');
  L.push(Array.prototype.map.call(document.scripts,function(x){var u=x.getAttribute('src');return u?u.replace(/^https:\/\/cdn\.jsdelivr\.net\/gh\/fenixin9\/fenixcut@/,'cdn@').replace(/^(cdn@[0-9a-f]{7})[0-9a-f]+/,'$1'):null;}).filter(Boolean).join(', '));
  L.push('');L.push('[4] PROJETO'+(s&&!D.cur?' (no inicio da ultima exportacao)':''));
  var p=(s&&s.project)||projectSnap();
  L.push('formato '+sj(p.ratio,30)+' \u00b7 ajuste '+p.fit+' \u00b7 duracao '+(p.total!=null?f1(p.total)+' s':'?'));
  L.push('estado: '+sj(p.scal,500));
  L.push('listas: '+sj(p.arr,300));
  p.src.forEach(function(x){L.push('origem '+x.id+': '+x.name+' \u00b7 '+(x.size?f1(x.size/1048576)+' MB':'?')+' \u00b7 '+x.type+' \u00b7 '+x.vw+'x'+x.vh+' \u00b7 '+(x.dur?f1(x.dur)+' s':'?'));});
  p.clips.forEach(function(c,i){L.push('clip '+(i+1)+': '+c);});
  if(s){
    L.push('');L.push('[5] EXPORTACAO #'+s.id+' EM DETALHE');
    L.push('definicoes: '+sj(s.opts,400));
    s.tracks.forEach(function(x){L.push('origem '+x);});
    s.sinks.forEach(function(x){L.push(x);});
    L.push('metodos tentados: '+(s.attempts.length?s.attempts.map(function(a){return a.name+' @'+ts(a.t)+(a.ok===true?' OK ('+dur(a.ms)+')':a.ok===false?' FALHOU ('+a.err+')':' (em curso)');}).join(' -> '):'nenhum'));
    L.push('1a imagem: '+(s.firstFrame!==null?Math.round(s.firstFrame)+' ms':'ainda nao')+' \u00b7 finalizar: '+(s.finalizeMs?Math.round(s.finalizeMs)+' ms':'n/d')+' \u00b7 pagina oculta: '+dur(s.hiddenMs)+' \u00b7 bloqueio max: '+Math.round(s.maxLag)+' ms (medio '+(s.lagN?f1(s.lagSum/s.lagN):0)+')');
    var t2=D.cur===s?snapT():s.T;
    L.push('totais: imagens='+t2.frames+' \u00b7 descodificar '+dur(t2.decode)+' \u00b7 desenhar '+dur(t2.render)+' \u00b7 codificador '+dur(t2.addAll)+' (parte sincrona '+dur(t2.addSync)+') \u00b7 audio ler '+dur(t2.aDec)+' / misturar '+dur(t2.aRender)+' / codificar '+dur(t2.aAdd)+' ('+f1(t2.aSec)+' s de audio)');
    L.push('fases:');s.phases.forEach(function(x){L.push('  '+ts(x.t)+'  '+x.msg);});
    L.push('amostras (a cada ~3 s; ms por imagem; "esp"=espera do codificador; "aud"=audio; "blq"=bloqueio da thread):');
    L.push('   t(s)   fps   imgs   desc  desenh   esp   aud   blq  heapMB');
    var sm=s.samples,step=Math.max(1,Math.ceil(sm.length/45));
    sm.forEach(function(r,i){if(i%step===0||i===sm.length-1)L.push(pads(r.t,7)+' '+pads(f1(r.fps),5)+' '+pads(r.frames,6)+' '+pads(f1(r.dec),6)+' '+pads(f1(r.ren),7)+' '+pads(f1(r.add),5)+' '+pads(f1(r.aud),5)+' '+pads(Math.round(r.lag),5)+' '+(r.heap===null?'  n/d':pads(r.heap,6)));});
    if(sm.length){var av=function(k){return sm.reduce(function(a,b){return a+b[k];},0)/sm.length;};L.push('media das amostras: fps '+f1(av('fps'))+' \u00b7 desc '+f1(av('dec'))+' \u00b7 desenh '+f1(av('ren'))+' \u00b7 esp '+f1(av('add'))+' \u00b7 aud '+f1(av('aud')));}
    L.push('progresso (a cada 10 s):');s.progress.slice(-30).forEach(function(x){L.push('  '+ts(x.t)+'  '+Math.round(x.p*100)+'%  '+x.m);});
  }
  if(D.sessions.length>1){L.push('');L.push('[6] EXPORTACOES ANTERIORES');D.sessions.slice(0,-1).forEach(function(q){if(q===s)return;var t3=q.T||{frames:0};L.push('#'+q.id+' '+q.start+' \u00b7 '+(q.err?(q.cancelled?'cancelada':'FALHOU: '+q.err.msg):'ok')+' \u00b7 '+dur(q.wall||0)+' \u00b7 '+t3.frames+' imagens \u00b7 '+(q.wall?f1(t3.frames/(q.wall/1000)):0)+' fps \u00b7 '+sj(q.opts,200));});}
  L.push('');L.push('[7] EVENTOS E ERROS (mais recentes por ultimo; tempo desde o carregamento da pagina)');
  var evs=D.events.slice(-260);
  evs.forEach(function(e){L.push('['+ts(e.t)+']'+(e.st!=null?'[+'+ts(e.st)+']':'')+' '+e.lvl.toUpperCase()+' '+e.msg);});
  L.push('');L.push('=== FIM ===');
  return L.join('\n');
}
D.report=buildReport;

/* ---------- interface ---------- */
function buildUI(){
  if(D.ui||!document.body)return;
  var st=document.createElement('style');
  st.textContent='#fcdBtn{position:fixed;right:6px;top:42%;z-index:99998;font:600 11px/1 system-ui,sans-serif;color:#fff;background:#6b2d8a;border:0;border-radius:14px;padding:7px 9px;opacity:.6;cursor:pointer}#fcdBtn:hover,#fcdBtn.live{opacity:1}#fcdBtn.live{background:#c0392b}#fcdPan{position:fixed;left:0;right:0;bottom:0;margin:0 auto;max-width:980px;height:74vh;z-index:99999;background:#12101a;color:#e8e6f0;border:1px solid #3a3150;border-radius:14px 14px 0 0;display:none;flex-direction:column;box-shadow:0 -8px 30px #000a;font:12px system-ui,sans-serif}#fcdPan.on{display:flex}#fcdHead{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 10px;border-bottom:1px solid #2c2540}#fcdHead b{margin-right:auto;font-size:13px}#fcdHead button{font:600 12px system-ui;color:#fff;background:#3a3150;border:0;border-radius:8px;padding:7px 11px;cursor:pointer}#fcdHead button.pri{background:#1f9d7a}#fcdLive{padding:6px 10px;color:#ffd479;border-bottom:1px solid #2c2540;min-height:16px}#fcdTxt{flex:1;width:100%;box-sizing:border-box;background:#0b0a11;color:#cfe8d8;border:0;padding:10px;font:11px/1.45 ui-monospace,Menlo,monospace;white-space:pre;overflow:auto;resize:none}';
  document.head.appendChild(st);
  var b=document.createElement('button');b.id='fcdBtn';b.textContent='Debug';b.setAttribute('aria-label','Abrir ferramenta de debug');document.body.appendChild(b);
  var p=document.createElement('div');p.id='fcdPan';p.innerHTML='<div id="fcdHead"><b>FenixCut Debug</b><button class="pri" id="fcdCopy">Copiar tudo</button><button id="fcdDl">Baixar .txt</button><button id="fcdLast">Ultimo guardado</button><button id="fcdClr">Limpar</button><button id="fcdX">Fechar</button></div><div id="fcdLive"></div><textarea id="fcdTxt" readonly spellcheck="false"></textarea>';
  document.body.appendChild(p);
  var tx=p.querySelector('#fcdTxt'),lv=p.querySelector('#fcdLive'),open=false;
  function refresh(force){
    var s=D.cur,r=D.live;
    if(s){b.className='live';b.textContent='\u25cf '+(r?f1(r.fps)+' fps':'a gravar');lv.textContent='Exportacao em curso \u00b7 '+dur(now()-s.t0)+' \u00b7 '+T.frames+' imagens'+(r?' \u00b7 '+f1(r.fps)+' fps \u00b7 desc '+f1(r.dec)+' / desenh '+f1(r.ren)+' / esp '+f1(r.add)+' ms por imagem':'');}
    else{b.className='';b.textContent='Debug';lv.textContent=D.sessions.length?'Sem exportacao em curso. Ultima: #'+D.sessions[D.sessions.length-1].id:'Sem exportacoes ainda: exporta e volta aqui.';}
    if(open&&(force||(tx.selectionStart===tx.selectionEnd))){var y=tx.scrollTop;tx.value=buildReport();tx.scrollTop=y;}
  }
  function flash(el,t){var o=el.textContent;el.textContent=t;setTimeout(function(){el.textContent=o;},1800);}
  function show(){open=true;p.classList.add('on');D.runProbe().then(function(){refresh(true);},function(){});refresh(true);}
  b.onclick=function(){open?(open=false,p.classList.remove('on')):show();};
  p.querySelector('#fcdX').onclick=function(){open=false;p.classList.remove('on');};
  p.querySelector('#fcdCopy').onclick=function(e){var txt=buildReport(),btn=e.currentTarget;
    var fb=function(){tx.value=txt;tx.removeAttribute('readonly');tx.select();var ok=false;try{ok=document.execCommand('copy');}catch(x){}tx.setAttribute('readonly','');tx.setSelectionRange(0,0);flash(btn,ok?'Copiado \u2713':'Seleciona e copia (Cmd+C)');};
    try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(function(){flash(btn,'Copiado \u2713 ('+txt.split('\n').length+' linhas)');},fb);}else fb();}catch(x){fb();}};
  p.querySelector('#fcdDl').onclick=function(){var bl=new Blob([buildReport()],{type:'text/plain'}),a=document.createElement('a');a.href=URL.createObjectURL(bl);a.download='fenixcut-debug-'+new Date().toISOString().replace(/[:.]/g,'-')+'.txt';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},500);};
  p.querySelector('#fcdLast').onclick=function(){var v=null;try{v=localStorage.getItem('fc_debug_last');}catch(x){}tx.value=v||'Nada guardado ainda (so se guarda no fim de uma exportacao).';};
  p.querySelector('#fcdClr').onclick=function(){D.events.length=0;D.sessions.length=0;refresh(true);};
  D.ui={refresh:refresh};
  setInterval(function(){refresh(false);},1000);
  if(/debug/.test(location.hash))show();
}
if(document.body)buildUI();else document.addEventListener('DOMContentLoaded',buildUI);
ev('info','debug v1 ativo');
})();
