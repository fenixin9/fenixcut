'use strict';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const _yc=new MessageChannel();let _yr=null;_yc.port1.onmessage=()=>{const r=_yr;_yr=null;if(r)r();};
const yieldUI=()=>new Promise(r=>{_yr=r;_yc.port2.postMessage(0);});
const fmtEta=s=>{s=Math.max(0,Math.round(s));return s>=60?Math.floor(s/60)+' min '+String(s%60).padStart(2,'0')+' s':s+' s';};
const even=n=>Math.max(2,Math.round(n/2)*2);
const RES_LIST=[['720p',720],['1080p (Full HD)',1080],['2K (1440p)',1440],['4K (2160p)',2160]];
function dimsFor(short){
  const [rw,rh]=S.ratio;let w,h;
  if(rw===rh){w=h=short;}else if(rw>rh){h=short;w=short*rw/rh;}else{w=short;h=short*rh/rw;}
  return[even(w),even(h)];
}
const hasWC=()=>('VideoEncoder' in window)&&('VideoFrame' in window);
async function pickCodec(w,h,fps,bitrate){
  if(!hasWC())return null;
  const big=w*h>2073600*1.05;
  const list=big?(fps>30?['avc1.640034','avc1.640033']:['avc1.640033','avc1.640034','avc1.4d0033']):(fps>30?['avc1.64002A','avc1.640032']:['avc1.64002A','avc1.640028','avc1.4d002A','avc1.42002A']);
  for(const codec of list)for(const hw of['prefer-hardware','no-preference']){
    const cfg={codec,width:w,height:h,bitrate,framerate:fps,hardwareAcceleration:hw};
    try{const s=await VideoEncoder.isConfigSupported(cfg);if(s&&s.supported)return cfg;}catch(e){}
  }
  return null;
}
function makeSharpener(w,h,amount){
  try{
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const gl=c.getContext('webgl',{alpha:false,preserveDrawingBuffer:true,antialias:false});
    if(!gl)return null;
    const vs='attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,1.-(p.y*.5+.5));gl_Position=vec4(p,0.,1.);}';
    const fs='precision highp float;varying vec2 uv;uniform sampler2D tex;uniform vec2 px;uniform float a;void main(){vec3 c=texture2D(tex,uv).rgb;vec3 s=texture2D(tex,uv+vec2(px.x,0.)).rgb+texture2D(tex,uv-vec2(px.x,0.)).rgb+texture2D(tex,uv+vec2(0.,px.y)).rgb+texture2D(tex,uv-vec2(0.,px.y)).rgb;gl_FragColor=vec4(clamp(c*(1.+4.*a)-a*s,0.,1.),1.);}';
    const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;};
    const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error('link');
    gl.useProgram(pr);
    const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const l=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST]].forEach(x=>gl.texParameteri(gl.TEXTURE_2D,x[0],x[1]));
    gl.uniform2f(gl.getUniformLocation(pr,'px'),1/w,1/h);gl.uniform1f(gl.getUniformLocation(pr,'a'),amount);
    gl.viewport(0,0,w,h);
    return{out:c,run(src){gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);},
      dispose(){const x=gl.getExtension('WEBGL_lose_context');if(x)x.loseContext();}};
  }catch(err){console.warn('sharpener',err);return null;}
}
function sharpAmount(w,h){
  let src=0;for(const id in SRC)src=Math.max(src,Math.min(SRC[id].vw,SRC[id].vh));
  if(!src)return 0.25;
  const ratio=Math.min(w,h)/src;
  return ratio>1.1?0.45:(ratio<0.8?0.3:0.22);
}
async function importAny(urls,test){
  for(const u of urls){try{const m=await import(u);if(test(m))return m;}catch(e){console.warn('import falhou',u,e);}}
  return null;
}
let _mux=null,_mb=null;
async function loadMuxer(){
  if(_mux)return _mux;
  _mux=await importAny(['https://esm.sh/mp4-muxer@5.2.1','https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.1/+esm'],m=>m.Muxer);
  if(!_mux)throw new Error('Módulo MP4 indisponível (verifica a internet).');return _mux;
}
async function loadMB(){
  if(_mb)return _mb;
  _mb=await importAny(['https://esm.sh/mediabunny@1.59.1','https://cdn.jsdelivr.net/npm/mediabunny@1.59.1/+esm'],m=>m.Output&&m.CanvasSource);
  if(!_mb)throw new Error('Módulo de exportação indisponível (verifica a internet).');return _mb;
}
let _dctx=null;const _abCache={};
async function getAB(srcId){
  if(srcId in _abCache)return _abCache[srcId];
  let buf=null;
  try{
    _dctx=_dctx||new(window.AudioContext||window.webkitAudioContext)();
    const ab=await SRC[srcId].file.arrayBuffer();
    buf=await _dctx.decodeAudioData(ab);
  }catch(e){console.warn('Áudio não descodificado',SRC[srcId].name,e);logErr('áudio: '+SRC[srcId].name+' '+e.message);}
  _abCache[srcId]=buf;return buf;
}
async function mixAudio(sr,ch){
  if(!S.clips.length)return null;
  const off=new OfflineAudioContext(ch,Math.max(1,Math.ceil(S.total*sr)),sr);let any=false;
  for(const c of S.clips){
    if(c.vol<=0)continue;const buf=await getAB(c.src);if(!buf)continue;
    const s=off.createBufferSource();s.buffer=buf;s.playbackRate.value=c.speed;
    const g=off.createGain();g.gain.value=c.vol;s.connect(g);g.connect(off.destination);
    s.start(c.tStart,c.in,c.out-c.in);any=true;
  }
  return any?await off.startRendering():null;
}
/* ---------- áudio em sequência (não carrega o ficheiro todo em memória) ---------- */
const ASR=48000;
const _asinks={};
async function getASink(MB,id){
  if(id in _asinks)return _asinks[id];
  let r=null;
  try{
    const inp=new MB.Input({formats:MB.ALL_FORMATS,source:new MB.BlobSource(SRC[id].file)});
    const tr=await inp.getPrimaryAudioTrack();
    if(tr&&await tr.canDecode())r=new MB.AudioBufferSink(tr);
  }catch(e){console.warn('asink',e);logErr('áudio (leitura): '+e.message);}
  _asinks[id]=r;return r;
}
async function* audioChunks(sinks){
  let pos=0;
  async function* silence(sec){
    while(sec>0.0005){const d=Math.min(sec,10);yield new AudioBuffer({length:Math.max(1,Math.round(d*ASR)),numberOfChannels:2,sampleRate:ASR});pos+=d;sec-=d;}
  }
  const renderWin=async(items,a,b,c)=>{
    const len=Math.max(1,Math.round(b*ASR)-Math.round(a*ASR)),off=new OfflineAudioContext(2,len,ASR);
    for(const it of items){const s=off.createBufferSource();s.buffer=it.buffer;s.playbackRate.value=c.speed;const g=off.createGain();g.gain.value=c.vol;s.connect(g);g.connect(off.destination);s.start(Math.max(0,it.when-a),it.off,it.dur);}
    return await off.startRendering();
  };
  for(const c of S.clips){
    if(c.tStart>pos+0.0005)yield*silence(c.tStart-pos);
    const cEnd=c.tStart+c.dur,sink=c.vol>0?sinks[c.src]:null;
    if(!sink){yield*silence(cEnd-pos);continue;}
    let items=[],ws=Math.max(pos,c.tStart);
    for await(const w of sink.buffers(c.in,c.out)){
      const buffer=w.buffer,bs=w.timestamp,be=bs+buffer.duration,a=Math.max(bs,c.in),b=Math.min(be,c.out);
      if(b<=a)continue;
      const when=c.tStart+(a-c.in)/c.speed,endTl=when+(b-a)/c.speed;
      items.push({buffer,when,off:a-bs,dur:b-a});
      if(endTl-ws>=5){const r=await renderWin(items,ws,endTl,c);items=[];ws=endTl;pos=endTl;yield r;}
    }
    if(items.length){const e2=Math.min(cEnd,ws+10);const r=await renderWin(items,ws,e2,c);items=[];ws=e2;pos=e2;yield r;}
    if(cEnd>pos+0.0005)yield*silence(cEnd-pos);
  }
}
function seekTo(v,t){
 return new Promise((res,rej)=>{
 if(Math.abs(v.currentTime-t)<.002&&v.readyState>=2){res();return;}
 let timer;const clean=()=>{clearTimeout(timer);v.removeEventListener('seeked',ok);v.removeEventListener('error',bad);};
 const ok=()=>{clean();v.readyState>=2?res():rej(new Error('Frame não disponível'));};const bad=()=>{clean();rej(new Error('Erro ao descodificar frame'));};
 v.addEventListener('seeked',ok);v.addEventListener('error',bad);timer=setTimeout(()=>{clean();rej(new Error('Tempo excedido ao procurar frame'));},10000);
 try{v.currentTime=t;}catch(err){clean();rej(err);}
 });
}
const _sinks={};
async function getSink(MB,id){
  if(id in _sinks)return _sinks[id];
  let r=null;
  try{
    const inp=new MB.Input({formats:MB.ALL_FORMATS,source:new MB.BlobSource(SRC[id].file)});
    const tr=await inp.getPrimaryVideoTrack();
    if(tr&&await tr.canDecode())r=new MB.CanvasSink(tr);
  }catch(e){console.warn('sink',e);}
  _sinks[id]=r;return r;
}
async function exportMB(o,onProg,ctl){
  if(!hasWC())throw new Error('WebCodecs indisponível');
  const{w,h,fps}=o;const MB=await loadMB();
  onProg(0,'A preparar…');
  const format=new MB.Mp4OutputFormat();
  let order=format.getSupportedVideoCodecs();
  if(o.codec&&o.codec!=='auto'){if(!order.includes(o.codec))throw new Error('Codec indisponível neste contentor: '+o.codec);order=[o.codec];}
  const vcodec=await MB.getFirstEncodableVideoCodec(order,{width:w,height:h});
  if(!vcodec)throw new Error(`Este aparelho não codifica ${w}×${h}`);
  const R=createRenderer(w,h);
  const SH=null,srcCv=SH?SH.out:R.out;
  const output=new MB.Output({format,target:new MB.BufferTarget()});
  let vs;
  const cfgs=[{codec:vcodec,bitrate:o.bitrate,latencyMode:'realtime',bitrateMode:o.bm||'constant',keyFrameInterval:2},{codec:vcodec,bitrate:o.bitrate}];
  for(const cf of cfgs){try{vs=new MB.CanvasSource(srcCv,cf);break;}catch(err){console.warn('CanvasSource',err);}}
  if(!vs)throw new Error('O codificador recusou a configuração solicitada.');
  output.addVideoTrack(vs,{frameRate:fps});
  let abuf=null,as=null,agen=null,aAdded=0,aFail=null,aDone=false,amode='sem áudio';
  if(o.audio){
    try{
      const ac=await MB.getFirstEncodableAudioCodec(format.getSupportedAudioCodecs());
      const ids=[...new Set(S.clips.filter(c=>c.vol>0).map(c=>c.src))];
      if(!ids.length){amode='sem áudio (volume 0)';}
      else if(!ac){amode='sem áudio (o aparelho não codifica áudio)';toast('Este aparelho não consegue codificar áudio: o vídeo sai sem som.',8000);}
      else{
        onProg(0,'A preparar áudio…');
        const sinks={};let any=false;
        for(const id of ids){sinks[id]=await getASink(MB,id);if(sinks[id])any=true;}
        if(any){as=new MB.AudioBufferSource({codec:ac,bitrate:160000});output.addAudioTrack(as);agen=audioChunks(sinks);amode='áudio '+ac+' em sequência';}
        else{
          abuf=await mixAudio(48000,2);
          if(abuf){as=new MB.AudioBufferSource({codec:ac,bitrate:160000});output.addAudioTrack(as);amode='áudio '+ac+' (modo completo)';}
          else{amode='sem áudio (não foi possível ler a faixa de áudio)';toast('Não consegui ler o áudio deste vídeo: o ficheiro sai sem som. Usa Copiar diagnóstico para me enviares.',9000);}
        }
      }
    }catch(e){console.warn('áudio',e);logErr('áudio: '+e.message);amode='sem áudio ('+e.message+')';toast('Áudio indisponível: '+e.message,8000);}
  }
  const pumpAudio=async upto=>{
    if(!agen||aFail||aDone)return;
    try{while(aAdded<upto){const r=await agen.next();if(r.done){aDone=true;break;}await as.add(r.value);aAdded+=r.value.duration;}}
    catch(e){aFail=e;logErr('áudio: '+e.message);amode='áudio parcial (falhou aos '+Math.round(aAdded)+' s)';toast('O áudio falhou aos '+Math.round(aAdded)+' s ('+e.message+'). O vídeo continua a ser exportado.',9000);}
  };
  try{
    await output.start();
    const N=Math.max(1,Math.ceil(S.total*fps-1e-6));let done=0;const T0=performance.now();
    for(const c of S.clips){
      const i0=Math.max(0,Math.ceil(c.tStart*fps-1e-6)),i1=Math.min(N,Math.ceil((c.tStart+c.dur)*fps-1e-6));
      if(i1<=i0)continue;
      const idx=[],times=[];for(let i=i0;i<i1;i++){idx.push(i);times.push(srcTimeAt(c,i/fps));}
      const sk=await getSink(MB,c.src);
      const emit=async(i,img)=>{
        if(ctl.cancel)throw new Error('cancelado');
        renderScene(R,i/fps,{clip:c,img});
        if(SH)SH.run(R.out);
        await vs.add(i/fps,1/fps);
        done++;
        if(done%15===0)await pumpAudio(i/fps+4);
        if(done%8===0){const el=(performance.now()-T0)/1000,rate=done/Math.max(.001,el);onProg(done/N*(as?0.95:0.98),`A processar ${Math.round(done/N*100)}% · ${rate.toFixed(0)} fps · faltam ~${fmtEta((N-done)/rate)}`);await yieldUI();}
      };
      if(sk){
        let k=0;
        for await(const r of sk.canvasesAtTimestamps(times)){
          if(!r||!r.canvas)throw new Error('Frame de origem ausente');const img=r.canvas;
          await emit(idx[k++],img||SRC[c.src].video);
        }
        if(k!==idx.length)throw new Error('Faltam frames na descodificação.');
      }else{
        const v=SRC[c.src].video;v.pause();v.muted=true;
        for(let k=0;k<idx.length;k++){await seekTo(v,times[k]);await emit(idx[k],v);}
      }
    }
    if(as){onProg(0.96,'A juntar áudio…');if(abuf){await as.add(abuf);}else{await pumpAudio(Infinity);}}
    onProg(0.98,'A finalizar ficheiro…');
    await output.finalize();
    const blob=new Blob([output.target.buffer],{type:'video/mp4'});
    try{
      const inp=new MB.Input({formats:MB.ALL_FORMATS,source:new MB.BlobSource(blob)});
      const at=await inp.getPrimaryAudioTrack();
      if(as&&!at){amode+=' — MAS o ficheiro final ficou sem faixa de áudio';toast('Atenção: o ficheiro final ficou sem faixa de áudio.',9000);}
      else if(at){const d=await at.computeDuration();amode+=' ('+Math.round(d)+' s)';}
    }catch(e){console.warn('verificação áudio',e);}
    onProg(1,'Concluído');
    return{blob,ext:'mp4',info:{method:'rápido (descodificação em sequência) · '+amode,codec:vcodec,bitrate:o.bitrate,sharp:SH?sharpAmount(w,h):0}};
  }catch(e){try{await output.cancel();}catch(_){}throw e;}
  finally{R.dispose();if(SH)SH.dispose();}
}
async function exportWebCodecs(o,onProg,ctl){
  const{w,h,fps,cfg}=o;const total=S.total,N=Math.max(1,Math.ceil(total*fps-1e-6));
  onProg(0,'A preparar (modo alternativo)…');
  const{Muxer,ArrayBufferTarget}=await loadMuxer();
  let abuf=null;const ac={codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:160000};
  if(o.audio&&('AudioEncoder' in window)){
    try{const s=await AudioEncoder.isConfigSupported(ac);if(s.supported){onProg(0,'A processar áudio…');abuf=await mixAudio(48000,2);}}catch(e){console.warn(e);}
  }
  const target=new ArrayBufferTarget();
  const muxer=new Muxer({target,video:{codec:'avc',width:w,height:h},...(abuf?{audio:{codec:'aac',numberOfChannels:2,sampleRate:48000}}:{}),fastStart:'in-memory'});
  let fail=null;
  const venc=new VideoEncoder({output:(c,m)=>muxer.addVideoChunk(c,m),error:e=>{fail=e;}});
  venc.configure(Object.assign({},cfg,{latencyMode:'quality',bitrateMode:o.bm||'constant'}));
  const R=createRenderer(w,h);
  const SH=null;
  try{
    for(let n=0;n<N;n++){
      if(ctl.cancel)throw new Error('cancelado');
      if(fail)throw fail;
      const t=n/fps,c=clipAt(t);
      if(c){const v=SRC[c.src].video;v.pause();v.muted=true;await seekTo(v,srcTimeAt(c,t));}
      renderScene(R,t);
      if(SH)SH.run(R.out);
      const vf=new VideoFrame(SH?SH.out:R.out,{timestamp:Math.round(n*1e6/fps),duration:Math.round(1e6/fps)});
      venc.encode(vf,{keyFrame:n%(fps*2)===0});vf.close();
      while(venc.encodeQueueSize>8){await sleep(4);if(fail)throw fail;}
      if(n%4===0){onProg(n/N*(abuf?0.92:0.97),`A codificar frame ${n+1}/${N}`);await sleep(0);}
    }
    await venc.flush();
    if(abuf){
      onProg(0.93,'A codificar áudio…');
      const aenc=new AudioEncoder({output:(c,m)=>muxer.addAudioChunk(c,m),error:e=>{fail=e;}});
      aenc.configure(ac);
      const L=abuf.getChannelData(0),Rr=abuf.numberOfChannels>1?abuf.getChannelData(1):L,fr=abuf.length,ch=48000;
      for(let i=0;i<fr;i+=ch){
        const n=Math.min(ch,fr-i),data=new Float32Array(n*2);data.set(L.subarray(i,i+n),0);data.set(Rr.subarray(i,i+n),n);
        const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(i/48000*1e6),data});
        aenc.encode(ad);ad.close();
      }
      await aenc.flush();aenc.close();
    }
    if(fail)throw fail;
    muxer.finalize();venc.close();
    onProg(1,'Concluído');
    return{blob:new Blob([target.buffer],{type:'video/mp4'}),ext:'mp4',info:{method:'alternativo (frame a frame) · '+(abuf?'com áudio':'sem áudio'),codec:cfg.codec,bitrate:o.bitrate,sharp:SH?sharpAmount(w,h):0}};
  }finally{R.dispose();if(SH)SH.dispose();try{venc.state!=='closed'&&venc.close();}catch(e){}}
}
const _nodes={};
async function exportRealtime(o,onProg,ctl){
 const {w,h,fps,bitrate}=o,total=S.total;
 if(!window.MediaRecorder)throw new Error('MediaRecorder indisponível');
 const choices={avc:['video/mp4;codecs=avc1.42002A,mp4a.40.2','video/mp4;codecs=avc1'],vp9:['video/webm;codecs=vp9,opus'],av1:['video/webm;codecs=av01,opus'],auto:['video/mp4;codecs=avc1.42002A,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus']};
 const mime=(choices[o.codec||'auto']||[]).find(m=>MediaRecorder.isTypeSupported(m));
 if(!mime)throw new Error('Codec solicitado não suportado no modo Compatível.');
 let R,stream,AC,dest,rec,stopped,raf=0,active=null,fail=null;const videos={},gains={},chunks=[];
 try{
 R=createRenderer(w,h);stream=R.out.captureStream(fps);
 if(o.audio){AC=new(window.AudioContext||window.webkitAudioContext)();dest=AC.createMediaStreamDestination();await AC.resume();}
 for(const id of new Set(S.clips.map(c=>c.src))){
  const v=document.createElement('video');v.preload='auto';v.playsInline=true;v.src=SRC[id].url;v.muted=!o.audio;videos[id]=v;$('hiddenVideos').appendChild(v);
  await new Promise((res,rej)=>{const tm=setTimeout(()=>rej(new Error('Vídeo não carregou')),15000);v.onloadeddata=()=>{clearTimeout(tm);res();};v.onerror=()=>{clearTimeout(tm);rej(new Error('Formato de vídeo não suportado'));};v.load();});
  if(AC){const node=AC.createMediaElementSource(v),g=AC.createGain();g.gain.value=0;node.connect(g);g.connect(dest);gains[id]=g;}
 }
 const tracks=[...stream.getVideoTracks(),...(dest?dest.stream.getAudioTracks():[])];
 rec=new MediaRecorder(new MediaStream(tracks),{mimeType:mime,videoBitsPerSecond:bitrate,audioBitsPerSecond:192000});
 if(o.codec==='avc'&&!/avc|h264/i.test(rec.mimeType))throw new Error('O navegador não respeitou H.264.');
 rec.ondataavailable=ev=>{if(ev.data.size)chunks.push(ev.data);};stopped=new Promise(res=>{rec.onstop=res;});rec.onerror=ev=>{fail=ev.error||new Error('Erro ao gravar');};
 async function activate(c,t){
  for(const [id,v]of Object.entries(videos)){v.pause();if(gains[id])gains[id].gain.value=0;}
  if(!c){active=null;return;}
  const v=videos[c.src];await seekTo(v,srcTimeAt(c,t));v.playbackRate=c.speed;if(gains[c.src])gains[c.src].gain.value=c.vol;await v.play();active=c.id;
 }
 await activate(clipAt(0),0);const c0=clipAt(0);c0?renderScene(R,0,{clip:c0,img:videos[c0.src]}):R.black();
 rec.start(250);const t0=performance.now();
 await new Promise((resolve,reject)=>{const loop=async()=>{try{
  if(ctl.cancel)throw new Error('cancelado');if(fail)throw fail;if(document.hidden)throw new Error('Página ocultada durante gravação; exportação interrompida.');
  const t=(performance.now()-t0)/1000;if(t>=total){resolve();return;}
  const c=clipAt(t);if((c?c.id:null)!==active)await activate(c,t);
  c?renderScene(R,t,{clip:c,img:videos[c.src]}):R.black();onProg(t/total,'A exportar em tempo real — mantém a página visível');raf=requestAnimationFrame(loop);
 }catch(err){reject(err);}};loop();});
 rec.stop();await stopped;if(fail)throw fail;
 const blob=new Blob(chunks,{type:mime.split(';')[0]});if(!blob.size)throw new Error('Ficheiro vazio');
 return{blob,ext:mime.includes('mp4')?'mp4':'webm',info:{method:'Compatível (tempo real)',codec:rec.mimeType||mime,bitrate,sharp:0}};
 }finally{
 cancelAnimationFrame(raf);if(rec&&rec.state!=='inactive'){rec.stop();if(stopped)await stopped;}
 for(const v of Object.values(videos)){v.pause();v.removeAttribute('src');v.load();v.remove();}
 if(stream)stream.getTracks().forEach(t=>t.stop());if(dest)dest.stream.getTracks().forEach(t=>t.stop());if(AC&&AC.state!=='closed')await AC.close();if(R)R.dispose();
 }
}
async function runExportInternal(o,set,ctl){
  const mp=o.w*o.h/1e6;
  o.bitrate=o.mbps>0?Math.round(o.mbps*1e6):Math.round(Math.min(Math.max(o.bitrate*2,mp*6e6),mp*22e6,90e6));
  let srcShort=0;for(const id in SRC)srcShort=Math.max(srcShort,Math.min(SRC[id].vw,SRC[id].vh));
  if(srcShort&&Math.min(o.w,o.h)>srcShort*1.15)toast(`O vídeo original tem ${srcShort}p. Em ${Math.min(o.w,o.h)}p a imagem será ampliada por interpolação, sem super-resolução por IA. Não cria detalhe novo.`,8000);
  if(o.method!=='rt'){
    try{return await exportMB(o,set,ctl);}catch(e){if(e.message==='cancelado')throw e;console.warn('MB',e);logErr('export rápido: '+e.message);}
    const cfg=(!o.codec||['auto','avc'].includes(o.codec))?await pickCodec(o.w,o.h,o.fps,o.bitrate):null;
    if(cfg){try{o.cfg=cfg;set(0,'A tentar modo alternativo…');return await exportWebCodecs(o,set,ctl);}catch(e){if(e.message==='cancelado')throw e;console.warn('WC',e);logErr('export alternativo: '+e.message);}}
    throw new Error('Exportação frame a frame falhou. O codec e o método não foram trocados. Consulta o diagnóstico ou escolhe Compatível.');
  }
  return await exportRealtime(o,set,ctl);
}

