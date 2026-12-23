import {useState} from 'react';
import {useAdminLanguage} from '../context/AdminLanguageContext';
import {adminApi,adminError} from '../utils/adminApi';
import {exportProductCsv,parseProductCsv,templateCsv,downloadCsv} from '../utils/adminCsv';

const Btn=({children,...props})=><button type="button" className="osadm-btn osadm-btn--secondary" {...props}>{children}</button>;

export function ImageFields({urls,setUrls,uploading,setUploading,onExpired,onError}){
  const {t}=useAdminLanguage();
  const [uploadInfo,setUploadInfo]=useState({});
  const links=urls.split('\n').map(s=>s.trim()).filter(Boolean);
  async function upload(e){
    const files=Array.from(e.target.files||[]);e.target.value='';
    if(!files.length||uploading)return;
    if(links.length+files.length>8){onError('Maximum 8 images per product.');return;}
    if(files.some(f=>f.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.type))){onError('Invalid image. Choose a supported JPEG, PNG or WebP under 5 MB.');return;}
    setUploading(true);onError('');
    try{
      for(const file of files){const data=await adminApi.uploadImage(file);if(data.mime==='image/webp')setUploadInfo(prior=>({...prior,[data.url]:data}));setUrls(prior=>[...new Set([...prior.split('\n').map(s=>s.trim()).filter(Boolean),data.url])].join('\n'));}
    }catch(err){if(err.status===401)onExpired();else onError(adminError(err));}
    finally{setUploading(false);}
  }
  return <div className="osadm-span osadm-image-fields">
    <label>{t('Choose images')}<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={uploading||links.length>=8}/></label>
    <p className="osadm-note">{uploading?t('Optimizing and uploading…'):t('JPEG, PNG or WebP up to 5 MB each. New uploads are automatically optimized to WebP, up to 1200 px, without cropping. Save the product to publish the images.')}</p>
    <div className="osadm-image-list">{links.map((url,i)=><div key={i} className="osadm-image"><img src={/^(https:\/\/|\/assets\/|\/api\/v1\/media\/)/i.test(url)?url:undefined} alt="" loading="lazy"/>{uploadInfo[url]&&Number.isFinite(uploadInfo[url].sizeBytes)&&<small className="osadm-image-meta">{t('{width} × {height} px · {size} KB · WebP',{width:uploadInfo[url].width,height:uploadInfo[url].height,size:Math.ceil(uploadInfo[url].sizeBytes/1024)})}</small>}<Btn disabled={uploading} onClick={()=>setUrls(links.filter((_,j)=>j!==i).join('\n'))}>{t('Remove image')}</Btn></div>)}</div>
    <label>{t('Image URLs (one per line)')}<textarea name="images" rows={3} value={urls} onChange={e=>setUrls(e.target.value)} readOnly={uploading}/></label>
  </div>;
}

export function BulkProducts({onExpired,onSaved}){
  const {t}=useAdminLanguage();
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[rows,setRows]=useState(null),[preview,setPreview]=useState(null),[error,setError]=useState(null),[message,setMessage]=useState('');
  const fail=err=>{if(err.status===401)onExpired();else setError({text:adminError(err),row:err.details?.row,reason:err.details?.reason?adminError({code:err.details.reason}):null});};
  async function exportFile(){setBusy(true);setError(null);try{const r=await adminApi.exportProducts();downloadCsv(exportProductCsv(r.items),'officestore-products.csv');}catch(err){fail(err);}finally{setBusy(false);}}
  async function read(e){const file=e.target.files?.[0];e.target.value='';setRows(null);setPreview(null);setError(null);setMessage('');if(!file)return;setBusy(true);
    try{if(file.size>400000)throw Error('SIZE');setRows(parseProductCsv(await file.text()));}
    catch(err){setError({text:err.message==='ROWS'?'Import up to 100 products at a time.':err.message==='SIZE'?'File exceeds allowed size.':'Invalid CSV file. Check the template and column names.',row:err.row});}finally{setBusy(false);}}
  async function apply(check){setBusy(true);setError(null);setPreview(null);try{const result=await adminApi.importProducts({rows,preview:check});if(check)setPreview(result);else{setRows(null);setMessage('Import finished.');onSaved();}}catch(err){fail(err);}finally{setBusy(false);}}
  return <section className="osadm-panel osadm-bulk"><div className="osadm-bulk-actions">
    <Btn disabled={busy} onClick={exportFile}>{t('Export Excel CSV')}</Btn><Btn disabled={busy} onClick={()=>{setOpen(v=>!v);setMessage('')}}>{t('Import Excel CSV')}</Btn>
    <Btn disabled={busy} onClick={()=>downloadCsv(templateCsv(),'officestore-template.csv')}>{t('Download template')}</Btn>
  </div>{error&&<p role="alert" className="osadm-error">{t(error.text)} {error.row&&t('Row')+' '+error.row} {error.reason&&t(error.reason)}</p>}{message&&<p role="status" className="osadm-success">{t(message)}</p>}
  {open&&<div className="osadm-bulk-body"><p className="osadm-note">{t('Export products, edit in Excel, then save as CSV UTF-8. Existing rows must retain their version fields.')} {t('Import up to 100 products at a time.')}</p>
    <label>{t('Choose CSV file')}<input type="file" accept=".csv,text/csv" disabled={busy} onChange={read}/></label>
    {rows&&<><div className="osadm-table-wrap"><table><thead><tr><th>{t('Row')}</th><th>{t('SKU')}</th><th>{t('Name')}</th><th>{t('Action')}</th></tr></thead><tbody>{rows.map((r,i)=><tr key={i}><td>{i+2}</td><td>{r.product.sku}</td><td>{r.product.name}</td><td>{t(r.mode==='create'?'Create':'Update')}</td></tr>)}</tbody></table></div><div className="osadm-bulk-actions"><Btn disabled={busy} onClick={()=>apply(true)}>{t('Preview import')}</Btn><button className="osadm-btn osadm-btn--primary" type="button" disabled={busy||!preview} onClick={()=>apply(false)}>{t('Apply import')}</button></div>{preview&&<p className="osadm-success" role="status">{t('Preview successful. No changes saved yet.')}</p>}</>}
    {busy&&<p role="status">{t('Loading…')}</p>}
  </div>}</section>;
}
