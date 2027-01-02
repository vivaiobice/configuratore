import {buildProjectPdfBytes} from './report-pdf-download.js?v=1.3.22';

let libraryPromise=null;
// Load the bundled engine only for users who choose the native PDF.
export function loadReportPdfLibrary({documentRef=globalThis.document,windowRef=documentRef?.defaultView??globalThis}={}){
 if(windowRef.PDFLib?.PDFDocument)return Promise.resolve(windowRef.PDFLib);
 if(libraryPromise)return libraryPromise;
 libraryPromise=new Promise((resolve,reject)=>{
  const script=documentRef.createElement('script');script.src='./vendor/pdf-lib.min.js?v=1.3.22';script.async=true;
  script.onload=()=>windowRef.PDFLib?.PDFDocument?resolve(windowRef.PDFLib):reject(new Error('Motore PDF non disponibile.'));
  script.onerror=()=>{script.remove();reject(new Error('Impossibile caricare il motore PDF. Riprova o usa Stampa / salva PDF.'));};
  documentRef.head.append(script);
 }).catch(error=>{libraryPromise=null;throw error;});
 return libraryPromise;
}

// Keep the URL valid while the viewer is open, including its native save and print actions.
function releaseWhenClosed(tab,url,urlApi){
 const timer=globalThis.setInterval(()=>{if(tab.closed){globalThis.clearInterval(timer);urlApi.revokeObjectURL(url);}},3000);
 timer?.unref?.();
}

export async function openReportPdfInBrowser(model,{
 documentRef=globalThis.document,windowRef=documentRef?.defaultView??globalThis,
 openWindow=()=>windowRef.open('about:blank','_blank'),urlApi=windowRef.URL??globalThis.URL,
 build=buildProjectPdfBytes,loadLibrary=()=>loadReportPdfLibrary({documentRef,windowRef}),
 isCurrent=()=>true,watchClose=releaseWhenClosed
}={}){
 if(!model?.fields?.length||!isCurrent())throw new Error('Genera prima un documento valido.');
 // Safari/iOS need the new tab to be opened synchronously in the click gesture.
 const tab=openWindow();
 if(!tab||tab.closed)throw new Error('Il browser ha bloccato la nuova scheda. Consenti i popup oppure usa Stampa / salva PDF.');
 let url=null;
 try{
  // Retain a WindowProxy for later navigation, but remove the new tab's opener access.
  tab.opener=null;
  // The placeholder is optional: some mobile browsers expose its document late.
  try{tab.document.title='Preparazione PDF | Vivai Obice';
    const message=tab.document.createElement('p');message.textContent='Preparazione del PDF in corso…';
    tab.document.body?.replaceChildren(message);
  }catch{}
  const pdfLib=await loadLibrary();
  if(!isCurrent())throw new Error('Il documento non è più attivo. Genera una nuova anteprima.');
  const bytes=await build(model,{pdfLib,documentRef});
  if(!isCurrent())throw new Error('Il documento non è più attivo. Genera una nuova anteprima.');
  if(tab.closed)return false;
  url=urlApi.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
  tab.location.replace(url);
  watchClose(tab,url,urlApi);
  return true;
 }catch(error){
  if(url)urlApi.revokeObjectURL(url);
  try{if(!tab.closed)tab.close();}catch{}
  throw error;
 }
}