async function runExport(options,set,ctl){
 const o={...options},saved=Object.values(SRC).map(s=>({v:s.video,m:s.video.muted,vol:s.video.volume,rate:s.video.playbackRate}));
 try{
 if(document.fonts)await document.fonts.ready;
 const out=await runExportInternal(o,set,ctl);if(!out.blob||!out.blob.size)throw new Error('Exportação vazia');
 const v=document.createElement('video'),url=URL.createObjectURL(out.blob);
 try{
  await new Promise((res,rej)=>{const tm=setTimeout(()=>rej(new Error('Não foi possível validar o ficheiro final')),10000);v.onloadedmetadata=()=>{clearTimeout(tm);res();};v.onerror=()=>{clearTimeout(tm);rej(new Error('Vídeo final ilegível'));};v.src=url;v.preload='metadata';});
  out.info={...out.info,width:v.videoWidth,height:v.videoHeight,duration:v.duration,averageMbps:Number.isFinite(v.duration)&&v.duration>0?out.blob.size*8/v.duration/1e6:null};
  if(v.videoWidth!==o.w||v.videoHeight!==o.h)throw new Error('A resolução gerada não corresponde à solicitada.');
  if(Number.isFinite(v.duration)&&Math.abs(v.duration-S.total)>Math.max(.3,S.total*.03))throw new Error('Duração exportada incorreta');
  out.info.method=(out.info.method||'')+' · '+v.videoWidth+'×'+v.videoHeight+(out.info.averageMbps?' · '+out.info.averageMbps.toFixed(1)+' Mbps reais':'');
 }finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url);}
 return out;
 }finally{for(const x of saved){x.v.pause();x.v.muted=x.m;x.v.volume=x.vol;x.v.playbackRate=x.rate;}}
}
