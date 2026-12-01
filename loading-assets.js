// Retry interrupted reads of the game's static data before reporting a failed loading stage.
const fetchResource=window.fetch.bind(window),assetRoot=new URL('assets/',document.baseURI);
window.fetch=async function(input,options){
 const method=options?.method??input?.method??'GET';
 const raw=input instanceof Request?input.url:String(input);
 const url=new URL(raw,document.baseURI);
 if(method!=='GET'||url.origin!==assetRoot.origin||!url.pathname.startsWith(assetRoot.pathname))return fetchResource(input,options);
 const signal=options?.signal??input?.signal;
 for(let attempt=0;;attempt++){
  try{
   const response=await fetchResource(input,options);
   if(response.ok||response.status===304)return response;
   if(attempt>=2||![408,425,429,500,502,503,504].includes(response.status))return response;
   await response.body?.cancel().catch(()=>{});
  }catch(error){
   if(signal?.aborted||error?.name==='AbortError')throw error;
   if(attempt>=2)throw new Error('读取 '+decodeURIComponent(url.pathname.slice(assetRoot.pathname.length))+' 失败（'+error.message+'）',{cause:error});
  }
  await new Promise(resolve=>setTimeout(resolve,350*(attempt+1)));
 }
};
