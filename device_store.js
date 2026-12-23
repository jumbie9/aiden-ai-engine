/* Atomic device storage. Retains the existing 4.25 knowledge database. */
(function(root){
 "use strict";
 const scope=location.pathname.replace(/index\.html$/,"").replace(/\/$/,"");
 function open(name,store,key,validate,initial){
  let db;
  const ready=new Promise((res,rej)=>{const q=indexedDB.open(name+":"+scope,1);q.onupgradeneeded=()=>q.result.createObjectStore(store);q.onsuccess=()=>{db=q.result;res()};q.onerror=()=>rej(Error("Device storage unavailable."));q.onblocked=()=>rej(Error("Close other Aiden tabs and retry."))});
  async function read(){await ready;return new Promise((res,rej)=>{const q=db.transaction(store,"readonly").objectStore(store).get(key);q.onsuccess=()=>{try{res(q.result===undefined?initial():validate(q.result))}catch(e){rej(e)}};q.onerror=()=>rej(Error("Could not read device storage."))})}
  async function update(fn){await ready;return new Promise((res,rej)=>{let out,err;const tx=db.transaction(store,"readwrite"),s=tx.objectStore(store),q=s.get(key);q.onsuccess=()=>{try{out=validate(fn(q.result===undefined?initial():validate(q.result)));s.put(out,key)}catch(e){err=e;tx.abort()}};tx.oncomplete=()=>res(out);tx.onabort=()=>rej(err||Error("Device storage transaction cancelled."));tx.onerror=()=>rej(Error("Device storage failed or quota exceeded."))})}
  return {ready,read,update};
 }
 function download(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 root.AidenDeviceStore={open,download};
})(globalThis);
