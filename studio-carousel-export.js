/* FenixCut V30: exportacao do Carrossel (ZIP e PDF). Carregado quando e preciso. */
(function(){
'use strict';
if(window.FCExport)return;
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=t[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0;};})();
function makeZip(files){
 const enc=new TextEncoder(),parts=[],central=[];let off=0;
 for(const f of files){const nm=enc.encode(f.name),crc=CRC(f.data),sz=f.data.length;
  const lh=new DataView(new ArrayBuffer(30));lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(12,0x21,true);lh.setUint32(14,crc,true);lh.setUint32(18,sz,true);lh.setUint32(22,sz,true);lh.setUint16(26,nm.length,true);
  parts.push(new Uint8Array(lh.buffer),nm,f.data);
  const ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(14,0x21,true);ch.setUint32(16,crc,true);ch.setUint32(20,sz,true);ch.setUint32(24,sz,true);ch.setUint16(28,nm.length,true);ch.setUint32(42,off,true);
  central.push(new Uint8Array(ch.buffer),nm);off+=30+nm.length+sz;}
 let cl=0;central.forEach(p=>{cl+=p.length;});
 const end=new DataView(new ArrayBuffer(22));end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,cl,true);end.setUint32(16,off,true);
 return new Blob(parts.concat(central,[new Uint8Array(end.buffer)]),{type:'application/zip'});}
async function makePdf(jpgs,W,H){
 const enc=new TextEncoder(),chunks=[],offs=[];let pos=0;
 const push=u=>{chunks.push(u);pos+=u.length;},str=s=>push(enc.encode(s));
 const obj=(id,fn)=>{offs[id]=pos;str(id+' 0 obj\n');fn();str('\nendobj\n');};
 const n=jpgs.length,pw=(W*.75).toFixed(2),ph=(H*.75).toFixed(2);
 str('%PDF-1.4\n');push(new Uint8Array([37,226,227,207,211,10]));
 obj(1,()=>str('<< /Type /Catalog /Pages 2 0 R >>'));
 const kids=[];for(let i=0;i<n;i++)kids.push((3+3*i)+' 0 R');
 obj(2,()=>str('<< /Type /Pages /Count '+n+' /Kids ['+kids.join(' ')+'] >>'));
 for(let i=0;i<n;i++){const data=new Uint8Array(await jpgs[i].arrayBuffer()),pg=3+3*i,ct=4+3*i,im=5+3*i,cs='q '+pw+' 0 0 '+ph+' 0 0 cm /Im0 Do Q';
  obj(pg,()=>str('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pw+' '+ph+'] /Resources << /XObject << /Im0 '+im+' 0 R >> >> /Contents '+ct+' 0 R >>'));
  obj(ct,()=>str('<< /Length '+cs.length+' >>\nstream\n'+cs+'\nendstream'));
  obj(im,()=>{str('<< /Type /XObject /Subtype /Image /Width '+W+' /Height '+H+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+data.length+' >>\nstream\n');push(data);str('\nendstream');});}
 const total=3+3*n,xr=pos;str('xref\n0 '+total+'\n0000000000 65535 f \n');
 for(let id=1;id<total;id++)str(String(offs[id]).padStart(10,'0')+' 00000 n \n');
 str('trailer\n<< /Size '+total+' /Root 1 0 R >>\nstartxref\n'+xr+'\n%%EOF');
 return new Blob(chunks,{type:'application/pdf'});}
window.FCExport={makeZip,makePdf};
})();
