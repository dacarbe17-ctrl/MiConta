// @ts-nocheck
export function reportXlsx(year, rows) {
 const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main', rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships', pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const col=n=>{let s='';for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s};
 const txt=(c,r,s)=>'<c r="'+col(c)+r+'" t="inlineStr"><is><t xml:space="preserve">'+esc(s)+'</t></is></c>';
 const num=(c,r,n)=>n==null?'':'<c r="'+col(c)+r+'"><v>'+n+'</v></c>';
 const heads=['Concepto'];
 const months=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre','Total'];
 for(const m of months) heads.push(m+' real',m+' previsión',m+' desviación %');
 let sheet='<row r="1">'+heads.map((h,i)=>txt(i,1,h)).join('')+'</row>';
 rows.forEach((row,i)=>{
  const r=i+2, vals=[...row.values];
  const sum=k=>vals.some(v=>v[k]!=null)?vals.reduce((s,v)=>s+(v[k]??0),0):null;
  vals.push({actual:sum('actual'),planned:sum('planned')});
  sheet+='<row r="'+r+'">'+txt(0,r,'  '.repeat(row.depth)+row.label);
  vals.forEach((v,j)=>{const a=v.actual,p=v.planned,d=a!=null&&p!=null&&p!==0?(a-p)/Math.abs(p)*100:null;
   sheet+=num(1+j*3,r,a==null?null:a/100)+num(2+j*3,r,p==null?null:p/100)+num(3+j*3,r,d);
  }); sheet+='</row>';
 });
 const files={
 '[Content_Types].xml':decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':decl+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':decl+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Resumen '+year+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':decl+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
 'xl/worksheets/sheet1.xml':decl+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><sheetData>'+sheet+'</sheetData></worksheet>'
 }; return zipStored(files);
}
function zipStored(files){
 const enc=new TextEncoder(),chunks=[],central=[];let offset=0,centralSize=0;
 const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
 function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
 function header(size){const bytes=new Uint8Array(size),v=new DataView(bytes.buffer);return {bytes,u16:(i,n)=>v.setUint16(i,n,true),u32:(i,n)=>v.setUint32(i,n,true)}}
 for(const [name,content] of Object.entries(files)){
  const n=enc.encode(name),b=enc.encode(content),crc=crc32(b),l=header(30);
  l.u32(0,0x04034b50);l.u16(4,20);l.u16(6,0x800);l.u16(12,0x21);l.u32(14,crc);l.u32(18,b.length);l.u32(22,b.length);l.u16(26,n.length);
  chunks.push(l.bytes,n,b);
  const c=header(46);c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(8,0x800);c.u16(14,0x21);c.u32(16,crc);c.u32(20,b.length);c.u32(24,b.length);c.u16(28,n.length);c.u32(42,offset);
  central.push(c.bytes,n);centralSize+=46+n.length;offset+=30+n.length+b.length;
 }
 const end=header(22),count=Object.keys(files).length;end.u32(0,0x06054b50);end.u16(8,count);end.u16(10,count);end.u32(12,centralSize);end.u32(16,offset);
 const all=[...chunks,...central,end.bytes],result=new Uint8Array(offset+centralSize+22);let pos=0;for(const b of all){result.set(b,pos);pos+=b.length}return result;
}
