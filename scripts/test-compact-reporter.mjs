// Avoid expanding huge assertion payloads from the pre-existing terrain suite.
export default async function* compact(source){
 for await(const event of source){
  const data=event.data;
  if(['test:pass','test:fail'].includes(event.type))yield JSON.stringify({type:event.type,name:data.name,file:data.file,nesting:data.nesting,durationMs:data.details?.duration_ms,skip:data.skip??false,errorCode:data.details?.error?.code??null})+'\n';
  else if(event.type==='test:summary')yield JSON.stringify({type:event.type,...data})+'\n';
  else if(event.type==='test:diagnostic'&&/^(tests|suites|pass|fail|cancelled|skipped|todo|duration_ms)\b/.test(data.message))yield JSON.stringify({type:event.type,message:data.message})+'\n';
 }
}
