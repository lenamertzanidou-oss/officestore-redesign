// Excel-compatible UTF-8 CSV, with explicit headers and reversible text escaping.
export const columns=['mode','sku','slug','name','category_slug','price_amd','old_price_amd','on_hand','min_quantity','quantity_step','pack_size','unit_label','description','visual_key','badge','is_active','is_featured','images_json','specifications_json','version','expected_on_hand'];
const protect=s=>/^['\s]*[=+\-@]/.test(s)||s.startsWith("'")?"'"+s:s;
const unprotect=s=>s.startsWith("'")&&(/^['\s]*[=+\-@]/.test(s.slice(1))||s.startsWith("''"))?s.slice(1):s;
const cell=v=>'"'+protect(String(v??'')).replace(/"/g,'""')+'"';
export function exportProductCsv(items){
  const rows=items.map(p=>['update',p.sku,p.slug,p.name,p.category.slug,p.priceMinor/100,p.oldPriceMinor===null?'':p.oldPriceMinor/100,p.inventory?.onHand||0,p.minQuantity,p.quantityStep,p.packSize,p.unitLabel,p.description,p.visualKey,p.badge,p.isActive,p.isFeatured,JSON.stringify(p.images.map(({url,alt})=>({url,alt:alt||''}))),JSON.stringify(p.specifications),'v:'+p.updatedAt,p.inventory?.onHand||0]);
  return '\uFEFF'+[columns,...rows].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
export function templateCsv(){
  return '\uFEFF'+[columns,['create','NEW-SKU','new-product','Նոր ապրանք','water','1000','','20','1','1','1','հատ','','water','','false','false','[]','[]','','']].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
}
function readCsv(input){
  const text=input.replace(/^\uFEFF/,'');const first=text.split(/\r?\n/,1)[0],delimiter=first.includes(';')&&!first.includes(',')?';':',';
  let rows=[],row=[],field='',quoted=false,closed=false;
  const push=()=>{row.push(unprotect(field));field='';closed=false;};
  const rowEnd=()=>{push();if(row.some(c=>c!==''))rows.push(row);row=[];};
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(quoted){if(ch==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=ch;continue;}
    if(ch===delimiter){push();continue;}
    if(ch==='\r'||ch==='\n'){if(ch==='\r'&&text[i+1]==='\n')i++;rowEnd();continue;}
    if(closed)throw Error('CSV');
    if(ch==='"'){if(field!=='')throw Error('CSV');quoted=true;continue;}
    field+=ch;
  }
  if(quoted)throw Error('CSV');if(field!==''||row.length||closed)rowEnd();
  return rows;
}
function int(v,min=0){if(!/^\d+$/.test(v)||!Number.isSafeInteger(+v)||+v<min||+v>2147483647)throw Error('CSV');return +v;}
function money(v){if(!/^\d+(?:[.,]\d{1,2})?$/.test(v))throw Error('CSV');const x=Math.round(Number(v.replace(',','.'))*100);if(!Number.isSafeInteger(x)||x>2147483647)throw Error('CSV');return x;}
function bool(v){const x=v.toLowerCase();if(x==='true'||x==='1')return true;if(x==='false'||x==='0')return false;throw Error('CSV');}
function arr(v){const a=JSON.parse(v||'[]');if(!Array.isArray(a))throw Error('CSV');return a;}
export function parseProductCsv(input){
  if(typeof input!=='string'||new TextEncoder().encode(input).length>400000)throw Error('SIZE');
  const [headers,...rows]=readCsv(input);
  if(!headers||headers.length!==columns.length||headers.some((c,i)=>c!==columns[i])||!rows.length)throw Error('CSV');
  if(rows.length>100)throw Error('ROWS');
  const mapped=rows.map((r,i)=>{
    try{
      if(r.length!==columns.length)throw Error('CSV');
      const v=Object.fromEntries(columns.map((c,j)=>[c,r[j]]));
      if(!['create','update'].includes(v.mode))throw Error('CSV');
      if(v.mode==='update'&&(!v.version.startsWith('v:')||!Number.isFinite(Date.parse(v.version.slice(2)))))throw Error('CSV');
      return {mode:v.mode,categorySlug:v.category_slug,product:{sku:v.sku,slug:v.slug,name:v.name,description:v.description,priceMinor:money(v.price_amd),oldPriceMinor:v.old_price_amd===''?null:money(v.old_price_amd),onHand:int(v.on_hand),minQuantity:int(v.min_quantity,1),quantityStep:int(v.quantity_step,1),packSize:int(v.pack_size,1),unitLabel:v.unit_label,visualKey:v.visual_key,badge:v.badge,isActive:bool(v.is_active),isFeatured:bool(v.is_featured),images:arr(v.images_json),specifications:arr(v.specifications_json),...(v.mode==='update'?{expectedUpdatedAt:v.version.slice(2),expectedOnHand:int(v.expected_on_hand)}:{})}};
    }catch{const e=Error('CSV');e.row=i+2;throw e;}
  });
  if(new TextEncoder().encode(JSON.stringify({rows:mapped,preview:false})).length>95000)throw Error('SIZE');
  return mapped;
}
export function downloadCsv(csv,name){
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
