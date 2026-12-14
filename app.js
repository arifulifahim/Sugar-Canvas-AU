
const KEY='sugarCanvasPhoneV1';
function nowIso(){return new Date().toISOString()}
function todayIso(){return new Date().toISOString().slice(0,10)}
function money(n){return '$'+Number(n||0).toFixed(2)}
function titleItem(v){return String(v||'').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()).replace(/\bAnd\b/g,'and').replace(/\bOf\b/g,'of')}
function uid(){return 'ph_'+crypto.randomUUID()}
function storagePack(raw){
  const bytes=new TextEncoder().encode(raw);if(!bytes.length)return raw;
  const dict=new Map();let next=256,w=bytes[0],out=[];
  for(let i=1;i<bytes.length;i++){const b=bytes[i],k=w*256+b,c=dict.get(k);if(c!==undefined){w=c;continue;}out.push(w);if(next<55000)dict.set(k,next++);w=b;}
  out.push(w);let result='SCZ1:';for(let i=0;i<out.length;i+=8192)result+=String.fromCharCode(...out.slice(i,i+8192).map(x=>x+32));
  return result.length<raw.length?result:raw;
}
function storageUnpack(raw){
  if(!raw?.startsWith('SCZ1:'))return raw;
  const codes=raw.slice(5),prefix=[],suffix=[],out=[];let next=256,prev=-1;
  function expand(code){const seq=[];while(code>=256){if(code>=next)throw Error('Invalid compressed data');seq.push(suffix[code]);code=prefix[code];}if(code<0)throw Error('Invalid compressed data');seq.push(code);return seq.reverse();}
  for(let i=0;i<codes.length;i++){const c=codes.charCodeAt(i)-32;let seq;if(c<next)seq=expand(c);else if(c===next&&prev>=0&&next<55000){seq=expand(prev);seq.push(seq[0]);}else throw Error('Invalid compressed data');for(const b of seq)out.push(b);if(prev>=0&&next<55000){prefix[next]=prev;suffix[next]=seq[0];next++;}prev=c;}
  return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(out));
}
function storageRead(key){return storageUnpack(localStorage.getItem(key));}
function storageWrite(key,raw){const packed=storagePack(raw);if(storageUnpack(packed)!==raw)throw Error('Storage compression verification failed');localStorage.setItem(key,packed);}
function compactExistingStorage(){
  const keys=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k===KEY||k?.startsWith(KEY+':order-recovery:')||k?.startsWith('sugar_customer_review_')||k?.startsWith('sugar_canvas_document_names:'));
  for(const key of keys){const old=localStorage.getItem(key);if(!old||old.startsWith('SCZ1:'))continue;const packed=storagePack(old);if(packed.length<old.length&&storageUnpack(packed)===old){try{localStorage.setItem(key,packed);}catch(e){console.warn('Storage compaction deferred',key,e);}}}
}
function load(){const raw=storageRead(KEY);if(raw===null)return fresh();const state=JSON.parse(raw);if(!state||!state.device_id||!state.changes)throw Error('Existing Sugar Canvas data could not be validated. Do not clear storage.');return state;}
function fresh(){return {device_id:uid(),last_sync:'Never',business:{name:'Sugar Canvas AU',abn:'',address:'',email:'',phone:'',payid:'',facebook_url:'https://www.facebook.com/sugarcanvas.au',instagram_url:'https://www.instagram.com/sugarcanvas.au',gst_registered:false},recipes:[],ingredients:[],suppliers:[],purchases:[],packaging:[],customers:[],orders:[],donut_menu:{bomboloni:{4:22,6:30,8:38,10:46},ring_glazed:{4:16,6:20,8:27},ring_cinnamon:{4:17,6:21,8:27},ring_assorted:{4:19,6:26,8:34,10:42},premium_assorted:{6:37,8:48,12:70},premium_single:{mango_passion:6.5,coffee_caramel:6.5,strawberry:6,blueberry:6}},changes:{customers:{},orders:{},purchases:{}},seasonal_menus:[],seasonalDirty:false,cakeDraft:{addons:[],customAddons:[]},donutDraft:{customItems:[],mixedPieces:[],boxes:[]},premium_donut_menu:{},donut_world:{},brownieDraft:{customItems:[]},orderCart:{active:false,customer:'',customer_key:'',items:[],date:'',delivery_needed:false,delivery_charge:0,deposit:0},lan:{server:'',token:'',device_id:'',device_name:''}}}
const APP_VERSION='107.0.0';
compactExistingStorage();
let S=load();migratePhoneOrderReferences();ensurePhoneCustomerIds();if(!S.ingredients)S.ingredients=[];if(!S.suppliers)S.suppliers=[];if(!S.finance_payment_methods)S.finance_payment_methods=[{id:'',name:'Cash',type:'Cash'}];if(!S.purchases)S.purchases=[];if(!S.changes.purchases)S.changes.purchases={};if(!Array.isArray(S.seasonal_menus))S.seasonal_menus=[];if(typeof S.seasonalDirty!=='boolean')S.seasonalDirty=false;if(!S.cakeDraft)S.cakeDraft={addons:[],customAddons:[]};if(!S.donutDraft)S.donutDraft={customItems:[],mixedPieces:[],boxes:[]};if(!Array.isArray(S.donutDraft.customItems))S.donutDraft.customItems=[];if(!Array.isArray(S.donutDraft.mixedPieces))S.donutDraft.mixedPieces=[];if(!Array.isArray(S.donutDraft.boxes))S.donutDraft.boxes=[];if(!S.premium_donut_menu)S.premium_donut_menu={};if(!S.donut_world)S.donut_world={};if(!S.brownieDraft)S.brownieDraft={customItems:[]};if(!Array.isArray(S.brownieDraft.customItems))S.brownieDraft.customItems=[];if(!S.orderCart)S.orderCart={active:false,customer:'',customer_key:'',items:[],date:'',delivery_needed:false,delivery_charge:0,deposit:0};if(!Array.isArray(S.orderCart.items))S.orderCart.items=[];
if(S.orderCart.active&&S.orderCart.items.length===0){
  S.orderCart={active:false,customer:'',customer_key:'',items:[],date:'',delivery_needed:false,delivery_charge:0,deposit:0};
}if(!Number(S.cakeDraft.profitPct)||Number(S.cakeDraft.profitPct)<80)S.cakeDraft.profitPct=100;if(!('editingOrderId' in S))S.editingOrderId='';if(!('selectedOrderId' in S))S.selectedOrderId='';if(!('selectedRecipeId' in S))S.selectedRecipeId='';
function save(){storageWrite(KEY,JSON.stringify(S));renderAll();scheduleOrderAutoSync();}
function normaliseLanServer(v){
  let s=String(v||'').trim().replace(/\/$/,'');
  const m=s.match(/^(?:(https?):\/\/)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?::(\d{1,5}))?$/i);
  if(!m)return '';
  const parts=m.slice(2,6).map(Number),[x,y]=parts;
  if(parts.some(n=>n>255)||!(x===10||(x===172&&y>=16&&y<=31)||(x===192&&y===168)))return '';
  if(m[6]&&!(Number(m[6])>0&&Number(m[6])<=65535))return '';
  return (m[1]||'http').toLowerCase()+'://'+parts.join('.')+(m[6]?':'+Number(m[6]):'');
}
function b64urlJson(obj){const bytes=new TextEncoder().encode(JSON.stringify(obj));let bin='';bytes.forEach(b=>bin+=String.fromCharCode(b));return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function decodeB64urlJson(s){s=String(s||'').replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const bin=atob(s);const bytes=new Uint8Array([...bin].map(c=>c.charCodeAt(0)));return JSON.parse(new TextDecoder().decode(bytes))}
async function hmacHex(secret,msg){const enc=new TextEncoder();const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);const sig=await crypto.subtle.sign('HMAC',key,enc.encode(msg));return [...new Uint8Array(sig)].map(b=>b.toString(16).padStart(2,'0')).join('')}
function applyLaptopSnapshot(p,clearChanges=true){if(p?.reference_range){const r=p.reference_range,old=S.referenceRange;S.referenceRange={start:r.start,end:r.end,next:old?.start===r.start?Math.max(old.next,r.start):r.start};}if(!p||p.schema!=='sugar_canvas_phone_sync')throw new Error('Wrong laptop snapshot');S.business={...(p.business||S.business||{}),facebook_url:'https://www.facebook.com/sugarcanvas.au'};const recipeMap=p.recipe_ingredient_map||{};S.recipes=(p.recipes||[]).map(r=>{const direct=Array.isArray(r.ingredients)?r.ingredients:[];const alt=Array.isArray(r.ingredient_lines)?r.ingredient_lines:(Array.isArray(r.recipe_ingredients)?r.recipe_ingredients:[]);const mapped=Array.isArray(recipeMap[String(r.id||'')])?recipeMap[String(r.id||'')]:[];const lines=direct.length?direct:(alt.length?alt:mapped);return {...r,ingredients:lines};});S.ingredients=p.ingredients||S.ingredients||[];S.suppliers=p.suppliers||[];S.finance_payment_methods=p.finance_payment_methods||S.finance_payment_methods||[{id:'',name:'Cash',type:'Cash'}];mergePurchases87(p);S.packaging=p.packaging||[];S.donut_menu=p.donut_menu||S.donut_menu;S.premium_donut_menu=p.premium_donut_menu||S.premium_donut_menu||{};S.donut_world=p.donut_world||S.donut_world||{};if(!S.seasonalDirty){S.seasonal_menus=p.seasonal_menus||S.seasonal_menus||[];S.seasonalBaseRevision=p.seasonal_revision||null;}
  const changedCustomers=new Set(Object.keys(S.changes.customers||{}));const changedOrders=new Set(Object.keys(S.changes.orders||{}));
  const byCid=new Map(S.customers.map(c=>[c.phone_sync_id||c.id,c]));(p.customers||[]).forEach(c=>{const id=c.phone_sync_id||c.id;if(!changedCustomers.has(id)){const norm=x=>String(x||'').trim().replace(/\s+/g,' ').toLowerCase();for(const [key,local] of byCid){if(key!==id&&!changedCustomers.has(key)&&(local.id===c.id||(local.auto_created&&norm(local.name)===norm(c.name))))byCid.delete(key);}byCid.set(id,c);}});S.customers=[...byCid.values()];
  const byOid=new Map(),unidentified=[];
  S.latestLaptopOrderIds=(p.orders||[]).map(orderKey).filter(Boolean);
  S.orderReviewCopies=(p.orders||[]).filter(o=>changedOrders.has(orderKey(o)));S.customerReviewCopies=JSON.parse(JSON.stringify(p.customers||[]));

  const remoteByDb=new Map((p.orders||[]).filter(o=>o.id).map(o=>[String(o.id),o]));
  for(const original of S.orders||[]){
    let o=original;
    const prior=orderKey(o),remote=remoteByDb.get(String(o.id||''));
    // The laptop may split a previously shared sync key. Match the immutable database ID before indexing.
    if(remote&&!changedOrders.has(prior)&&orderKey(remote)!==prior)o={...o,phone_sync_id:orderKey(remote)};
    const id=orderKey(o);
    if(!id||byOid.has(id))unidentified.push(o);else byOid.set(id,o);
  }
  for(const o of p.orders||[]){
    const id=orderKey(o);if(!id)continue;
    const old=byOid.get(id);
    if(changedOrders.has(id))continue;
    if(old&&Number(old.sync_revision||0)>Number(o.sync_revision||0)&&p.retention_days!==null)continue;
    byOid.set(id,o);
    // Exact database identity, never customer/reference similarity alone.
    const remoteDbId=String(o.id||'');
    if(remoteDbId){
      for(const [lid,local] of byOid){
        if(lid===id||changedOrders.has(lid)||local.local_reconciled_archive)continue;
        if(String(local.id||'')===remoteDbId||lid===remoteDbId){
          byOid.set(lid,{...local,local_reconciled_archive:true});
        }
      }
    }
  }
  for(const [id,o] of Object.entries(S.changes.orders||{})){if(!o._deleted&&!byOid.has(id))byOid.set(id,{...o});}
  const deleted=new Set(p.deleted_order_ids||[]); S.orders=[...byOid.values(),...unidentified].filter(o=>changedOrders.has(orderKey(o))||(!deleted.has(orderKey(o))&&!deleted.has(String(o.id||''))));
  /* pending customers and seasonal menus require verified acknowledgement */migratePhoneOrderReferences();ensurePhoneCustomerIds();S.last_sync=new Date().toLocaleString();prune();}
function currentReturnUrl(){return location.origin+location.pathname}
const ORDER_RECOVERY_PREFIX=KEY+':order-recovery:';
function orderRecoveryKeys(){
  const keys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(ORDER_RECOVERY_PREFIX))keys.push(k);}
  return keys.sort();
}
function backupOrders(reason){
  const cutoff=Date.now()-30*86400000;
  const keys=orderRecoveryKeys();
  const content=JSON.stringify({orders:S.orders||[],pending:S.changes?.orders||{},purchases:S.purchases||[],pending_purchases:S.changes?.purchases||{},customers:S.customers||[],pending_customers:S.changes?.customers||{},seasonal_menus:S.seasonal_menus||[]});
  const latest=keys[keys.length-1];
  if(latest){try{if(JSON.parse(storageRead(latest)).content===content)return;}catch(e){}}
  for(const k of keys){const stamp=Number(k.slice(ORDER_RECOVERY_PREFIX.length).split('-')[0]);if(Number.isFinite(stamp)&&stamp<cutoff)localStorage.removeItem(k);}
  storageWrite(ORDER_RECOVERY_PREFIX+Date.now()+'-'+uid(),JSON.stringify({created_at:nowIso(),reason,content}));
}
function prepareOrderQueue(){
  for(const c of Object.values(S.changes.customers||{})){if(!c.customer_change_id)c.customer_change_id=uid();if(c.customer_base_revision===undefined)c.customer_base_revision=c.customer_revision??null;}
  if(S.seasonalDirty&&!S.seasonalChangeId)S.seasonalChangeId=uid();
  for(const p of Object.values(S.changes.purchases||{})){if(!p.purchase_change_id)p.purchase_change_id=uid();if(p.purchase_base_revision===undefined)p.purchase_base_revision=p.purchase_revision??null;}
  for(const [id,order] of Object.entries(S.changes.orders||{})){
    if(!order.sync_change_id)order.sync_change_id=uid();
    order.sync_created_at=order.sync_created_at||order.created||nowIso();
    order.sync_modified_at=order.sync_modified_at||order.modified_at||nowIso();
    if(order.sync_base_revision===undefined)order.sync_base_revision=Number.isInteger(order.sync_revision)?order.sync_revision:null;
  }
}
function verifiedOrderAcks(data,pending){
  const receipts=data?.result?.ack_order_changes||{},rows=new Map((data?.snapshot?.orders||[]).map(o=>[orderKey(o),o]));
  const accepted=new Set();
  for(const [id,o] of Object.entries(pending)){
    const remote=rows.get(String(data?.result?.ack_order_targets?.[id]||id));
    if(o.sync_change_id&&receipts[id]===o.sync_change_id&&(o._deleted?(data.snapshot.deleted_order_ids||[]).includes(id):remote&&Number.isInteger(remote.sync_revision)&&remote.sync_revision>0))accepted.add(id);
  }
  return accepted;
}
function handleLanReturn(){
  const raw=location.hash||'';
  if(!raw.startsWith('#lanPair=')&&!raw.startsWith('#lanSync='))return false;
  let original=null;
  try{
    const pair=raw.startsWith('#lanPair='),data=decodeB64urlJson(raw.substring(9));
    if(!data.ok||data.snapshot?.schema!=='sugar_canvas_phone_sync')throw Error('Invalid sync reply');
    backupOrders('before receiving laptop data');
    original=JSON.stringify(S);
    if(pair){
      S.lan={server:data.server||'',token:data.token||'',device_id:data.device_id||S.device_id,device_name:S.lan?.device_name||'Phone'};
      applyLaptopSnapshot(data.snapshot,false);
    }else{
      const pending=S.changes.orders||{},ack=verifiedOrderAcks(data,pending),remaining={};
      for(const [id,o] of Object.entries(pending))if(!ack.has(id))remaining[id]=o;
      S.changes.orders=remaining;
      // A verified receipt can point to the laptop's canonical identity.
      // Archive the superseded local identity only after exact change acknowledgement.
      for(const id of ack){
        const target=String(data.result?.ack_order_targets?.[id]||id);
        if(target!==id){S.orders=(S.orders||[]).map(o=>orderKey(o)===id?{...o,local_reconciled_archive:true}:o);}
      }
      acknowledgePurchases87(data);acknowledgeCustomers96(data);
      applyLaptopSnapshot(data.snapshot,false);
      S.orderSyncConflicts=data.result?.reference_conflicts||[];
      /* retain unacknowledged customer and seasonal changes */
      S.lastOrderSyncReport={at:nowIso(),acknowledged:ack.size,pending:Object.keys(remaining).length};
    }
    storageWrite(KEY,JSON.stringify(S));
    history.replaceState(null,'',location.pathname+location.search);
    if(pair)alert('Phone paired. Pending orders preserved.');
    else{const report=S.lastOrderSyncReport;alert('Laptop acknowledged '+report.acknowledged+' order change(s). '+report.pending+' orders still pending.\n'+Object.keys(S.changes.purchases||{}).length+' purchases still pending.\n'+(S.purchaseSyncConflicts||[]).map(c=>c.reason).join('\n')+'\n'+(S.orderSyncConflicts||[]).map(c=>(c.reference||'Order')+': '+(c.reason||'Duplicate reference — review required')).join('\n'));}
    return true;
  }catch(e){
    if(original)S=JSON.parse(original);
    alert('Sync not applied: '+e.message+'. Existing orders and pending changes retained. Export recovery before retrying.');
    return false;
  }
}

function markCustomer(c){const id=c.phone_sync_id||c.id,old=S.changes.customers[id];S.changes.customers[id]={...c,customer_base_revision:old?.customer_base_revision??c.customer_revision??null,customer_change_id:uid()};}
function acknowledgeCustomers96(data){
 const ack=data.result?.ack_customer_changes||{},targets=data.result?.ack_customer_targets||{},remote=new Map((data.snapshot?.customers||[]).map(c=>[c.phone_sync_id||c.id,c]));
 for(const [id,c] of Object.entries(S.changes.customers||{})){const target=targets[id]||id;if(c.customer_change_id&&ack[id]===c.customer_change_id&&remote.has(target)){delete S.changes.customers[id];if(target!==id)S.customers=S.customers.filter(x=>(x.phone_sync_id||x.id)!==id);}}
 S.customerSyncConflicts=data.result?.customer_conflicts||[];
 if(S.seasonalDirty&&S.seasonalChangeId&&data.result?.ack_seasonal_change===S.seasonalChangeId&&data.snapshot?.seasonal_revision){S.seasonalDirty=false;S.seasonalChangeId=null;}
 S.seasonalSyncConflict=data.result?.seasonal_conflict||'';
}
function linkOrderCustomer86(o){
 if(o._deleted||!String(o.customer||'').trim())return;
 const norm=x=>String(x||'').trim().replace(/\s+/g,' ').toLowerCase();
 const name=String(o.customer).trim();
 const matches=(S.customers||[]).filter(c=>norm(c.name)===norm(name));
 let c=matches.find(c=>c.id===o.customer_id||c.phone_sync_id===o.customer_phone_sync_id);
 if(!c&&matches.length===1)c=matches[0];
 if(!c&&matches.length>1)return;
 if(!c){const id=uid();c={id,phone_sync_id:id,customer_id:nextPhoneCustomerId(),name,customer_type:'Personal',phone:'',email:'',address:'',social:'',note:'',auto_created:true,modified_at:nowIso()};S.customers.push(c);markCustomer(c);}
 o.customer_id=c.id;o.customer_phone_sync_id=c.phone_sync_id||c.id;
}
function markOrder(o){
  linkOrderCustomer86(o);
  let id=orderKey(o);
  if(!id)id=uid();
  const old=S.changes.orders[id];
  o.phone_sync_id=id;
  o.sync_created_at=o.sync_created_at||o.created||nowIso();
  o.sync_modified_at=nowIso();
  o.modified_at=o.sync_modified_at;
  o.sync_base_revision=old?.sync_base_revision!==undefined?old.sync_base_revision:(Number.isInteger(o.sync_revision)?o.sync_revision:null);
  o.sync_change_id=uid();
  S.changes.orders[id]=JSON.parse(JSON.stringify(o));
}
function mergePurchases87(snapshot){
 const pending=S.changes.purchases||{}, deleted=new Set(snapshot.deleted_purchase_ids||[]);
 const rows=new Map((S.purchases||[]).map(p=>[purchaseKey(p),p]));
 for(const p of snapshot.purchases||[]){
   const id=purchaseKey(p);if(!id||pending[id])continue;
   if(p.id)for(const [key,local] of rows)if(key!==id&&local.id===p.id&&!pending[key])rows.delete(key);
   rows.set(id,p);
 }
 for(const [id,p] of Object.entries(pending)){if(p._deleted)rows.delete(id);else rows.set(id,p);}
 S.purchases=[...rows.values()].filter(p=>!deleted.has(purchaseKey(p))&&!deleted.has(String(p.id||''))||!!pending[purchaseKey(p)]&&!pending[purchaseKey(p)]._deleted);
}
function acknowledgePurchases87(data){
 const ack=data.result?.ack_purchase_changes||{}, rows=new Set((data.snapshot?.purchases||[]).map(purchaseKey)),deleted=new Set(data.snapshot?.deleted_purchase_ids||[]);
 for(const [id,p] of Object.entries(S.changes.purchases||{})){
   if(p.purchase_change_id&&ack[id]===p.purchase_change_id&&(p._deleted?deleted.has(id):rows.has(id)))delete S.changes.purchases[id];
 }
 S.purchaseSyncConflicts=data.result?.purchase_conflicts||[];
}
function markPurchase(p){
 const id=purchaseKey(p);if(!id)throw Error('Missing purchase ID');
 const old=S.changes.purchases[id];p.phone_sync_id=id;
 p.purchase_base_revision=old?old.purchase_base_revision??null:p.purchase_revision??null;
 p.purchase_change_id=uid();
 S.changes.purchases[id]=JSON.parse(JSON.stringify(p));
}
function orderKey(o){return [o?.phone_sync_id,o?.id].map(x=>String(x||'').trim()).find(x=>x&&!/^(?:REF|ORD|QUO|INV|DRAFT)-/i.test(x))||''}
function findOrder(id){return S.orders.find(o=>orderKey(o)===String(id||''))}
function nextSequentialRef(field,prefix,start=1001){
  if(field==='order_no')return nextOrderReference();
  let max=start-1;
  (S.orders||[]).forEach(o=>{
    const v=String(o?.[field]||'').trim().toUpperCase();
    if(!v.startsWith(prefix))return;
    const n=Number(v.slice(prefix.length));
    if(Number.isFinite(n))max=Math.max(max,n);
  });
  return prefix+String(max+1);
}
function migratePhoneOrderReferences(){
  const cutoff='2026-11-17';
  (S.orders||[]).forEach(o=>{
    if(!o)return;
    const d=String(o.delivered_date||o.delivery_date||o.date||o.created||'').slice(0,10);
    const inv=String(o.invoice_no||'').trim().toUpperCase();
    const m=inv.match(/^INV-(\d+)$/);
    if(d&&d<cutoff&&m){
      o.legacy_order_no=o.legacy_order_no||o.order_no||'';
      o.order_reference='REF-'+m[1];
      o.quote_no=o.order_reference;
      o.legacy_invoice_reference=inv;
      o.invoice_no='';
      o.invoice_sequence='pre_registration_reference_migrated';
    }else if(!o.order_reference){
      o.order_reference=o.quote_no||o.order_no||'';
    }
  });
}
function nextOrderReference(){
  const used=new Set();let highest=1000;
  for(const o of [...(S.orders||[]),...Object.values(S.changes?.orders||{})]){
    for(const v of [o.order_reference,o.quote_no,o.order_no,...(o.reference_aliases||[])]){
      const m=String(v||'').match(/^(?:REF|ORD|QUO)-(\d+)$/i);
      if(m){const n=Number(m[1]);if(Number.isSafeInteger(n)){used.add(n);highest=Math.max(highest,n);}}
    }
  }
  const range=S.referenceRange;
  if(range&&Number.isSafeInteger(range.next)&&Number.isSafeInteger(range.end)){
    while(range.next<=range.end&&used.has(range.next))range.next++;
    if(range.next<=range.end){const n=range.next++;storageWrite(KEY,JSON.stringify(S));return 'REF-'+n;}
  }
  const n=Math.max(highest,Number(S.offlineReferenceHighWater)||1000)+1;
  S.offlineReferenceHighWater=n;
  storageWrite(KEY,JSON.stringify(S));
  return 'REF-'+n;
}
function ensureOrderNumber(o){
  if(!o)return '';
  for(const v of [o.order_reference,o.quote_no,o.order_no]){
    const m=String(v||'').trim().match(/^(?:REF|ORD|QUO)-(\d+)$/i);
    if(m)return 'REF-'+m[1];
  }
  if(o._deleted||o.local_reconciled_archive)throw new Error('Cannot issue a quotation for a deleted order.');
  const ref=nextOrderReference();
  const old=[o.order_reference,o.quote_no,o.order_no].filter(Boolean);
  o.reference_aliases=[...new Set([...(o.reference_aliases||[]),...old])];
  o.order_reference=o.quote_no=o.order_no=ref;
  markOrder(o);
  storageWrite(KEY,JSON.stringify(S));
  return ref;
}
function ensureInvoiceNumber(o){return String(o?.invoice_no||'').trim();}
function ensureQuotationNumber(o){return ensureOrderNumber(o);}

function nextPhoneCustomerId(){
  let max=0;const used=new Set();
  (S.customers||[]).forEach(c=>{const id=String(c.customer_id||'').trim().toUpperCase();if(id){used.add(id);const m=id.match(/^SC-C(\d+)$/);if(m)max=Math.max(max,Number(m[1]||0));}});
  let n=max+1;while(used.has('SC-C'+String(n).padStart(4,'0')))n++;
  return 'SC-C'+String(n).padStart(4,'0');
}
function ensurePhoneCustomerIds(){
  (S.customers||[]).forEach(c=>{
    if(!String(c.customer_id||'').trim())c.customer_id=nextPhoneCustomerId();
    if(!('referred_by_customer_id' in c))c.referred_by_customer_id='';
    if(!('referral_friend_discount_used' in c))c.referral_friend_discount_used=false;
    if(!('referral_rewards_available' in c))c.referral_rewards_available=0;
    if(!('referral_rewards_used' in c))c.referral_rewards_used=0;
    if(!('successful_referrals' in c))c.successful_referrals=0;
  });
}
function phoneCustomerByName(name){return (S.customers||[]).find(c=>String(c.name||'').trim().toLowerCase()===String(name||'').trim().toLowerCase())||null}
function phoneCustomerById(code){const v=String(code||'').trim().toUpperCase();return (S.customers||[]).find(c=>String(c.customer_id||'').trim().toUpperCase()===v)||null}
function phoneReferralOffer(customerName){
  ensurePhoneCustomerIds();
  const c=phoneCustomerByName(customerName);if(!c)return null;
  const key=String(c.name||'').trim().toLowerCase();
  const active=(S.orders||[]).filter(o=>String(o.customer||'').trim().toLowerCase()===key&&!['cancelled','completed','finalised'].includes(String(o.workflow_status||o.status||'').toLowerCase()));
  const ref=String(c.referred_by_customer_id||'').trim().toUpperCase();
  if(ref&&!c.referral_friend_discount_used&&!active.some(o=>o.referral_discount_type==='friend_first_order')&&phoneCustomerById(ref)){
    return {type:'friend_first_order',referral_code:ref};
  }
  const available=Math.max(0,Number(c.referral_rewards_available||0));
  const reserved=active.filter(o=>o.referral_discount_type==='referrer_reward').length;
  if(available>reserved)return {type:'referrer_reward',referral_code:String(c.customer_id||'')};
  return null;
}
function applyPhoneReferralDiscount(customer,total,existing){
  if(existing&&existing.referral_discount_type)return {total:Number(total||0),type:existing.referral_discount_type,referral_code:existing.referral_code_used||'',amount:Number(existing.referral_discount_amount||0)};
  const offer=phoneReferralOffer(customer);if(!offer)return {total:Number(total||0),type:'',referral_code:'',amount:0};
  const amount=Number((Math.max(0,Number(total||0))*0.05).toFixed(2));
  return {total:Number((Math.max(0,Number(total||0))-amount).toFixed(2)),type:offer.type,referral_code:offer.referral_code,amount};
}
function processPhoneReferralCompletion(o){
  if(!o||o.referral_reward_processed)return;
  const c=phoneCustomerByName(o.customer);if(!c)return;
  if(o.referral_discount_type==='friend_first_order'){
    c.referral_friend_discount_used=true;
    const ref=phoneCustomerById(o.referral_code_used||c.referred_by_customer_id);
    if(ref&&ref!==c){ref.referral_rewards_available=Math.max(0,Number(ref.referral_rewards_available||0))+1;ref.successful_referrals=Math.max(0,Number(ref.successful_referrals||0))+1;markCustomer(ref);}
    markCustomer(c);o.referral_reward_processed=true;
  }else if(o.referral_discount_type==='referrer_reward'){
    const a=Math.max(0,Number(c.referral_rewards_available||0));if(a>0)c.referral_rewards_available=a-1;c.referral_rewards_used=Math.max(0,Number(c.referral_rewards_used||0))+1;markCustomer(c);o.referral_reward_processed=true;
  }
}
function isDonutOrder(o){return String(o?.product_type||'').toLowerCase()==='donut'||(/donut|bomboloni|ring/i.test(String(o?.item||'')) && !String(o?.recipe||'').trim())}
function isBrownieOrder(o){return String(o?.product_type||'').toLowerCase()==='brownie'||/brownie|blondie/i.test(String(o?.item||''))}
function setDeliveryFields(prefix,needed,charge){
  const sel=document.getElementById(prefix+'DeliveryNeeded');
  const input=document.getElementById(prefix+'DeliveryCharge');
  const wrap=document.getElementById(prefix+'DeliveryChargeWrap');
  if(!sel||!input||!wrap)return;
  sel.value=needed?'yes':'no';
  input.value=Number(charge||0);
  wrap.hidden=!needed;
}
function clearEditMode(){
  S.editingOrderId='';
  document.getElementById('cancelCakeEdit').hidden=true;
  document.getElementById('cancelDonutEdit').hidden=true;
  document.getElementById('saveCakeQuote').textContent='Save Quote';
  document.getElementById('confirmCakeOrder').textContent='Confirm Order';
  document.getElementById('saveDonutQuote').textContent='Save Quote';
  document.getElementById('confirmDonutOrder').textContent='Confirm Order';
}

function prune(){/* Never remove orders from local storage during sync. */}

function activePageId(){return document.querySelector('.page.active')?.id||''}
function orderCartHasUnsavedWork(){
  if(!S.orderCart?.active)return false;
  return !!(S.orderCart.customer_key||S.orderCart.customer||(S.orderCart.items||[]).length||(S.orderCart.extra_packaging||[]).length||S.orderCart.note||Number(S.orderCart.deposit||0)||Number(S.orderCart.delivery_charge||0)||S.orderCart.delivery_needed);
}
function confirmLeaveUnsavedOrder(){
  return !orderCartHasUnsavedWork()||confirm('This New Order has not been saved yet.\n\nLeave it and discard the unsaved order?');
}
function clearOrderCart(){
  S.orderCart={active:false,customer:'',customer_key:'',items:[],date:'',delivery_needed:false,delivery_charge:0,deposit:0};
  storageWrite(KEY,JSON.stringify(S));
}
function go(id,{force=false}={}){
  const from=activePageId();
  const productPages=['cake','cakeReview','donut','brownie'];
  const workflowPages=['orderCart','cake','cakeReview','donut','brownie','customerForm'];
  if(S.orderCart?.active&&!force){
    if(productPages.includes(from)&&id==='home')id='orderCart';
    const leavingWorkflow=workflowPages.includes(from)&&!workflowPages.includes(id);
    if(leavingWorkflow){
      if(!confirmLeaveUnsavedOrder())return;
      clearOrderCart();
    }
  }
  document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));
  const page=document.getElementById(id);if(!page)return;
  page.classList.add('active');window.scrollTo(0,0);renderAll();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){e.preventDefault();go(b.dataset.go)}})
function customerOptions(sel){
  const old=sel.value; sel.innerHTML='<option value="">Select customer</option>';
  [...S.customers].sort((a,b)=>String(a.business_name||a.name||'').localeCompare(String(b.business_name||b.name||''))).forEach(c=>{
    const o=document.createElement('option');
    o.value=c.name;
    const isBusiness=String(c.customer_type||'').toLowerCase()==='business'||!!c.business_name||!!c.abn;
    o.textContent=isBusiness?(c.business_name+(c.contact_person?' — '+c.contact_person:'')):(c.name||'Customer');
    o.dataset.customerId=String(c.customer_id||'');
    o.dataset.phoneSyncId=String(c.phone_sync_id||c.id||'');
    sel.appendChild(o);
  });
  if([...sel.options].some(o=>o.value===old))sel.value=old;
}
function selectedCustomerFromSelect(selectId){
  const sel=document.getElementById(selectId);if(!sel)return null;
  const opt=sel.options[sel.selectedIndex];
  const cid=String(opt?.dataset?.customerId||'').trim();
  const psid=String(opt?.dataset?.phoneSyncId||'').trim();
  if(cid){const c=(S.customers||[]).find(x=>String(x.customer_id||'').trim()===cid);if(c)return c}
  if(psid){const c=(S.customers||[]).find(x=>String(x.phone_sync_id||x.id||'').trim()===psid);if(c)return c}
  const name=String(sel.value||'').trim().toLowerCase();
  const matches=(S.customers||[]).filter(c=>{
    return [c.name,c.contact_person,c.business_name].some(v=>String(v||'').trim().toLowerCase()===name);
  });
  return matches.find(c=>String(c.customer_type||'').toLowerCase()==='business'||c.business_name||c.abn)||matches[0]||null;
}
function customerSnapshot(c){
  if(!c)return {};
  return {
    customer_id:String(c.customer_id||''),
    customer_phone_sync_id:String(c.phone_sync_id||c.id||''),
    customer_business_name:String(c.business_name||''),
    customer_abn:String(c.abn||''),
    customer_contact_person:String(c.contact_person||''),
    customer_email:String(c.email||''),
    customer_phone:String(c.phone||''),
    customer_address:String(c.address||''),
    customer_billing_address:String(c.billing_address||''),
    customer_delivery_address:String(c.delivery_address||''),
    customer_po_reference:String(c.po_reference||''),
    customer_type:String(c.customer_type||((c.business_name||c.abn)?'Business':'Personal'))
  };
}
function recipeOptions(){
  const sel=document.getElementById('cakeRecipe'),old=sel.value;sel.innerHTML='<option value="">Select recipe</option>';
  S.recipes.filter(r=>r.type!=='Add-On').sort((a,b)=>a.name.localeCompare(b.name)).forEach(r=>{let o=document.createElement('option');o.value=r.id;o.textContent=titleItem(r.name);sel.appendChild(o)});if([...sel.options].some(o=>o.value===old))sel.value=old;
}
function packagingOptions(){
  const sel=document.getElementById('cakePackaging'),old=sel.value;sel.innerHTML='<option value="">None</option>';
  S.packaging.forEach(p=>{let o=document.createElement('option');o.value=p.id;o.textContent=`${titleItem(p.name)} (${money(p.total_cost)})`;sel.appendChild(o)});if([...sel.options].some(o=>o.value===old))sel.value=old;
}

function addonRawCostFor(recipe,w,q){
  const main=S.recipes.find(r=>r.id===document.getElementById('cakeRecipe').value);
  const ratio=main&&main.yield_unit&&main.yield_unit!=='g'?Number(w)/Number(main.yield_qty||main.base_weight_g||1):Number(w||500)/Number(recipe?.base_weight_g||500);
  return Number(recipe?.base_cost||0)*ratio*Number(q||1);
}
function adjustedAddonCost(rawCost){
  const raw=Math.max(0,Number(rawCost||0));
  return (raw*1.5)+2;
}
function adjustedPackagingCost(rawCost){
  const raw=Math.max(0,Number(rawCost||0));
  return raw*1.05;
}

function minimumConfirmDeposit(total,cost){
  const t=Math.max(0,Number(total||0));
  if(t<=0)return 0;
  return Math.min(t,Math.ceil(Math.max(t*0.25,Math.max(0,Number(cost||0)))));
}
function getSelectedAddonRows(){
  const w=Number(document.getElementById('cakeWeight').value||500);
  const q=Number(document.getElementById('cakeQty').value||1);
  const recipeRows=(S.cakeDraft.addons||[]).map(id=>{
    const r=S.recipes.find(x=>x.id===id);
    if(!r)return null;
    const rawCost=addonRawCostFor(r,w,q);
    const adjustedCost=adjustedAddonCost(rawCost);
    return {id:r.id,item:r.name,recipe:r.name,item_type:'Add-On',quantity:q,target_weight_g:w,raw_cost:rawCost,base_cost:adjustedCost,cost:adjustedCost,manual:false};
  }).filter(Boolean);
  const custom=(S.cakeDraft.customAddons||[]).map(x=>{
    const rawCost=Math.max(0,Number(x.cost||0));
    const adjustedCost=adjustedAddonCost(rawCost);
    return {id:x.id,item:x.name,item_type:'Add-On',quantity:1,target_weight_g:w,raw_cost:rawCost,base_cost:adjustedCost,cost:adjustedCost,manual:true};
  });
  return [...recipeRows,...custom];
}
function renderAddonChoices(){
  const box=document.getElementById('cakeAddonList'); if(!box)return;
  const w=Number(document.getElementById('cakeWeight').value||500),q=Number(document.getElementById('cakeQty').value||1);
  const addons=S.recipes.filter(r=>r.type==='Add-On').sort((a,b)=>String(a.name).localeCompare(String(b.name)));
  box.innerHTML='';
  if(!addons.length){
    box.innerHTML='<div class="small">No Add-On recipes synced yet. Create them on the laptop with Recipe Type = Add-On, then sync.</div>';
  }else{
    addons.forEach(r=>{
      const selected=(S.cakeDraft.addons||[]).includes(r.id);
      const b=document.createElement('button');b.type='button';b.className='addon-chip'+(selected?' selected':'');
      const raw=addonRawCostFor(r,w,q), adjusted=adjustedAddonCost(raw);
      b.innerHTML=`${titleItem(r.name)}<span class="addon-price">${money(adjusted)} adjusted cost</span>`;
      b.onclick=()=>{
        const set=new Set(S.cakeDraft.addons||[]);
        if(set.has(r.id))set.delete(r.id);else set.add(r.id);
        S.cakeDraft.addons=[...set];storageWrite(KEY,JSON.stringify(S));renderAddonChoices();cakeCalc();
      };
      box.appendChild(b);
    });
  }
  const selectedBox=document.getElementById('selectedAddons');selectedBox.innerHTML='';
  getSelectedAddonRows().forEach(a=>{
    const row=document.createElement('div');row.className='selected-addon-row';
    row.innerHTML=`<div><b>${titleItem(a.item)}</b><div class="small">${a.manual?'Custom Add-On':`${Math.round(a.target_weight_g)}g cake`} • raw ${money(a.raw_cost)} + 50% + $2</div></div><div><b>${money(a.base_cost)}</b> <button class="remove-mini" type="button">×</button></div>`;
    row.querySelector('button').onclick=()=>{
      if(a.manual)S.cakeDraft.customAddons=(S.cakeDraft.customAddons||[]).filter(x=>x.id!==a.id);
      else S.cakeDraft.addons=(S.cakeDraft.addons||[]).filter(id=>id!==a.id);
      storageWrite(KEY,JSON.stringify(S));renderAddonChoices();cakeCalc();
    };
    selectedBox.appendChild(row);
  });
}
function getProfitPct({validate=false}={}){
  const input=document.getElementById('cakeProfitPct');
  const raw=String(input.value||'').trim();

  if(raw===''){
    if(validate){
      alert('Profit percentage cannot be blank. Minimum profit is 80%.');
      input.focus();
    }
    return null;
  }

  const pct=Number(raw);
  if(!Number.isFinite(pct)){
    if(validate){
      alert('Please enter a valid profit percentage.');
      input.focus();
      input.select();
    }
    return null;
  }

  if(pct<80){
    if(validate){
      alert('Minimum profit is 80%. Please enter 80% or more.');
      input.focus();
      input.select();
    }
    return null;
  }

  S.cakeDraft.profitPct=pct;
  storageWrite(KEY,JSON.stringify(S));
  return pct;
}

function roundSellingUp(n){return Math.ceil(Number(n||0));}
function minimumSellingPrice80(totalCost){return roundSellingUp(Number(totalCost||0)*1.8);}

function getDeliveryCharge(prefix){
  const needed=document.getElementById(prefix+'DeliveryNeeded')?.value==='yes';
  if(!needed)return 0;
  return Math.max(0,Number(document.getElementById(prefix+'DeliveryCharge')?.value||0));
}
function updateDeliveryVisibility(prefix){
  const needed=document.getElementById(prefix+'DeliveryNeeded')?.value==='yes';
  const wrap=document.getElementById(prefix+'DeliveryChargeWrap');
  if(wrap)wrap.hidden=!needed;
  if(!needed){
    const input=document.getElementById(prefix+'DeliveryCharge');
    if(input)input.value='0';
  }
}

function resetOrderCart(){
  S.orderCart={active:true,customer:'',customer_key:'',items:[],date:todayIso(),delivery_needed:false,delivery_charge:0,deposit:0};
  storageWrite(KEY,JSON.stringify(S));
}
function orderCartCustomer(){
  const key=String(S.orderCart?.customer_key||'');
  if(key){const c=(S.customers||[]).find(x=>customerKey(x)===key);if(c)return c}
  const name=String(S.orderCart?.customer||'').toLowerCase();
  return (S.customers||[]).find(c=>[c.name,c.business_name,c.contact_person].some(v=>String(v||'').toLowerCase()===name))||null;
}
function startNewOrder(){
  resetOrderCart();
  const sel=document.getElementById('cartCustomer');
  if(sel){sel.innerHTML='<option value="">Select customer</option>';sel.value='';sel.selectedIndex=0;}
  go('orderCart',{force:true});
  const fresh=document.getElementById('cartCustomer');if(fresh){fresh.value='';fresh.selectedIndex=0;}
}
function syncOrderCartCustomerFromUI(){
  const c=selectedCustomerFromSelect('cartCustomer');
  S.orderCart.customer=document.getElementById('cartCustomer')?.value||'';
  S.orderCart.customer_key=c?customerKey(c):'';
  storageWrite(KEY,JSON.stringify(S));
}
function packUnit92(p){return Number(p.total_cost??(Number(p.box_price||0)+Number(p.board_price||0)))||0;}
function setCartPack92(o,rows){
 const old=Number(o.packaging_cost||0),cost=Number(o.cost??o.base_cost??0),raw=rows.reduce((n,r)=>n+Number(r.quantity)*Number(r.unit_cost),0),next=raw*1.05;
 o.packaging_items=rows.map(r=>({...r}));o.packaging_raw_cost=raw;o.packaging_cost=next;o.cost=o.base_cost=Math.max(0,cost-old+next);o.packaging_type=rows.map(r=>r.name+' × '+r.quantity).join(' + ')||'None';
}
function autoCartPack92(o){
 if(Number(o.packaging_cost||0)>0||o.packaging_items?.length||o.packaging_auto_checked)return;
 const kind=String(o.product_type||'').toLowerCase(),label=String(o.item||'').toLowerCase(),n=Number(o.cupcake_pieces_per_box||0)||Number(label.match(/\b(\d+)\s*(?:pcs|pieces)\b/)?.[1]||0);
 const family=kind==='cupcake'||/cup\s*cake/.test(label)?'cupcake':kind==='donut'||/donut|bomboloni/.test(label)?'donut':'';
 if(!n||!family)return;
 const mini=/\bmini\b/.test(label);
 const matches=(S.packaging||[]).filter(p=>{const name=String(p.name||'').toLowerCase().replace(/cup\s+cake/g,'cupcake');return name.includes(family)&&/\bmini\b/.test(name)===mini&&new RegExp('(?:^|\\D)'+n+'(?:\\D|$)').test(name);});
 if(matches.length===1){const p=matches[0];setCartPack92(o,[{id:p.id,name:p.name,quantity:kind==='donut'?1:Number(o.quantity||1),unit_cost:packUnit92(p)}]);o.packaging_auto_checked=true;}
}
function editCartPack92(o){
 const {wrap,card}=seasonalModal('Packaging — '+(o.item||'Item'),'<p class="small">Replace packaging for this item. The selling price stays unchanged.</p><div id="pack92rows"></div><button id="pack92add" class="secondary">+ Add packaging</button><div id="pack92total" class="price-card"></div><button id="pack92save">Apply Packaging</button><button id="pack92cancel" class="secondary">Cancel</button>');
 const rows=(o.packaging_items||[]).map(r=>({...r})),catalog=S.packaging||[];
 const render=()=>{const root=card.querySelector('#pack92rows');root.innerHTML='';
 for(let i=0;i<rows.length;i++){const r=rows[i],d=document.createElement('div');d.className='list-item';
 const sel=document.createElement('select');for(const p of catalog){const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name+' — '+money(packUnit92(p));sel.appendChild(opt);}
 if(!catalog.some(p=>String(p.id)===String(r.id))){const opt=document.createElement('option');opt.value=r.id;opt.textContent=r.name+' (saved)';sel.appendChild(opt);}
 sel.value=r.id;sel.onchange=()=>{const p=catalog.find(x=>String(x.id)===sel.value);if(p){Object.assign(r,{id:p.id,name:p.name,unit_cost:packUnit92(p)});render();}};
 const qty=document.createElement('input');qty.type='number';qty.min='1';qty.step='1';qty.value=r.quantity;qty.onchange=()=>{r.quantity=Math.max(1,Math.round(Number(qty.value)||1));render();};
 const remove=document.createElement('button');remove.textContent='Remove';remove.className='secondary';remove.onclick=()=>{rows.splice(i,1);render();};d.append(sel,qty,remove);root.appendChild(d);}
 card.querySelector('#pack92total').textContent='Packaging including 5%: '+money(rows.reduce((n,r)=>n+r.quantity*r.unit_cost,0)*1.05);};
 card.querySelector('#pack92add').onclick=()=>{if(!catalog.length){alert('No packaging synced from laptop.');return;}const p=catalog[0];rows.push({id:p.id,name:p.name,quantity:1,unit_cost:packUnit92(p)});render();};
 card.querySelector('#pack92cancel').onclick=()=>wrap.remove();
 card.querySelector('#pack92save').onclick=()=>{if(!rows.length&&Number(o.packaging_cost||0)>0&&!confirm('Remove all packaging cost from this item?'))return;setCartPack92(o,rows);o.packaging_auto_checked=true;storageWrite(KEY,JSON.stringify(S));wrap.remove();renderOrderCart();};render();
}
function cartExtraPack93(cart){return (cart.extra_packaging||[]).reduce((n,r)=>n+Number(r.quantity||0)*Number(r.unit_cost||0)*1.05,0);}
function renderCartPackaging93(){
 const cart=S.orderCart, root=document.getElementById('orderCartItems');if(!root)return;
 let panel=document.getElementById('cartPackaging93');
 if(!panel){panel=document.createElement('div');panel.id='cartPackaging93';panel.className='card form';root.closest('.card').after(panel);}
 panel.innerHTML='<div class="detail-section-title">Packaging</div><div class="small">Product packaging already included is shown below. Add extra packaging only if needed.</div>';
 const included=document.createElement('div');
 const items=cart.items||[];
 included.textContent=items.length?'Included packaging: '+money(items.reduce((n,o)=>n+Number(o.packaging_cost||0),0)):'No product packaging yet.';
 panel.appendChild(included);
 for(const o of items){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='Edit '+(o.item||'product')+' packaging';b.onclick=()=>editCartPack92(o);panel.appendChild(b);}
 const catalog=S.packaging||[],rows=cart.extra_packaging||(cart.extra_packaging=[]);
 const persist=()=>{storageWrite(KEY,JSON.stringify(S));renderOrderCart();};
 for(let i=0;i<rows.length;i++){const row=rows[i],div=document.createElement('div');div.className='list-item';
 const label=document.createElement('label');label.textContent='Packaging';const sel=document.createElement('select');
 for(const p of catalog){const opt=document.createElement('option');opt.value=String(p.id);opt.textContent=p.name+' — '+money(packUnit92(p));sel.appendChild(opt);}
 if(!catalog.some(p=>String(p.id)===String(row.id))){const opt=document.createElement('option');opt.value=String(row.id);opt.textContent=row.name+' (saved)';sel.appendChild(opt);}
 sel.value=String(row.id);sel.onchange=()=>{const p=catalog.find(p=>String(p.id)===sel.value);if(p){Object.assign(row,{id:p.id,name:p.name,unit_cost:packUnit92(p)});persist();}};label.appendChild(sel);
 const qlabel=document.createElement('label');qlabel.textContent='Quantity';const qty=document.createElement('input');qty.type='number';qty.min='1';qty.step='1';qty.value=row.quantity;qty.onchange=()=>{row.quantity=Math.max(1,Math.round(Number(qty.value)||1));persist();};qlabel.appendChild(qty);
 const remove=document.createElement('button');remove.type='button';remove.className='secondary';remove.textContent='Remove packaging';remove.onclick=()=>{rows.splice(i,1);persist();};div.append(label,qlabel,remove);panel.appendChild(div);}
 const select=document.createElement('select');const blank=document.createElement('option');blank.value='';blank.textContent='Select packaging';select.appendChild(blank);
 for(const p of catalog){const opt=document.createElement('option');opt.value=String(p.id);opt.textContent=p.name+' — '+money(packUnit92(p));select.appendChild(opt);}panel.appendChild(select);
 select.onchange=()=>{const p=catalog.find(p=>String(p.id)===select.value);if(p){rows.push({id:p.id,name:p.name,quantity:1,unit_cost:packUnit92(p)});persist();}};
 const add=document.createElement('button');add.type='button';add.className='secondary';add.textContent='+ Add another packaging';add.onclick=()=>{if(!catalog.length){alert('Sync packaging from laptop first.');return;}select.focus();if(typeof select.showPicker==='function'){try{select.showPicker();}catch(e){}}};panel.appendChild(add);
 const total=document.createElement('div');total.textContent='Extra packaging (+5%): '+money(cartExtraPack93(cart));panel.appendChild(total);
}
function renderOrderCart(){
  const sel=document.getElementById('cartCustomer');if(!sel)return;
  document.getElementById('cartSaveQuote').textContent=S.orderCart.edit_key?'Update Quotation':'Save Quotation';
  document.getElementById('cartConfirmOrder').textContent=S.orderCart.edit_key?'Update Order':'Confirm Order';
  customerOptions(sel);
  const c=orderCartCustomer();
  if(c){
    const opt=[...sel.options].find(o=>String(o.dataset.phoneSyncId||'')===String(c.phone_sync_id||c.id||'')||String(o.dataset.customerId||'')===String(c.customer_id||''));
    if(opt)sel.value=opt.value; else sel.value=c.name||'';
  }else if(S.orderCart?.customer)sel.value=S.orderCart.customer;
  else {sel.value='';sel.selectedIndex=0;}
  const notes=document.getElementById('cartNotes');if(notes)notes.value=S.orderCart.note||'';
  const date=document.getElementById('cartDate');if(date)date.value=S.orderCart.date||todayIso();
  const needed=document.getElementById('cartDeliveryNeeded');if(needed)needed.value=S.orderCart.delivery_needed?'yes':'no';
  const charge=document.getElementById('cartDeliveryCharge');if(charge)charge.value=Number(S.orderCart.delivery_charge||0);
  const dep=document.getElementById('cartDeposit');if(dep)dep.value=Number(S.orderCart.deposit||0);
  const wrap=document.getElementById('cartDeliveryChargeWrap');if(wrap)wrap.hidden=!S.orderCart.delivery_needed;
  const box=document.getElementById('orderCartItems');if(!box)return;box.innerHTML='';
  const items=S.orderCart.items||[];
  document.getElementById('cartItemCount').textContent=String(items.length);
  if(!items.length)box.innerHTML='<div class="small muted">No items yet. Add a Cake, Cupcake, Donut, Brownie or Seasonal item.</div>';
  items.forEach((o,i)=>{
    const d=document.createElement('div');d.className='list-item';
    d.innerHTML='<div class="list-top"><b>'+escapeHtml(o.item||o.product_type||'Order Item')+'</b><span class="money">'+money(o.price||0)+'</span></div><div class="small">'+escapeHtml(titleItem(o.product_type||''))+' • Cost '+money(o.cost||o.base_cost||0)+'</div><button class="remove-mini" type="button">Remove</button>';
    d.querySelector('button').onclick=()=>{S.orderCart.items.splice(i,1);storageWrite(KEY,JSON.stringify(S));renderOrderCart()};
    const packInfo=document.createElement('div');packInfo.className='small';packInfo.textContent='Packaging: '+(o.packaging_type||'None selected')+' • '+money(o.packaging_cost||0);
    const packButton=document.createElement('button');packButton.type='button';packButton.className='secondary';packButton.textContent='Edit packaging';packButton.onclick=()=>editCartPack92(o);d.append(packInfo,packButton);box.appendChild(d);
  });
  renderCartPackaging93();
  const heading=document.querySelector('#orderCart h1');if(heading)heading.textContent=S.orderCart.edit_key?'Edit Order':'New Order';
  const cost=items.reduce((n,o)=>n+Number(o.cost||o.base_cost||0),0)+cartExtraPack93(S.orderCart);
  const products=items.reduce((n,o)=>n+Number(o.price||0),0);
  const delivery=S.orderCart.delivery_needed?Number(S.orderCart.delivery_charge||0):0;
  const total=products+delivery;
  const profit=total-cost-delivery;
  const totals=document.getElementById('orderCartTotals');
  const packTotal=items.reduce((n,o)=>n+Number(o.packaging_cost||0),0)+cartExtraPack93(S.orderCart);
  if(totals)totals.innerHTML='<div><span>Product Cost (excl. packaging)</span><b>'+money(cost-packTotal)+'</b></div><div><span>Packaging cost (incl. 5%)</span><b>'+money(packTotal)+'</b></div><div><span>Total Cost</span><b>'+money(cost)+'</b></div><div><span>Products</span><b>'+money(products)+'</b></div><div><span>Delivery</span><b>'+money(delivery)+'</b></div><div><span>Customer Total</span><b>'+money(total)+'</b></div><div><span>Estimated Profit</span><b>'+money(profit)+'</b></div>';
}
function setProductCartMode(type,inCart){
  const customerBlock=document.getElementById(type+'CustomerBlock');if(customerBlock)customerBlock.hidden=inCart;
  const orderFields=document.getElementById(type+'OrderFields');if(orderFields)orderFields.hidden=inCart;
  const title=document.getElementById(type+'PageTitle');if(title)title.textContent=inCart?(type==='cake'?'Add Cake to New Order':type==='donut'?'Add Donut to New Order':'Add Brownie to New Order'):(type==='cake'?'Cake Quote':type==='donut'?'Donut Quote':'Brownie Quote');
}

function openCupcakeCartPicker(){
  syncOrderCartCustomerFromUI();
  const cust=orderCartCustomer();if(!cust){alert('Choose the customer first.');return}
  const cupcakeRecipes=(S.recipes||[]).filter(r=>String(r.type||'').toLowerCase()==='cupcake'||String(r.name||'').toLowerCase().includes('cupcake'));
  if(!cupcakeRecipes.length){alert('No cupcake recipe is synced yet. Create or rename a cupcake recipe on the laptop, then sync.');return}
  const {wrap,card}=seasonalModal('Add Cupcakes to New Order',
    '<div class="form mobile-stack">'+
      '<label>Cupcake Recipe<select id="cuRecipe">'+cupcakeRecipes.sort((x,y)=>String(x.name||'').localeCompare(String(y.name||''))).map(r=>'<option value="'+escapeHtml(r.id)+'">'+escapeHtml(r.name||'Cupcake Recipe')+'</option>').join('')+'</select></label>'+
      '<label>Boxes / Quantity<input id="cuQty" type="number" min="1" step="1" value="1"></label>'+
      '<label>Pieces in each box<select id="cuPieces"><option>4</option><option>6</option><option>12</option></select></label>'+
      '<label>Packaging<select id="cuPackaging"><option value="">None</option>'+[...(S.packaging||[])].sort((x,y)=>String(x.name||'').localeCompare(String(y.name||''))).map(p=>'<option value="'+escapeHtml(p.id)+'">'+escapeHtml(p.name||'Packaging')+' — '+money(Number(p.total_cost||0))+'</option>').join('')+'</select></label>'+
      '<label>Profit %<input id="cuProfit" type="number" min="80" step="1" value="80"></label>'+
      '<label>Notes<textarea id="cuNotes" rows="3" placeholder="Flavours, fillings, colours, customer request..."></textarea></label>'+
    '</div>'+
    '<div id="cuSummary" class="price-card" style="margin-top:14px"></div>'+
    '<div class="action-row mobile-actions"><button id="cuAdd">Add Cupcakes to Order</button><button id="cuCancel" class="secondary">Cancel</button></div>'
  );
  const recipe=()=>cupcakeRecipes.find(r=>String(r.id)===String(card.querySelector('#cuRecipe').value));
  const pack=()=>S.packaging.find(p=>String(p.id)===String(card.querySelector('#cuPackaging').value));
  const calc=()=>{
    const r=recipe(),q=Math.max(1,Number(card.querySelector('#cuQty').value||1));
    const pieces=Number(card.querySelector('#cuPieces').value||1),unit=String(r?.yield_unit||'').toLowerCase(),yieldQty=Number(r?.yield_qty||0);const pieceBased=['pcs','pc','piece','pieces','each','unit','units'].includes(unit);const rawRecipe=pieceBased&&yieldQty>0?Number(r.base_cost||0)*q*pieces/yieldQty:Number(r?.base_cost||0)*q;
    const p=pack(),rawPack=Number(p?.total_cost||0)*q,packCost=adjustedPackagingCost(rawPack);
    const cost=rawRecipe+packCost;
    const pct=Math.max(80,Number(card.querySelector('#cuProfit').value||80));
    const price=roundSellingUp(cost*(1+pct/100));
    card.querySelector('#cuSummary').innerHTML='<div><span>Recipe Cost</span><b>'+money(rawRecipe)+'</b></div><div><span>Packaging Cost</span><b>'+money(packCost)+'</b></div><div><span>Total Cost</span><b>'+money(cost)+'</b></div><div><span>Customer Price</span><b>'+money(price)+'</b></div>';
    return {r,q,p,rawPack,packCost,cost,pct,price,rawRecipe};
  };
  ['#cuRecipe','#cuQty','#cuPackaging','#cuProfit'].forEach(sel=>card.querySelector(sel).addEventListener('input',calc));
  card.querySelector('#cuCancel').onclick=()=>wrap.remove();
  card.querySelector('#cuAdd').onclick=()=>{
    const x=calc(),pieces=Math.max(1,Number(card.querySelector('#cuPieces').value||1));
    if(!x.r)return;
    if(!['pcs','pc','piece','pieces','each','unit','units'].includes(String(x.r.yield_unit||'').toLowerCase())||!(Number(x.r.yield_qty)>0)){alert('Set this cupcake recipe to a piece-based yield on the laptop, then sync before costing boxes.');return;}
    const item={
      product_type:'Cupcake',
      item:(x.r.name||'Cupcakes')+' — '+pieces+' pcs'+(x.q>1?' × '+x.q+' boxes':''),
      recipe:x.r.name||'',
      quantity:x.q,
      cupcake_pieces_per_box:pieces,
      base_cost:x.cost,cost:x.cost,
      packaging_type:x.p?.name||'',
      packaging_raw_cost:x.rawPack,
      packaging_items:x.p?[{id:x.p.id,name:x.p.name,quantity:x.q,unit_cost:packUnit92(x.p)}]:[],
      packaging_cost:x.packCost,
      customisation:0,
      delivery_needed:false,delivery_charge:0,deposit:0,
      price:x.price,
      profit_percent:x.pct,
      note:card.querySelector('#cuNotes').value.trim(),
      items:[{id:uid(),item:x.r.name||'Cupcakes',item_type:'Cupcake',quantity:x.q,target_weight_g:0,base_cost:x.rawRecipe,price:x.price}]
    };
    autoCartPack92(item);S.orderCart.items.push(item);storageWrite(KEY,JSON.stringify(S));wrap.remove();renderOrderCart();go('orderCart');
  };
  calc();
}
function prepareCartCalculator(type){
  syncOrderCartCustomerFromUI();
  const c=orderCartCustomer();if(!c){alert('Choose the customer first.');return}
  S.orderCart.active=true;storageWrite(KEY,JSON.stringify(S));
  const name=c.name||c.contact_person||c.business_name||S.orderCart.customer;
  const cartDate=S.orderCart.date||todayIso();
  if(type==='cake'){
    setProductCartMode('cake',true);document.getElementById('cakeCustomer').value=name;document.getElementById('cakeDate').value=cartDate;setDeliveryFields('cake',false,0);document.getElementById('cakeDeposit').value='0';
    document.getElementById('saveCakeQuote').textContent='Add Cake to Order';document.getElementById('confirmCakeOrder').hidden=true;go('cake');
  }else if(type==='donut'){
    setProductCartMode('donut',true);document.getElementById('donutCustomer').value=name;document.getElementById('donutDate').value=cartDate;setDeliveryFields('donut',false,0);document.getElementById('donutDeposit').value='0';
    document.getElementById('saveDonutQuote').textContent='Add Donut to Order';document.getElementById('confirmDonutOrder').hidden=true;go('donut');
  }else if(type==='brownie'){
    setProductCartMode('brownie',true);document.getElementById('brownieCustomer').value=name;document.getElementById('brownieDate').value=cartDate;setDeliveryFields('brownie',false,0);document.getElementById('brownieDeposit').value='0';
    document.getElementById('saveBrownieQuote').textContent='Add Brownie to Order';document.getElementById('confirmBrownieOrder').hidden=true;go('brownie');
  }else if(type==='seasonal'){
    openSeasonalCartPicker();
  }
}
function addBuiltOrderToCart(o,label){
  const copy=JSON.parse(JSON.stringify(o));
  delete copy.order_no;delete copy.quote_no;delete copy.invoice_no;delete copy.phone_sync_id;
  copy.status='Cart Item';copy.workflow_status='';copy.deposit=0;copy.delivery_needed=false;copy.delivery_charge=0;
  copy.item=copy.item||label||copy.product_type||'Order Item';
  autoCartPack92(copy);S.orderCart.items.push(copy);
  storageWrite(KEY,JSON.stringify(S));renderOrderCart();go('orderCart');
}
function finishOrderCart(status){
  syncOrderCartCustomerFromUI();
  const cust=orderCartCustomer();const items=S.orderCart.items||[];
  if(!cust){alert('Choose the customer first.');return}
  if(!items.length){alert('Add at least one item to this order.');return}
  S.orderCart.note=document.getElementById('cartNotes')?.value??S.orderCart.note??'';
  S.orderCart.date=document.getElementById('cartDate').value||todayIso();
  S.orderCart.delivery_needed=document.getElementById('cartDeliveryNeeded').value==='yes';
  S.orderCart.delivery_charge=S.orderCart.delivery_needed?Math.max(0,Number(document.getElementById('cartDeliveryCharge').value||0)):0;
  S.orderCart.deposit=Math.max(0,Number(document.getElementById('cartDeposit').value||0));
  const cost=items.reduce((n,o)=>n+Number(o.cost||o.base_cost||0),0)+cartExtraPack93(S.orderCart);
  const productTotal=items.reduce((n,o)=>n+Number(o.price||0),0);
  const total=productTotal+S.orderCart.delivery_charge;
  const minDep=minimumConfirmDeposit(total,cost);
  if(status==='Confirmed'&&S.orderCart.deposit+0.001<minDep){alert('Minimum payment required: '+money(minDep)+'. Save as a quotation if payment has not been received.');return}
  const editing=S.orderCart.edit_key?findOrder(S.orderCart.edit_key):null;
  if(S.orderCart.edit_key&&(!editing||editing._deleted||editing.local_reconciled_archive||editing.invoice_no||Number(editing.deposit||0)>0||(editing.payments||[]).length||editing.inventory_deducted||['completed','finalised','cancelled'].includes(String(editing.workflow_status||editing.status||'').toLowerCase())||(editing.sync_revision??null)!==S.orderCart.edit_revision||(editing.modified_at||'')!==S.orderCart.edit_modified)){alert('The original order has changed. Cancel this edit and reopen the order. Nothing has been overwritten.');return;}
  if(editing&&String(editing.workflow_status||editing.status||'').toLowerCase()==='confirmed'&&status==='Quotation'){alert('Use Update Order to retain confirmed status.');return;}
  const orderNo=editing?(editing.order_reference||editing.order_no||editing.quote_no):nextSequentialRef('order_no','ORD-',1001),syncId=editing?orderKey(editing):uid(),allLines=[];
  items.forEach((o,idx)=>{
    const section=o.item||o.product_type||('Item '+(idx+1));
    if(Array.isArray(o.items)&&o.items.length)o.items.forEach(x=>allLines.push({...x,id:x.id||uid(),order_section:section,source_product_type:o.product_type||''}));
    else allLines.push({id:uid(),item:section,item_type:o.product_type||'Order Item',quantity:o.quantity||1,price:o.price||0,base_cost:o.cost||o.base_cost||0,order_section:section});
  });
  const snapshot=customerSnapshot(cust);
  const combined={...(editing||{}),...snapshot,phone_sync_id:syncId,order_no:orderNo,quote_no:orderNo,quote_created_date:editing?.quote_created_date||(status==='Quotation'?todayIso():''),confirmed_date:editing?.confirmed_date||(status==='Confirmed'?todayIso():''),customer:cust.name||cust.contact_person||cust.business_name||S.orderCart.customer,item:'Combined Order - '+items.length+' item'+(items.length===1?'':'s'),items:allLines,order_sections:items,quantity:items.reduce((n,o)=>n+Number(o.quantity||1),0),target_weight_g:0,product_type:'Combined',date:S.orderCart.date,base_cost:cost,cost,packaging_type:'Multiple',packaging_items:[...items.flatMap(o=>o.packaging_items||[]),...(S.orderCart.extra_packaging||[])],cart_extra_packaging:JSON.parse(JSON.stringify(S.orderCart.extra_packaging||[])),packaging_cost:items.reduce((n,o)=>n+Number(o.packaging_cost||0),0)+cartExtraPack93(S.orderCart),customisation:items.reduce((n,o)=>n+Number(o.customisation||0),0),delivery_needed:S.orderCart.delivery_needed,delivery_charge:S.orderCart.delivery_charge,price:total,deposit:S.orderCart.deposit,status,minimum_deposit_required:minDep,workflow_status:status==='Confirmed'?'Confirmed':'',note:String(S.orderCart.note||''),created:editing?.created||todayIso(),modified_at:nowIso()};
  if(editing){combined.order_reference=orderNo;backupOrders('before saving combined edit');S.orders[S.orders.indexOf(editing)]=combined;}else S.orders.unshift(combined);markOrder(combined);
  S.orderCart={active:false,customer:'',customer_key:'',items:[],date:'',delivery_needed:false,delivery_charge:0,deposit:0};
  storageWrite(KEY,JSON.stringify(S));save();alert((status==='Quotation'?'Quotation ':'Order ')+orderNo+' saved.');go('orders',{force:true});
}
document.getElementById('newOrderHomeBtn').onclick=startNewOrder;
document.getElementById('cartCustomer').addEventListener('change',syncOrderCartCustomerFromUI);
document.getElementById('cartAddCustomer').onclick=()=>openCustomerForm('orderCart','cartCustomer');
document.getElementById('cartAddCake').onclick=()=>prepareCartCalculator('cake');
document.getElementById('cartAddCupcake').onclick=openCupcakeCartPicker;
document.getElementById('cartAddDonut').onclick=()=>prepareCartCalculator('donut');
document.getElementById('cartAddBrownie').onclick=()=>prepareCartCalculator('brownie');
document.getElementById('cartAddSeasonal').onclick=()=>prepareCartCalculator('seasonal');
document.getElementById('cartDeliveryNeeded').onchange=()=>{S.orderCart.delivery_needed=document.getElementById('cartDeliveryNeeded').value==='yes';document.getElementById('cartDeliveryChargeWrap').hidden=!S.orderCart.delivery_needed;renderOrderCart()};
document.getElementById('cartDeliveryCharge').oninput=()=>{S.orderCart.delivery_charge=Number(document.getElementById('cartDeliveryCharge').value||0);renderOrderCart()};
document.getElementById('cartNotes').oninput=()=>{S.orderCart.note=document.getElementById('cartNotes').value;storageWrite(KEY,JSON.stringify(S));};
document.getElementById('cartDate').onchange=()=>{S.orderCart.date=document.getElementById('cartDate').value;storageWrite(KEY,JSON.stringify(S))};
document.getElementById('cartDeposit').oninput=()=>{S.orderCart.deposit=Number(document.getElementById('cartDeposit').value||0);storageWrite(KEY,JSON.stringify(S))};
document.getElementById('cartSaveQuote').onclick=()=>finishOrderCart('Quotation');
document.getElementById('cartConfirmOrder').onclick=()=>finishOrderCart('Confirmed');
document.getElementById('cartCancel').onclick=()=>{if(confirm('This New Order has not been saved.\n\nDiscard it and go back?')){clearOrderCart();save();go('home',{force:true})}};
function cakePackagingRows(){
  if(Array.isArray(S.cakeDraft.packagingItems))return S.cakeDraft.packagingItems;
  const p=S.packaging.find(x=>String(x.id)===document.getElementById('cakePackaging').value);
  if(!p)return [];
  return [{id:p.id,name:p.name,quantity:1,unit_cost:Number(p.box_price||0)+Number(p.board_price||0)||Number(p.total_cost||0)}];
}
const multiPackBtn=document.createElement('button');multiPackBtn.type='button';multiPackBtn.className='secondary';multiPackBtn.textContent='Multiple packaging';
document.getElementById('cakePackaging').insertAdjacentElement('afterend',multiPackBtn);
const multiPackSummary=document.createElement('div');multiPackSummary.className='small muted';multiPackBtn.insertAdjacentElement('afterend',multiPackSummary);
document.getElementById('cakePackaging').addEventListener('change',()=>{delete S.cakeDraft.packagingItems;cakeCalc();storageWrite(KEY,JSON.stringify(S));});
multiPackBtn.onclick=()=>{
  const rows=cakePackagingRows().map(x=>({...x}));
  const dlg=seasonalModal('Packaging for this product','<label>Packaging<select id="mpType">'+S.packaging.map(p=>'<option value="'+escapeHtml(p.id)+'">'+escapeHtml(p.name)+'</option>').join('')+'</select></label><label>Quantity<input id="mpQty" type="number" min="1" step="1" value="1"></label><button id="mpAdd">Add packaging</button><div id="mpRows"></div><button id="mpSave">Apply</button><button class="secondary" id="mpCancel">Cancel</button>');
  const el=id=>dlg.card.querySelector('#'+id);
  function refresh(){el('mpRows').innerHTML=rows.map((r,i)=>'<div class="action-row"><span>'+escapeHtml(r.name)+' × '+r.quantity+' — '+money(r.quantity*r.unit_cost)+'</span><button data-mp="'+i+'" class="secondary">Remove</button></div>').join('');el('mpRows').querySelectorAll('[data-mp]').forEach(b=>b.onclick=()=>{rows.splice(Number(b.dataset.mp),1);refresh()});}
  el('mpAdd').onclick=()=>{const p=S.packaging.find(x=>String(x.id)===el('mpType').value),q=Number(el('mpQty').value);if(!p||!Number.isInteger(q)||q<1){alert('Choose packaging and a positive whole quantity.');return;}rows.push({id:p.id,name:p.name,quantity:q,unit_cost:Number(p.box_price||0)+Number(p.board_price||0)||Number(p.total_cost||0)});refresh();};
  el('mpSave').onclick=()=>{S.cakeDraft.packagingItems=rows;document.getElementById('cakePackaging').value='';dlg.wrap.remove();cakeCalc();storageWrite(KEY,JSON.stringify(S));};
  el('mpCancel').onclick=()=>dlg.wrap.remove();refresh();
};
function cakeCalc(){
  const r=S.recipes.find(x=>x.id===document.getElementById('cakeRecipe').value);
  const w=Number(document.getElementById('cakeWeight').value||500);
  const q=Number(document.getElementById('cakeQty').value||1);
  const p=S.packaging.find(x=>x.id===document.getElementById('cakePackaging').value);

  const componentPack=Number(p?.box_price||0)+Number(p?.board_price||0);
  const packagingItems=cakePackagingRows();
  const rawPack=packagingItems.reduce((n,x)=>n+Number(x.quantity)*Number(x.unit_cost),0);
  multiPackSummary.textContent=packagingItems.map(x=>x.name+' × '+x.quantity).join(' + ');
  const pack=adjustedPackagingCost(rawPack);
  const customizationCost=Math.max(0,Number(document.getElementById('cakeCustomizationCost').value||0));

  const addonRows=getSelectedAddonRows();
  const addonCost=addonRows.reduce((a,x)=>a+Number(x.base_cost||0),0);

  const rawRecipeCost=r ? Number(r.base_cost||0)*(w/Number(r.base_weight_g||500))*q : 0;
  const recipeCost=rawRecipeCost;
  const cost=recipeCost+addonCost+pack+customizationCost;

  const pct=getProfitPct({validate:false});
  const selling=pct===null ? null : roundSellingUp(cost*(1+pct/100));
  const deliveryCharge=getDeliveryCharge('cake');
  const customerPrice=selling===null ? null : selling+deliveryCharge;

  document.getElementById('cakeCost').textContent=money(cost);
  document.getElementById('cakeAddonTotal').textContent=money(addonCost);
  document.getElementById('cakeSellingPrice').textContent=customerPrice===null?'—':'$'+Number(customerPrice).toFixed(0);

  return {
    cost,selling,customerPrice,deliveryCharge,profitPct:pct,
    rawPack,pack,recipe:r,packaging:p,packagingItems,recipeCost,
    addonRows,addonCost,customizationCost
  };
}

function syncCakeWeightToSelectedRecipe(){
  const recipe=S.recipes.find(x=>x.id===document.getElementById('cakeRecipe').value);
  if(!recipe)return;
  const baseWeight=Math.max(1,Number(recipe.yield_qty||recipe.base_weight_g||500));
  const input=document.getElementById('cakeWeight');const label=input.closest('label');if(label?.firstChild?.nodeType===3)label.firstChild.nodeValue='Size ('+(recipe.yield_unit||'g')+')';
  document.getElementById('cakeWeightPresets').innerHTML=(recipe.yield_unit&&recipe.yield_unit!=='g'?[1,2,4,6,8,12,24,48]:[100,250,500,750,1000,1500,2000]).map(n=>'<option value="'+n+'">').join('');
  document.getElementById('cakeWeight').value=String(Math.round(baseWeight));
  renderAddonChoices();
  cakeCalc();
}

document.getElementById('cakeRecipe').addEventListener('change',syncCakeWeightToSelectedRecipe);

['cakeWeight','cakeQty','cakePackaging','cakeCustomizationCost','cakeDeliveryCharge'].forEach(id=>
  document.getElementById(id).addEventListener('input',()=>{renderAddonChoices();cakeCalc()})
);

document.getElementById('cakeProfitPct').addEventListener('input',()=>{cakeCalc()});
document.getElementById('cakeProfitPct').addEventListener('blur',()=>{
  const pct=getProfitPct({validate:true});
  if(pct!==null)cakeCalc();
});
document.getElementById('cakeDeliveryNeeded').addEventListener('change',()=>{updateDeliveryVisibility('cake');cakeCalc()});

document.getElementById('addCustomAddon').onclick=()=>{
  const name=prompt('Custom add-on description, for example Fresh Flowers or Special Topper');
  if(!name)return;
  const raw=prompt('What is the RAW cost of this add-on to you? The app will add 50% + $2. ($)');
  if(raw===null)return;
  const cost=Number(String(raw).replace('$','').replace(',',''));
  if(!Number.isFinite(cost)||cost<0){alert('Enter a valid cost.');return}
  S.cakeDraft.customAddons=S.cakeDraft.customAddons||[];
  S.cakeDraft.customAddons.push({id:uid(),name:name.trim(),cost});
  storageWrite(KEY,JSON.stringify(S));renderAddonChoices();cakeCalc();
};

function buildCakeReceipt(){
  const customer=document.getElementById('cakeCustomer').value;
  const r=S.recipes.find(x=>x.id===document.getElementById('cakeRecipe').value);
  if(!customer||!r){alert('Choose customer and cake first.');return null}
  const pct=getProfitPct({validate:true});if(pct===null)return null;
  const calc=cakeCalc(),w=Number(document.getElementById('cakeWeight').value||500),q=Number(document.getElementById('cakeQty').value||1);
  const lines=[{name:`${titleItem(r.name)} • ${Math.round(w)}g`,cost:calc.recipeCost,kind:'Cake Cost'}];
  calc.addonRows.forEach(a=>lines.push({
    name:titleItem(a.item),
    cost:Number(a.base_cost||0),
    kind:`Add-On Adjusted Cost • raw ${money(a.raw_cost)} + 50% + $2`
  }));
  if(calc.packaging&&calc.pack>0)lines.push({
    name:titleItem(calc.packaging.name),
    cost:calc.pack,
    kind:`Packaging Adjusted Cost • raw ${money(calc.rawPack)} + 50%`
  });
  if(calc.customizationCost>0)lines.push({name:'Customization / POS',cost:calc.customizationCost,kind:'Same customisation total used on laptop'});
  return {customer,r,calc,w,q,lines,totalCost:calc.cost,selling:calc.selling,customerPrice:calc.customerPrice,deliveryCharge:calc.deliveryCharge,profitPct:100};
}

function renderCakeReview(){
  const data=buildCakeReceipt();if(!data)return false;
  const inCart=!!S.orderCart?.active&&!S.editingOrderId;
  const title=document.getElementById('cakeReviewTitle');if(title)title.textContent=inCart?'Cake Price Summary — New Order':'Price Summary';
  const saveBtn=document.getElementById('saveCakeQuote');if(saveBtn)saveBtn.textContent=inCart?'Add Cake to Order':'Save Quote';
  const confirmBtn=document.getElementById('confirmCakeOrder');if(confirmBtn)confirmBtn.hidden=inCart;
  const dep=document.getElementById('cakeDeposit'),depWrap=document.getElementById('cakeReviewDepositWrap');if(dep&&inCart)dep.value='0';if(depWrap)depWrap.hidden=inCart;
  const deliveryRow=document.getElementById('reviewDeliveryCharge')?.closest('.receipt-line');if(deliveryRow)deliveryRow.hidden=inCart;
  const box=document.getElementById('cakeReceiptLines');box.innerHTML='';
  data.lines.forEach(x=>{
    const row=document.createElement('div');row.className='receipt-line';
    row.innerHTML=`<span>${x.name}<div class="item-sub">${x.kind}</div></span><b>${money(x.cost)}</b>`;
    box.appendChild(row);
  });
  document.getElementById('reviewTotalCost').textContent=money(data.totalCost);
  document.getElementById('reviewProfitPct').textContent=Number(data.profitPct).toFixed(0)+'%';
  document.getElementById('reviewSellingPrice').textContent='$'+Number(data.selling).toFixed(0);
  const finalInput=document.getElementById('cakeFinalPrice');
  if(!finalInput.dataset.manual||!finalInput.value)finalInput.value=Number(data.selling).toFixed(0);
  updateReviewProfit();
  return true;
}

function updateReviewProfit(){
  const calc=cakeCalc();
  const final=Number(document.getElementById('cakeFinalPrice').value||0);
  document.getElementById('reviewProfit').textContent=money(final-Number(calc.cost||0));
}

function validateFinalCustomerPrice(){
  const calc=cakeCalc();
  const input=document.getElementById('cakeFinalPrice');
  const raw=String(input.value||'').trim();
  if(raw==='')return true;

  const final=Number(raw);
  if(!Number.isFinite(final)){
    alert('Please enter a valid final customer price.');
    input.focus();
    input.select();
    return false;
  }

  const minPrice=minimumSellingPrice80(calc.cost)+Number(calc.deliveryCharge||0);
  if(final<minPrice){
    alert(`This price is below the minimum 80% profit level. Minimum customer price for this cake is $${minPrice}.`);
    input.focus();
    input.select();
    return false;
  }
  return true;
}

document.getElementById('cakeFinalPrice').addEventListener('input',e=>{e.target.dataset.manual='1';updateReviewProfit()});
document.getElementById('cakeFinalPrice').addEventListener('blur',()=>{validateFinalCustomerPrice()});
document.getElementById('reviewCakePrice').onclick=()=>{
  const pct=getProfitPct({validate:true});
  if(pct===null)return;
  if(S.orderCart?.active&&!S.editingOrderId){
    const c=orderCartCustomer();
    if(c){
      const name=c.name||c.contact_person||c.business_name||S.orderCart.customer;
      document.getElementById('cakeCustomer').value=name;
    }
    storageWrite(KEY,JSON.stringify(S));
  }
  if(renderCakeReview())go('cakeReview');
};

let customerFormReturn='customers';
let customerFormSelectId='';
let editingCustomerKey='';

function resetCustomerForm(){
  document.getElementById('customerFormTitle').textContent=editingCustomerKey?'Edit Customer':'Add Customer';
  document.getElementById('customerType').value='Personal';
  ['customerName','customerBusinessName','customerABN','customerContactPerson','customerPhone','customerEmail','customerAddress','customerBillingAddress','customerDeliveryAddress','customerPOReference','customerReferral','customerNote'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=''});
  updateCustomerFormType();
}
function updateCustomerFormType(){
  const business=document.getElementById('customerType').value==='Business';
  document.getElementById('personalCustomerFields').hidden=business;
  document.getElementById('businessCustomerFields').hidden=!business;
  document.getElementById('businessAddressFields').hidden=!business;
}
function customerKey(c){return String(c?.phone_sync_id||c?.id||c?.customer_id||'')}
function openCustomerForm(returnPage='customers',selectId='',customerKeyToEdit=''){
  customerFormReturn=returnPage||'customers';
  customerFormSelectId=selectId||'';
  editingCustomerKey=customerKeyToEdit||'';
  resetCustomerForm();
  if(editingCustomerKey){
    const c=(S.customers||[]).find(x=>customerKey(x)===editingCustomerKey);
    if(c){
      document.getElementById('customerFormTitle').textContent='Edit Customer';
      document.getElementById('customerType').value=c.customer_type||((c.business_name||c.abn)?'Business':'Personal');
      updateCustomerFormType();
      document.getElementById('customerName').value=c.name||'';
      document.getElementById('customerBusinessName').value=c.business_name||'';
      document.getElementById('customerABN').value=c.abn||'';
      document.getElementById('customerContactPerson').value=c.contact_person||'';
      document.getElementById('customerPhone').value=c.phone||'';
      document.getElementById('customerEmail').value=c.email||'';
      document.getElementById('customerAddress').value=c.address||'';
      document.getElementById('customerBillingAddress').value=c.billing_address||'';
      document.getElementById('customerDeliveryAddress').value=c.delivery_address||'';
      document.getElementById('customerPOReference').value=c.po_reference||'';
      document.getElementById('customerReferral').value=c.referred_by_customer_id||'';
      document.getElementById('customerNote').value=c.note||'';
    }
  }
  go('customerForm');
}
function cancelCustomerForm(){
  const target=customerFormReturn||'customers';
  customerFormReturn='customers';customerFormSelectId='';editingCustomerKey='';
  go(target);
}
function saveCustomerForm(){
  ensurePhoneCustomerIds();
  const type=document.getElementById('customerType').value;
  const isBusiness=type==='Business';
  const business_name=document.getElementById('customerBusinessName').value.trim();
  const contact_person=document.getElementById('customerContactPerson').value.trim();
  const personalName=document.getElementById('customerName').value.trim();
  if(isBusiness&&!business_name){alert('Enter the business name.');document.getElementById('customerBusinessName').focus();return}
  if(!isBusiness&&!personalName){alert('Enter the customer name.');document.getElementById('customerName').focus();return}
  const name=isBusiness?(contact_person||business_name):personalName;
  const ref=document.getElementById('customerReferral').value.trim().toUpperCase();
  if(ref&&!phoneCustomerById(ref)){alert('Referral Customer ID '+ref+' was not found. Sync with the laptop first or check the code.');return}
  const existing=editingCustomerKey?(S.customers||[]).find(x=>customerKey(x)===editingCustomerKey):null;
  const c={
    ...(existing||{}),
    id:existing?.id||uid(),phone_sync_id:existing?.phone_sync_id||uid(),customer_id:existing?.customer_id||nextPhoneCustomerId(),
    customer_type:type,name,
    business_name:isBusiness?business_name:'',
    abn:isBusiness?document.getElementById('customerABN').value.trim():'',
    contact_person:isBusiness?contact_person:'',
    phone:document.getElementById('customerPhone').value.trim(),
    email:document.getElementById('customerEmail').value.trim(),
    address:document.getElementById('customerAddress').value.trim(),
    billing_address:isBusiness?document.getElementById('customerBillingAddress').value.trim():'',
    delivery_address:isBusiness?document.getElementById('customerDeliveryAddress').value.trim():'',
    po_reference:isBusiness?document.getElementById('customerPOReference').value.trim():'',
    social:existing?.social||'',note:document.getElementById('customerNote').value.trim(),
    referred_by_customer_id:ref,
    referral_friend_discount_used:existing?.referral_friend_discount_used||false,
    referral_rewards_available:Number(existing?.referral_rewards_available||0),
    referral_rewards_used:Number(existing?.referral_rewards_used||0),
    successful_referrals:Number(existing?.successful_referrals||0),
    modified_at:nowIso()
  };
  if(existing){
    const i=S.customers.findIndex(x=>customerKey(x)===editingCustomerKey);
    if(i>=0)S.customers[i]=c;
  }else S.customers.push(c);
  if(existing&&existing.name!==c.name){
    for(const o of S.orders||[]){if(o.customer_id===existing.id||o.customer_phone_sync_id===(existing.phone_sync_id||existing.id)){o.customer=c.name;markOrder(o);}}
  }
  markCustomer(c);
  const target=customerFormReturn||'customers';
  const selectId=customerFormSelectId;
  if(target==='orderCart'&&selectId==='cartCustomer'){
    S.orderCart=S.orderCart||{active:true,customer:'',customer_key:'',items:[],date:todayIso(),delivery_needed:false,delivery_charge:0,deposit:0};
    S.orderCart.active=true;
    S.orderCart.customer=c.name||c.contact_person||c.business_name||'';
    S.orderCart.customer_key=customerKey(c);
  }
  storageWrite(KEY,JSON.stringify(S));
  customerFormReturn='customers';customerFormSelectId='';editingCustomerKey='';
  renderAll();
  if(selectId){const sel=document.getElementById(selectId);if(sel)sel.value=c.name}
  go(target);
}
document.getElementById('customerType').addEventListener('change',updateCustomerFormType);
document.getElementById('saveCustomerForm').onclick=saveCustomerForm;
document.getElementById('cancelCustomerForm').onclick=cancelCustomerForm;
document.getElementById('cancelCustomerFormTop').onclick=cancelCustomerForm;
document.getElementById('addCustomerBtn').onclick=()=>openCustomerForm('customers','');
document.getElementById('cakeAddCustomer').onclick=()=>openCustomerForm('cake','cakeCustomer');
document.getElementById('donutAddCustomer').onclick=()=>openCustomerForm('donut','donutCustomer');
function saveCake(status){
  const customer=document.getElementById('cakeCustomer').value;
  const customerRecord=selectedCustomerFromSelect('cakeCustomer');
  const r=S.recipes.find(x=>x.id===document.getElementById('cakeRecipe').value);
  if(!customer||!r){alert('Choose customer and cake.');return}
  const pct=getProfitPct({validate:true});if(pct===null)return;
  if(!validateFinalCustomerPrice())return;
  const calc=cakeCalc(),w=Number(document.getElementById('cakeWeight').value||500),q=Number(document.getElementById('cakeQty').value||1);
  const existing=S.editingOrderId?findOrder(S.editingOrderId):null;
  let price=Number(document.getElementById('cakeFinalPrice').value||calc.customerPrice);
  const referral=(S.orderCart?.active&&!existing)?{total:price,type:'',amount:0,referral_code:''}:applyPhoneReferralDiscount(customer,price,existing);price=referral.total;
  const dep=Number(document.getElementById('cakeDeposit').value||0);
  const minConfirm=minimumConfirmDeposit(price,calc.cost);
  if(status==='Confirmed' && dep+0.001<minConfirm){
    alert('This quotation cannot be confirmed yet.\n\nMinimum payment required: '+money(minConfirm)+'\n\nThe minimum is the higher of 25% of the order total or the order cost price, rounded up to a whole dollar.\n\nSave it as a Quote if the customer is not ready to pay the advance.');
    return;
  }

  const cakeLine={item:r.name,recipe:r.name,item_type:r.type||'Cake',quantity:q,yield_unit:r.yield_unit||'g',target_yield:w,target_weight_g:w,base_cost:calc.recipeCost,packaging_type:calc.packagingItems.map(x=>x.name+' × '+x.quantity).join(' + '),packaging_items:calc.packagingItems,packaging_cost:calc.rawPack,customisation:0,price:0};
  const addonLines=calc.addonRows.map(a=>({
    item:a.item,recipe:a.recipe||'',recipe_id:a.id||'',item_type:'Add-On',
    quantity:a.quantity||1,target_weight_g:w,raw_cost:Number(a.raw_cost||0),
    base_cost:Number(a.base_cost||0),packaging_type:'None',packaging_cost:0,
    customisation:0,price:0,manual_custom_addon:!!a.manual
  }));

  const receipt=buildCakeReceipt();
  const syncId=existing?orderKey(existing):uid();
  const orderNo=existing?.order_no||nextSequentialRef('order_no','ORD-',1001);
  const quoteNo=orderNo;
  const o={
    ...(existing||{}),...customerSnapshot(customerRecord),phone_sync_id:syncId,quote_no:quoteNo,order_no:orderNo,quote_created_date:status==='Quotation'?(existing?.quote_created_date||todayIso()):(existing?.quote_created_date||''),confirmed_date:status==='Confirmed'?(existing?.confirmed_date||todayIso()):(existing?.confirmed_date||''),customer,item:r.name,recipe:r.name,quantity:q,yield_unit:r.yield_unit||'g',target_yield:w,target_weight_g:w,
    date:document.getElementById('cakeDate').value||todayIso(),
    base_cost:calc.cost,cost:calc.cost,
    packaging_type:calc.packagingItems.map(x=>x.name+' × '+x.quantity).join(' + '),packaging_items:calc.packagingItems,packaging_raw_cost:calc.rawPack,packaging_cost:calc.pack,
    customisation:calc.customizationCost,addon_cost:calc.addonCost,profit_percent:calc.profitPct,
    calculated_selling_price:calc.selling,
    pricing_formula_version:'v345_cost_overhead_referrals',
    delivery_needed:document.getElementById('cakeDeliveryNeeded').value==='yes',
    delivery_charge:calc.deliveryCharge,
    price,deposit:dep,status,minimum_deposit_required:minConfirm,referral_discount_type:referral.type,referral_discount_percent:referral.type?5:0,referral_discount_amount:referral.amount,referral_code_used:referral.referral_code,
    workflow_status:status==='Confirmed'?'Confirmed':(existing?.workflow_status||''),
    note:document.getElementById('cakeNote').value,
    created:existing?.created||todayIso(),modified_at:nowIso(),
    price_breakdown:receipt?.lines||[],items:[cakeLine,...addonLines]
  };
  if(S.orderCart?.active&&!existing){
    addBuiltOrderToCart(o,'Cake');
    S.cakeDraft={addons:[],customAddons:[],profitPct:100};
    document.getElementById('cakeCustomizationCost').value='0';document.getElementById('cakeFinalPrice').dataset.manual='';
    return;
  }
  if(existing){
    const idx=S.orders.findIndex(x=>orderKey(x)===syncId);
    if(idx>=0)S.orders[idx]=o;
  }else S.orders.unshift(o);
  markOrder(o);
  S.cakeDraft={addons:[],customAddons:[],profitPct:100};
  document.getElementById('cakeCustomizationCost').value='0';
  setDeliveryFields('cake',false,0);
  document.getElementById('cakeFinalPrice').dataset.manual='';
  clearEditMode();
  storageWrite(KEY,JSON.stringify(S));renderAddonChoices();save();
  alert(existing?'Order updated on phone.':(status==='Quotation'?'Quote saved on phone.':'Order confirmed and saved on phone.'));
  go('orders');
}
document.getElementById('saveCakeQuote').onclick=()=>saveCake('Quotation');document.getElementById('confirmCakeOrder').onclick=()=>saveCake('Confirmed');
document.getElementById('cancelCakeEdit').onclick=()=>{clearEditMode();S.cakeDraft={addons:[],customAddons:[],profitPct:100};save();go('orders')};
function donutCustomTotal(){return (S.donutDraft?.customItems||[]).reduce((sum,x)=>sum+Math.max(0,Number(x.amount||0)),0)}
function renderDonutCustomItems(){
  const box=document.getElementById('donutCustomItems');if(!box)return;
  const rows=S.donutDraft?.customItems||[];box.innerHTML='';
  if(!rows.length){box.innerHTML='<div class="small">No custom items added.</div>';return}
  rows.forEach(x=>{
    const row=document.createElement('div');row.className='selected-addon-row';
    row.innerHTML=`<div><b>${escapeHtml(x.description||'Custom item')}</b><div class="small">Qty ${Number(x.quantity||1)}</div></div><div><b>${money(x.amount)}</b> <button class="remove-mini" type="button">×</button></div>`;
    row.querySelector('button').onclick=()=>{S.donutDraft.customItems=rows.filter(y=>y.id!==x.id);storageWrite(KEY,JSON.stringify(S));renderDonutCustomItems();donutCalc()};
    box.appendChild(row);
  });
}
function addDonutCustomItem(){
  const description=prompt('Custom item / extra description\nExample: 12 mini bomboloni, special flavour mix, extra gift box');
  if(!description)return;
  const qRaw=prompt('Quantity for this custom line','1');if(qRaw===null)return;
  const quantity=Math.max(1,Number(qRaw||1));if(!Number.isFinite(quantity)){alert('Enter a valid quantity.');return}
  const aRaw=prompt('Customer price to ADD for this line (total $)\nExample: 45.00');if(aRaw===null)return;
  const amount=Number(String(aRaw).replace('$','').replace(',','').trim());
  if(!Number.isFinite(amount)||amount<0){alert('Enter a valid amount.');return}
  S.donutDraft.customItems.push({id:uid(),description:description.trim(),quantity,amount:Number(amount.toFixed(2))});
  storageWrite(KEY,JSON.stringify(S));renderDonutCustomItems();donutCalc();
}
function premiumSinglePrice(kind){
  const key=String(kind||'').replace(/^premium_/,'');
  return Number(S.donut_menu?.premium_single?.[key]||0);
}
function donutMenuNames(){
  return {
    bomboloni:'Bomboloni Assorted',
    ring_glazed:'Original Glazed Ring Donuts',
    ring_cinnamon:'Cinnamon Ring Donuts',
    ring_assorted:'Assorted Topped Ring Donuts',
    premium_assorted:'Premium Assorted Box',
    premium_mango_passion:'Mango-Passion Fruit Premium Donut',
    premium_coffee_caramel:'Coffee Caramel Premium Donut',
    premium_strawberry:'Strawberry Premium Donut',
    premium_blueberry:'Blueberry Premium Donut',
    custom:'Custom Donut Order'
  };
}
function donutAllowedQty(kind){
  if(kind==='bomboloni'||kind==='ring_assorted')return [4,6,8,10];
  if(kind==='ring_glazed'||kind==='ring_cinnamon')return [4,6,8];
  if(kind==='premium_assorted')return [6,8,12];
  if(/^premium_(mango_passion|coffee_caramel|strawberry|blueberry)$/.test(kind))return [1,2,3,4,6,8,10,12,24];
  if(kind==='custom')return [1];
  return [4,6,8];
}
const MIXED_CLASSIC_FLAVOURS=['Custard','Nutella','Cream Cheese','Pistachio','Biscoff'];
const MIXED_PREMIUM={'Mango-Passion Fruit':'premium_mango_passion','Coffee Caramel':'premium_coffee_caramel','Strawberry':'premium_strawberry','Blueberry':'premium_blueberry'};
function mixedDonutPiecePrice(p){
  const group=String(p?.group||'');
  if(group==='bomboloni')return Number(S.donut_menu?.bomboloni?.[4]||0)/4;
  if(group==='ring_glazed')return Number(S.donut_menu?.ring_glazed?.[4]||0)/4;
  if(group==='ring_cinnamon')return Number(S.donut_menu?.ring_cinnamon?.[4]||0)/4;
  if(group==='ring_assorted')return Number(S.donut_menu?.ring_assorted?.[4]||0)/4;
  if(group==='premium')return premiumSinglePrice(p?.premium_key||'');
  return 0;
}
function mixedDonutTotal(){return (S.donutDraft?.mixedPieces||[]).reduce((sum,p)=>sum+mixedDonutPiecePrice(p),0)}
function renderMixedDonutPieces(){
  const box=document.getElementById('mixedDonutPieces');if(!box)return;box.innerHTML='';
  const rows=S.donutDraft?.mixedPieces||[];
  rows.forEach((p,i)=>{const r=document.createElement('div');r.className='selected-addon-row';r.innerHTML='<div><b>'+escapeHtml(p.label||'Donut')+'</b><div class="small">'+money(mixedDonutPiecePrice(p))+' menu rate</div></div><div><button class="remove-mini" type="button">×</button></div>';r.querySelector('button').onclick=()=>{S.donutDraft.mixedPieces.splice(i,1);storageWrite(KEY,JSON.stringify(S));renderMixedDonutPieces();donutCalc()};box.appendChild(r)});
  if(!rows.length)box.innerHTML='<div class="small">No pieces added yet.</div>';
}
function openMixedDonutPieceDialog(){
  const dlg=seasonalModal('Add Donut Piece','<label>Menu Group<select id="mdGroup"><option value="bomboloni">Bomboloni</option><option value="ring_assorted">Ring Donut</option><option value="ring_glazed">Original Glazed Ring</option><option value="ring_cinnamon">Cinnamon Ring</option><option value="premium">Premium Donut</option></select></label><label id="mdClassicWrap">Flavour<select id="mdClassic">'+MIXED_CLASSIC_FLAVOURS.map(x=>'<option>'+escapeHtml(x)+'</option>').join('')+'</select></label><label id="mdPremiumWrap" hidden>Premium Flavour<select id="mdPremium">'+Object.keys(MIXED_PREMIUM).map(x=>'<option>'+escapeHtml(x)+'</option>').join('')+'</select></label><div class="action-row"><button id="mdAdd">Add Piece</button><button id="mdCancel" class="secondary">Cancel</button></div>');
  const wrap=dlg.wrap,card=dlg.card;
  const sync=()=>{const g=card.querySelector('#mdGroup').value;card.querySelector('#mdClassicWrap').hidden=(g==='premium'||g==='ring_glazed'||g==='ring_cinnamon');card.querySelector('#mdPremiumWrap').hidden=g!=='premium'};card.querySelector('#mdGroup').onchange=sync;sync();
  card.querySelector('#mdCancel').onclick=()=>wrap.remove();
  card.querySelector('#mdAdd').onclick=()=>{const g=card.querySelector('#mdGroup').value;let label='',premium_key='';if(g==='premium'){const n=card.querySelector('#mdPremium').value;label=n+' Premium Donut';premium_key=MIXED_PREMIUM[n]}else if(g==='ring_glazed')label='Original Glazed Ring Donut';else if(g==='ring_cinnamon')label='Cinnamon Ring Donut';else{const f=card.querySelector('#mdClassic').value;label=f+(g==='bomboloni'?' Bomboloni':' Ring Donut')}S.donutDraft.mixedPieces.push({id:uid(),group:g,label,premium_key});storageWrite(KEY,JSON.stringify(S));wrap.remove();renderMixedDonutPieces();donutCalc()};
}
function syncDonutQtyOptions(preferred){
  const sel=document.getElementById('donutQty');if(!sel)return;
  const kind=document.getElementById('donutKind')?.value||'none';
  const allowed=[...new Set([4,6,8,9,10,12,...donutAllowedQty(kind)])].sort((a,b)=>a-b);
  const want=String(preferred||sel.value||4);
  sel.innerHTML='';
  allowed.forEach(q=>{const o=document.createElement('option');o.value=String(q);o.textContent=String(q);sel.appendChild(o)});
  const custom=document.createElement('option');custom.value='custom';custom.textContent='Custom quantity';sel.appendChild(custom);
  sel.value=want==='custom'||allowed.includes(Number(want))?want:'4';
  refreshDonutBoxFields();
}
function donutSelectedQty(){
  const sel=document.getElementById('donutQty');
  const raw=sel.value==='custom'?document.getElementById('donutCustomQty').value:sel.value;
  const q=Number(raw);return Number.isSafeInteger(q)&&q>0?q:0;
}
function refreshDonutBoxFields(){
  const kind=document.getElementById('donutKind').value,q=donutSelectedQty();
  const custom=document.getElementById('donutCustomQtyWrap'),price=document.getElementById('donutBoxPriceWrap');
  custom.style.display=document.getElementById('donutQty').value==='custom'?'block':'none';
  const manual=kind!=='none'&&kind!=='custom'&&kind!=='mixed_assorted'&&q>0&&!(donutMenuBasePrice(kind,q)>0);
  price.style.display=manual?'block':'none';
}
function donutCurrentPrice(kind,q){
  const menu=donutMenuBasePrice(kind,q);if(menu>0)return menu;
  const raw=document.getElementById('donutBoxPrice').value.trim(),n=Number(raw);
  return raw&&Number.isFinite(n)&&n>0?Math.round(n*100)/100:0;
}
function donutMenuBasePrice(kind,qty){
  if(/^premium_(mango_passion|coffee_caramel|strawberry|blueberry)$/.test(kind)){
    return premiumSinglePrice(kind)*Number(qty||0);
  }
  return Number(S.donut_menu?.[kind]?.[String(qty)]??S.donut_menu?.[kind]?.[qty]??0);
}
function renderPremiumDonutMenu(){
  const box=document.getElementById('premiumDonutMenu');if(!box)return;
  const p=S.donut_menu||{};
  const single=p.premium_single||{};
  const assorted=p.premium_assorted||{};
  box.innerHTML='<div class="small"><b>Premium pricing</b><br>'+
    'Mango-Passion '+money(single.mango_passion||6.5)+' each • '+
    'Coffee Caramel '+money(single.coffee_caramel||6.5)+' each • '+
    'Strawberry '+money(single.strawberry||6)+' each • '+
    'Blueberry '+money(single.blueberry||6)+' each<br>'+
    'Assorted: 6 '+money(assorted[6]||37)+' • 8 '+money(assorted[8]||48)+' • 12 '+money(assorted[12]||70)+'</div>';
}
document.getElementById('addDonutCustomItem').onclick=addDonutCustomItem;
document.getElementById('addMixedDonutPiece').onclick=openMixedDonutPieceDialog;
document.getElementById('addCurrentDonutBox').onclick=addCurrentDonutBox;

function donutBoxLabel(kind,qty,mixedPieces){
  const names=donutMenuNames();
  if(kind==='mixed_assorted')return 'Mixed Assorted Box - '+mixedPieces.length+' pcs';
  return (names[kind]||'Donut Box')+' - '+qty+' pcs';
}
function currentDonutBox(){
  const kind=document.getElementById('donutKind').value;
  if(!kind||kind==='none'||kind==='custom')return null;
  const qty=donutSelectedQty();
  const mixed=[...(S.donutDraft?.mixedPieces||[])];
  if(kind==='mixed_assorted'){
    if(mixed.length<4)return null;
    return {id:uid(),kind,qty:mixed.length,price:mixedDonutTotal(),label:donutBoxLabel(kind,mixed.length,mixed),mixedPieces:mixed};
  }
  const price=donutCurrentPrice(kind,qty);
  if(!(qty>0)||!(price>0))return null;
  return {id:uid(),kind,qty,price,label:donutBoxLabel(kind,qty,[]),mixedPieces:[]};
}
function renderDonutBoxes(){
  const box=document.getElementById('donutBoxesList');if(!box)return;box.innerHTML='';
  const rows=S.donutDraft?.boxes||[];
  if(!rows.length){box.innerHTML='<div class="small">No saved boxes yet. Build a box above and tap Add Current Box.</div>';return}
  rows.forEach((x,i)=>{
    const d=document.createElement('div');d.className='selected-addon-row';
    d.innerHTML='<div><b>'+escapeHtml(x.label||'Donut Box')+'</b><div class="small">'+money(x.price)+'</div></div><div><button class="remove-mini" type="button">×</button></div>';
    d.querySelector('button').onclick=()=>{S.donutDraft.boxes.splice(i,1);storageWrite(KEY,JSON.stringify(S));renderDonutBoxes();donutCalc()};
    box.appendChild(d);
  });
}
function savedDonutBoxesTotal(){return (S.donutDraft?.boxes||[]).reduce((sum,x)=>sum+Number(x.price||0),0)}
function addCurrentDonutBox(){
  const b=currentDonutBox();
  if(!b){alert('Build a valid donut box first. Mixed assorted boxes need at least 4 pieces.');return}
  S.donutDraft.boxes.push(b);
  S.donutDraft.mixedPieces=[];
  document.getElementById('donutKind').value='none';
  document.getElementById('donutBoxPrice').value='';document.getElementById('donutCustomQty').value='';
  syncDonutQtyOptions(4);
  renderMixedDonutPieces();renderDonutBoxes();storageWrite(KEY,JSON.stringify(S));donutCalc();
}
function donutCalc(){
  const k=document.getElementById('donutKind').value,q=donutSelectedQty();refreshDonutBoxFields();
  const currentBase=(k==='none'||k==='custom')?0:(k==='mixed_assorted'?mixedDonutTotal():donutCurrentPrice(k,q));
  const boxesBase=savedDonutBoxesTotal();
  const base=boxesBase+currentBase;
  const custom=donutCustomTotal();
  const delivery=getDeliveryCharge('donut');
  const total=base+custom+delivery;
  const mixedWrap=document.getElementById('mixedDonutBuilder');if(mixedWrap)mixedWrap.hidden=k!=='mixed_assorted';
  document.getElementById('donutBasePrice').textContent=money(base);
  const ce=document.getElementById('donutCustomTotal');if(ce)ce.textContent=money(custom);
  document.getElementById('donutDeliveryPrice').textContent=money(delivery);
  document.getElementById('donutPrice').textContent=money(total);
  return {base,custom,delivery,total};
}
const donutQtyLabel=document.getElementById('donutQty').closest('label');
donutQtyLabel.insertAdjacentHTML('afterend','<label id="donutCustomQtyWrap" style="display:none">Custom number of donuts<input id="donutCustomQty" type="number" min="1" step="1" inputmode="numeric" placeholder="Enter pieces"></label><label id="donutBoxPriceWrap" style="display:none">Selling price for this box ($)<input id="donutBoxPrice" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="No saved menu price — enter box price"></label>');
document.getElementById('donutKind').addEventListener('change',()=>{document.getElementById('donutBoxPrice').value='';syncDonutQtyOptions();donutCalc()});
document.getElementById('donutQty').addEventListener('change',()=>{document.getElementById('donutBoxPrice').value='';donutCalc()});
document.getElementById('donutCustomQty').addEventListener('input',()=>{document.getElementById('donutBoxPrice').value='';donutCalc()});
document.getElementById('donutBoxPrice').addEventListener('input',donutCalc);
document.getElementById('donutDeliveryCharge').addEventListener('input',donutCalc);
document.getElementById('donutDeliveryNeeded').addEventListener('change',()=>{updateDeliveryVisibility('donut');donutCalc()});
function saveDonut(status){
  const customer=document.getElementById('donutCustomer').value;
  const customerRecord=selectedCustomerFromSelect('donutCustomer');
  if(!customer){alert('Choose customer.');return}
  const kind=document.getElementById('donutKind').value,q=donutSelectedQty();
  const calc=donutCalc(),names=donutMenuNames();
  const customItems=[...(S.donutDraft?.customItems||[])];
  if(kind==='custom'&&!customItems.length){alert('Add at least one Custom Item / Extra for a custom donut quotation.');return}
  const mixedPieces=[...(S.donutDraft?.mixedPieces||[])];
  const savedBoxes=[...(S.donutDraft?.boxes||[])];
  const pendingBox=currentDonutBox();
  if(kind!=='none'&&kind!=='custom'&&!pendingBox){alert('Complete the current box or choose no box before saving. Enter a valid quantity and box price where required.');return;}
  const effectiveBoxes=pendingBox?[...savedBoxes,pendingBox]:savedBoxes;
  if(kind==='mixed_assorted'&&mixedPieces.length>0&&mixedPieces.length<4){alert('Add at least 4 donuts to the mixed assorted box.');return}
  if(!effectiveBoxes.length&&kind!=='custom'){alert('Add at least one donut box.');return}
  const dep=Number(document.getElementById('donutDeposit').value||0);
  const existing=S.editingOrderId?findOrder(S.editingOrderId):null;
  const referral=(S.orderCart?.active&&!existing)?{total:calc.total,type:'',amount:0,referral_code:''}:applyPhoneReferralDiscount(customer,calc.total,existing);
  const finalTotal=referral.total;
  const minConfirm=minimumConfirmDeposit(finalTotal,0);
  if(status==='Confirmed' && dep+0.001<minConfirm){
    alert('This quotation cannot be confirmed yet.\n\nMinimum payment required: '+money(minConfirm)+'\n\nFor this order the minimum is 25% of the total, rounded up to a whole dollar.\n\nSave it as a Quote if the customer is not ready to pay the advance.');
    return;
  }
  const syncId=existing?orderKey(existing):uid();
  const orderNo=existing?.order_no||nextSequentialRef('order_no','ORD-',1001);
  const quoteNo=orderNo;
  const baseItems=effectiveBoxes.map(box=>({
    id:box.id||uid(),item:box.label,item_type:'Donut Menu Item',quantity:Number(box.qty||0),price:Number(box.price||0),base_cost:0,cost:0,
    donut_kind:box.kind,mixed_donut_pieces:box.mixedPieces||[]
  }));
  const customLines=customItems.map(x=>({id:x.id||uid(),item:x.description,item_type:'Custom Item',quantity:Number(x.quantity||1),price:Number(x.amount||0),base_cost:0,cost:0,manual_customer_price:true}));
  const customSummary=customItems.map(x=>x.description).filter(Boolean).slice(0,2).join(' + ');
  const itemSummary=effectiveBoxes.length?('Donut Order - '+effectiveBoxes.length+' box'+(effectiveBoxes.length===1?'':'es')):('Custom Donut Order'+(customSummary?' - '+customSummary:''));
  const totalQty=effectiveBoxes.length?effectiveBoxes.reduce((sum,x)=>sum+Number(x.qty||0),0):customItems.reduce((sum,x)=>sum+Number(x.quantity||1),0);
  const o={
    ...(existing||{}),...customerSnapshot(customerRecord),phone_sync_id:syncId,quote_no:quoteNo,order_no:orderNo,quote_created_date:status==='Quotation'?(existing?.quote_created_date||todayIso()):(existing?.quote_created_date||''),confirmed_date:status==='Confirmed'?(existing?.confirmed_date||todayIso()):(existing?.confirmed_date||''),customer,item:itemSummary,recipe:'',quantity:totalQty,target_weight_g:0,product_type:'Donut',
    date:document.getElementById('donutDate').value||todayIso(),base_cost:0,cost:0,
    packaging_type:'Donut box',packaging_cost:0,customisation:0,
    delivery_needed:document.getElementById('donutDeliveryNeeded').value==='yes',
    delivery_charge:calc.delivery,price:finalTotal,deposit:dep,status,minimum_deposit_required:minConfirm,referral_discount_type:referral.type,referral_discount_percent:referral.type?5:0,referral_discount_amount:referral.amount,referral_code_used:referral.referral_code,
    workflow_status:status==='Confirmed'?'Confirmed':(existing?.workflow_status||''),
    note:document.getElementById('donutFlavours').value,donut_kind:kind,donut_menu_price:calc.base,mixed_donut_pieces:mixedPieces,donut_boxes:effectiveBoxes,
    custom_customer_items:customItems,
    created:existing?.created||todayIso(),modified_at:nowIso(),items:[...baseItems,...customLines]
  };
  if(S.orderCart?.active&&!existing){
    addBuiltOrderToCart(o,'Donut');
    S.donutDraft={customItems:[],mixedPieces:[],boxes:[]};
    return;
  }
  if(existing){
    const idx=S.orders.findIndex(x=>orderKey(x)===syncId);
    if(idx>=0)S.orders[idx]=o;
  }else S.orders.unshift(o);
  markOrder(o);
  S.donutDraft={customItems:[],mixedPieces:[],boxes:[]};
  setDeliveryFields('donut',false,0);clearEditMode();storageWrite(KEY,JSON.stringify(S));renderDonutCustomItems();save();
  alert(existing?'Order updated on phone.':(status==='Quotation'?'Donut quote saved.':'Donut order confirmed.'));
  go('orders');
}
document.getElementById('saveDonutQuote').onclick=()=>saveDonut('Quotation');document.getElementById('confirmDonutOrder').onclick=()=>saveDonut('Confirmed');
document.getElementById('brownieKind').addEventListener('change',brownieCalc);
const brownieCutSelect=document.getElementById('browniePieces');
const brownieTrayLabel=document.createElement('label');brownieTrayLabel.style.display='block';brownieTrayLabel.textContent='Quantity (whole trays)';
const brownieTrayInput=document.createElement('input');brownieTrayInput.id='brownieTrayQty';brownieTrayInput.type='number';brownieTrayInput.min='1';brownieTrayInput.step='1';brownieTrayInput.inputMode='numeric';brownieTrayInput.value='1';
brownieTrayInput.style.cssText='display:block;width:100%;box-sizing:border-box';
brownieTrayLabel.appendChild(brownieTrayInput);brownieCutSelect.closest('label').before(brownieTrayLabel);
brownieTrayInput.addEventListener('input',brownieCalc);
function brownieTrayCount(){const n=Number(brownieTrayInput.value);return Number.isSafeInteger(n)&&n>0?n:null;}
const brownieCustomCutLabel=document.createElement('label');
brownieCustomCutLabel.style.display='none';
brownieCustomCutLabel.textContent='Custom number of pieces';
const brownieCustomCutInput=document.createElement('input');
brownieCustomCutInput.type='number';brownieCustomCutInput.min='1';brownieCustomCutInput.step='1';brownieCustomCutInput.inputMode='numeric';brownieCustomCutInput.placeholder='Enter number of pieces';
brownieCustomCutLabel.appendChild(brownieCustomCutInput);
brownieCutSelect.closest('label').after(brownieCustomCutLabel);
for(const [value,label] of [['16','16'],['custom','Custom quantity']]){
  if(!Array.from(brownieCutSelect.options).some(o=>o.value===value)){const option=document.createElement('option');option.value=value;option.textContent=label;brownieCutSelect.appendChild(option);}
}
const browniePieceSummary=document.createElement('div');browniePieceSummary.className='small';browniePieceSummary.style.marginBottom='12px';brownieCustomCutLabel.after(browniePieceSummary);
brownieCutSelect.addEventListener('change',()=>{brownieCustomCutLabel.style.display=brownieCutSelect.value==='custom'?'block':'none';brownieCalc();});
brownieCustomCutInput.addEventListener('input',brownieCalc);
function brownieCutCount(){
  const raw=brownieCutSelect.value==='custom'?brownieCustomCutInput.value:brownieCutSelect.value;
  const n=Number(raw);return raw.trim()&&Number.isSafeInteger(n)&&n>0?n:null;
}
document.getElementById('brownieDeliveryNeeded').addEventListener('change',function(){updateDeliveryVisibility('brownie');brownieCalc()});
document.getElementById('brownieDeliveryCharge').addEventListener('input',brownieCalc);
document.getElementById('addBrownieCustomItem').onclick=addBrownieCustomItem;
document.getElementById('saveBrownieQuote').onclick=function(){saveBrownie('Quotation')};
document.getElementById('confirmBrownieOrder').onclick=function(){saveBrownie('Confirmed')};
document.getElementById('brownieAddCustomer').onclick=()=>openCustomerForm('brownie','brownieCustomer');

document.getElementById('cancelDonutEdit').onclick=()=>{S.donutDraft={customItems:[],mixedPieces:[],boxes:[]};clearEditMode();save();go('orders')};

const BROWNIE_MENU={classic:{name:'Classic Brownie',price:30},cream_cheese:{name:'Cream Cheese Brownie',price:35},oreo:{name:'Oreo Brownie',price:33},biscoff_blondies:{name:'Biscoff Blondies',price:37},assorted:{name:'Assorted Brownie Box',price:40},custom:{name:'Custom / Other Brownie Order',price:0}};
function brownieCustomTotal(){return ((S.brownieDraft&&S.brownieDraft.customItems)||[]).reduce(function(total,row){return total+Math.max(0,Number(row.amount||0))},0)}
function renderBrownieCustomItems(){
  var box=document.getElementById('brownieCustomItems');if(!box)return;
  var rows=((S.brownieDraft&&S.brownieDraft.customItems)||[]);box.innerHTML='';
  if(!rows.length){box.innerHTML='<div class="small">No custom items added.</div>';return}
  rows.forEach(function(item){
    var row=document.createElement('div');row.className='selected-addon-row';
    row.innerHTML='<div><b>'+escapeHtml(item.description||'Custom item')+'</b><div class="small">Qty '+Number(item.quantity||1)+'</div></div><div><b>'+money(item.amount)+'</b> <button class="remove-mini" type="button">x</button></div>';
    row.querySelector('button').onclick=function(){S.brownieDraft.customItems=rows.filter(function(x){return x.id!==item.id});storageWrite(KEY,JSON.stringify(S));renderBrownieCustomItems();brownieCalc()};
    box.appendChild(row);
  });
}
function addBrownieCustomItem(){
  var description=prompt("Custom brownie item / extra description");if(!description)return;
  var qtyText=prompt("Quantity","1");if(qtyText===null)return;
  var quantity=Math.max(1,Number(qtyText||1));if(!Number.isFinite(quantity)){alert("Enter a valid quantity.");return}
  var priceText=prompt("Customer price to add for this line");if(priceText===null)return;
  var amount=Number(String(priceText).replace("$","").replace(",","").trim());
  if(!Number.isFinite(amount)||amount<0){alert("Enter a valid amount.");return}
  S.brownieDraft.customItems.push({id:uid(),description:description.trim(),quantity:quantity,amount:Number(amount.toFixed(2))});
  storageWrite(KEY,JSON.stringify(S));renderBrownieCustomItems();brownieCalc();
}
function brownieCalc(){
  var kindEl=document.getElementById('brownieKind');var kind=kindEl?kindEl.value:'classic';
  var trays=brownieTrayCount(),pieces=brownieCutCount();browniePieceSummary.textContent=trays&&pieces?'Total pieces: '+(trays*pieces)+' ('+pieces+' per tray)':'Enter valid tray and cutting quantities';var base=Number((BROWNIE_MENU[kind]||{}).price||0)*(trays||0);var extras=brownieCustomTotal();var delivery=getDeliveryCharge('brownie');var total=base+extras+delivery;
  var a=document.getElementById('brownieBasePrice');if(a)a.textContent=money(base);
  var b=document.getElementById('brownieCustomTotal');if(b)b.textContent=money(extras);
  var c=document.getElementById('brownieDeliveryPrice');if(c)c.textContent=money(delivery);
  var d=document.getElementById('browniePrice');if(d)d.textContent=money(total);
  return {kind:kind,base:base,extras:extras,delivery:delivery,total:total,trays:trays};
}
function saveBrownie(status){
  var customer=document.getElementById('brownieCustomer').value;var customerRecord=selectedCustomerFromSelect('brownieCustomer');if(!customer){alert("Choose customer.");return}
  var calc=brownieCalc();var trays=calc.trays;if(!trays){alert('Enter a positive whole number of brownie trays.');return;}var menu=BROWNIE_MENU[calc.kind]||BROWNIE_MENU.custom;var pieces=brownieCutCount();if(pieces===null){alert('Enter a positive whole number of brownie pieces.');return;}var dep=Number(document.getElementById('brownieDeposit').value||0);
  var existing=S.editingOrderId?findOrder(S.editingOrderId):null;var internalCost=existing?Number(existing.cost||0)/Math.max(1,Number(existing.quantity||1)):0;
  if(!(internalCost>0)){
    var costText=prompt("Internal cost price per whole brownie tray. This stays private.","0");if(costText===null)return;
    internalCost=Number(String(costText).replace("$","").replace(",","").trim());if(!Number.isFinite(internalCost)||internalCost<0){alert("Enter a valid cost price.");return}
  }
  internalCost=Math.round(internalCost*trays*100)/100;
  var referral=(S.orderCart&&S.orderCart.active&&!existing)?{total:calc.total,type:'',amount:0,referral_code:''}:applyPhoneReferralDiscount(customer,calc.total,existing);var finalTotal=referral.total;
  var minConfirm=minimumConfirmDeposit(finalTotal,internalCost);
  if(status==='Confirmed'&&dep+0.001<minConfirm){alert("This quotation cannot be confirmed yet. Minimum payment required: "+money(minConfirm)+".");return}
  var syncId=existing?orderKey(existing):uid();
  var orderNo=(existing&&existing.order_no)||nextSequentialRef('order_no','ORD-',1001);
  var quoteNo=orderNo;
  var customItems=((S.brownieDraft&&S.brownieDraft.customItems)||[]).map(function(x){return {id:x.id,item:x.description,item_type:'Custom',quantity:x.quantity,price:x.amount,base_cost:0}});
  var mainLine={item:menu.name+' - Cut into '+pieces+' pcs',item_type:'Brownie',quantity:trays,price:calc.base,base_cost:internalCost,brownie_piece_count:pieces};
  var o=Object.assign({},existing||{},customerSnapshot(customerRecord),{phone_sync_id:syncId,quote_no:quoteNo,order_no:orderNo,quote_created_date:status==='Quotation'?((existing&&existing.quote_created_date)||todayIso()):((existing&&existing.quote_created_date)||''),confirmed_date:status==='Confirmed'?((existing&&existing.confirmed_date)||todayIso()):((existing&&existing.confirmed_date)||''),customer:customer,product_type:'brownie',item:menu.name+' - Cut into '+pieces+' pcs',recipe:'',quantity:trays,target_weight_g:0,brownie_kind:calc.kind,brownie_piece_count:pieces,date:document.getElementById('brownieDate').value||todayIso(),base_cost:internalCost,cost:internalCost,customisation:0,delivery_needed:document.getElementById('brownieDeliveryNeeded').value==='yes',delivery_charge:calc.delivery,price:finalTotal,deposit:dep,status:status,minimum_deposit_required:minConfirm,referral_discount_type:referral.type,referral_discount_percent:referral.type?5:0,referral_discount_amount:referral.amount,referral_code_used:referral.referral_code,workflow_status:status==='Confirmed'?'Confirmed':((existing&&existing.workflow_status)||''),note:document.getElementById('brownieNote').value,created:(existing&&existing.created)||todayIso(),modified_at:nowIso(),items:[mainLine].concat(customItems)});
  if(S.orderCart&&S.orderCart.active&&!existing){addBuiltOrderToCart(o,'Brownie');S.brownieDraft={customItems:[]};brownieTrayInput.value='1';brownieCalc();return}
  if(existing){var idx=S.orders.findIndex(function(x){return orderKey(x)===syncId});if(idx>=0)S.orders[idx]=o}else{S.orders.unshift(o)}
  markOrder(o);S.brownieDraft={customItems:[]};brownieTrayInput.value='1';setDeliveryFields('brownie',false,0);clearEditMode();save();alert(status==='Quotation'?"Brownie quote saved.":"Brownie order confirmed.");go('orders');
}


function openCombineQuotes(){
  const quotes=(S.orders||[]).filter(o=>String(o.status||'').toLowerCase()==='quotation');
  if(!quotes.length){alert('There are no saved quotations to combine yet.');return}
  const customerNames=[...new Set(quotes.map(o=>String(o.customer||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  const dlg=seasonalModal('Combine Quotations','<div class="small">Cake, Donut, Brownie and Seasonal items keep their own costing. Select the customer quotations that belong in one order.</div><label>Customer<select id="cqCustomer">'+customerNames.map(n=>'<option>'+escapeHtml(n)+'</option>').join('')+'</select></label><div id="cqList" class="card"></div><label>Delivery Date<input id="cqDate" type="date" value="'+todayIso()+'"></label><div id="cqTotals" class="price-card"></div><div class="action-row"><button id="cqSave">Combine Into One Quotation</button><button id="cqCancel" class="secondary">Cancel</button></div>');
  const wrap=dlg.wrap,card=dlg.card;
  const selected=new Set();
  const refresh=()=>{
    selected.clear();const name=card.querySelector('#cqCustomer').value;
    const rows=quotes.filter(o=>String(o.customer||'')===name),box=card.querySelector('#cqList');box.innerHTML='';
    rows.forEach(o=>{const id=orderKey(o),d=document.createElement('label');d.className='checkline';d.innerHTML='<input type="checkbox" data-id="'+escapeHtml(id)+'"> <span><b>'+escapeHtml(o.order_no||'Quote')+'</b> — '+escapeHtml(o.item||o.product_type||'Order')+' — '+money(o.price||0)+'</span>';d.querySelector('input').onchange=e=>{if(e.target.checked)selected.add(id);else selected.delete(id);totals()};box.appendChild(d)});
    const dates=rows.map(o=>o.date).filter(Boolean).sort();if(dates.length)card.querySelector('#cqDate').value=dates[0];totals();
  };
  const totals=()=>{const rows=quotes.filter(o=>selected.has(orderKey(o)));const cost=rows.reduce((n,o)=>n+Number(o.cost||o.base_cost||0),0),price=rows.reduce((n,o)=>n+Number(o.price||0),0);card.querySelector('#cqTotals').innerHTML='<div><span>Selected quotes</span><b>'+rows.length+'</b></div><div><span>Total Cost</span><b>'+money(cost)+'</b></div><div><span>Customer Total</span><b>'+money(price)+'</b></div><div><span>Profit</span><b>'+money(price-cost)+'</b></div>'};
  card.querySelector('#cqCustomer').onchange=refresh;card.querySelector('#cqCancel').onclick=()=>wrap.remove();refresh();
  card.querySelector('#cqSave').onclick=()=>{
    const rows=quotes.filter(o=>selected.has(orderKey(o)));if(rows.length<2){alert('Select at least two quotations for the same customer.');return}
    const first=rows[0],customer=first.customer,orderNo=nextSequentialRef('order_no','ORD-',1001),items=[],sourceIds=[];
    let cost=0,price=0,deposit=0,packaging=0,customisation=0,delivery=0;
    rows.forEach(o=>{sourceIds.push(orderKey(o));cost+=Number(o.cost||o.base_cost||0);price+=Number(o.price||0);deposit+=Number(o.deposit||0);packaging+=Number(o.packaging_cost||0);customisation+=Number(o.customisation||0);delivery+=Number(o.delivery_charge||0);if(Array.isArray(o.items)&&o.items.length)o.items.forEach(x=>items.push({...x,id:x.id||uid(),source_order_no:o.order_no||''}));else items.push({id:uid(),item:o.item||'Order Item',item_type:o.product_type||'Order',quantity:o.quantity||1,price:o.price||0,base_cost:o.cost||o.base_cost||0,source_order_no:o.order_no||''})});
    alert('Combining existing quotations is temporarily restricted to the laptop to protect source orders.');return;
    const snapshot={};Object.keys(first).filter(k=>k.startsWith('customer_')).forEach(k=>snapshot[k]=first[k]);
    const combined={...snapshot,phone_sync_id:uid(),order_no:orderNo,quote_no:orderNo,quote_created_date:todayIso(),customer,item:'Combined Order - '+items.length+' item(s)',items,quantity:items.reduce((n,x)=>n+Number(x.quantity||1),0),target_weight_g:0,product_type:'Combined',date:card.querySelector('#cqDate').value||todayIso(),base_cost:cost,cost,packaging_type:'Multiple',packaging_cost:packaging,customisation,delivery_needed:rows.some(o=>o.delivery_needed),delivery_charge:delivery,price,deposit,status:'Quotation',minimum_deposit_required:minimumConfirmDeposit(price,cost),workflow_status:'',note:'Combined from '+rows.map(o=>o.order_no||'quote').join(', '),combined_source_orders:rows.map(o=>o.order_no||''),created:todayIso(),modified_at:nowIso()};
    S.orders.unshift(combined);markOrder(combined);save();wrap.remove();alert('Combined quotation saved as '+orderNo+'.');renderOrders();
  };
}
document.getElementById('combineQuotesBtn').onclick=openCombineQuotes;
function orderSortValue(o,field){
  if(field==='Created')return String(o.created||o.sync_created_at||'');
  if(field==='Delivery')return String(o.date||o.delivery_date||'');
  if(field==='Reference')return String(o.order_reference||o.order_no||'');
  if(field==='Customer')return String(o.customer||'');
  if(field==='Product')return String(o.item||'');
  if(field==='Status')return String(o.workflow_status||o.status||'');
  if(field==='Invoice')return String(o.invoice_no||'');
  return Number(o.price||0);
}
function compareOrders(a,b,field,direction){
  const x=orderSortValue(a,field),y=orderSortValue(b,field);
  const cmp=typeof x==='number'?x-y:x.localeCompare(y,undefined,{numeric:true,sensitivity:'base'});
  return direction*(cmp||String(a.order_reference||a.order_no||'').localeCompare(String(b.order_reference||b.order_no||''),undefined,{numeric:true}));
}
const orderSortControls=document.createElement('div');
orderSortControls.className='action-row';
orderSortControls.innerHTML='<label>Sort by<select id="orderSortField">'+['Created','Delivery','Reference','Customer','Product','Status','Total','Invoice'].map(x=>'<option>'+x+'</option>').join('')+'</select></label><label>Direction<select id="orderSortDirection"><option value="-1">Descending</option><option value="1">Ascending</option></select></label><label><input type="checkbox" id="orderShowHistory"> Show older completed orders</label>';
document.getElementById('orderFilter').insertAdjacentElement('afterend',orderSortControls);
document.getElementById('orderSortField').value=S.orderSortField||'Created';
document.getElementById('orderSortDirection').value=String(S.orderSortDirection||-1);
document.getElementById('orderShowHistory').checked=!!S.orderShowHistory;
for(const id of ['orderSortField','orderSortDirection','orderShowHistory'])document.getElementById(id).onchange=()=>{S.orderSortField=document.getElementById('orderSortField').value;S.orderSortDirection=Number(document.getElementById('orderSortDirection').value);S.orderShowHistory=document.getElementById('orderShowHistory').checked;storageWrite(KEY,JSON.stringify(S));renderOrders();};
function renderOrders(){
  const list=document.getElementById('ordersList');
  const q=(document.getElementById('orderSearch').value||'').toLowerCase();
  const f=document.getElementById('orderFilter').value;
  list.innerHTML='';
  let rows=[...S.orders].sort((a,b)=>compareOrders(a,b,S.orderSortField||'Created',S.orderSortDirection||-1));
  rows=rows.filter(o=>{
    const st=String(o.workflow_status||o.status||'').toLowerCase();
    const active=!['completed','cancelled','finalised'].includes(st);
    if(o.local_reconciled_archive||o._deleted)return false;
    if(!active&&!S.orderShowHistory&&f!=='completed'&&!S.changes.orders[orderKey(o)]){const latest=[o.created,o.date,o.sync_modified_at].map(v=>Date.parse(v||'')).filter(Number.isFinite);if(latest.length&&Math.max(...latest)<Date.now()-30*86400000)return false;}
    if(f==='active'&&!active)return false;
    if(f==='quotation'&&st!=='quotation')return false;
    if(f==='completed'&&!['completed','finalised'].includes(st))return false;
    return `${o.customer} ${o.item} ${o.order_no||''}`.toLowerCase().includes(q);
  });
  if(!rows.length){list.innerHTML='<div class="card muted">No orders found.</div>';return}
  rows.forEach(o=>{
    const d=document.createElement('div');d.className='list-item clickable';
    const delivery=o.delivery_needed?` • Delivery ${money(o.delivery_charge)}`:' • Pickup';
    d.innerHTML=`<div class="list-top"><b>${o.customer||'Customer'}</b><span class="status">${o.workflow_status||o.status||''}</span></div><div>${titleItem(o.item||'Order')}</div><div class="small">${o.date||''} • ${o.order_reference||o.order_no||'Phone order'}${delivery}</div><div class="list-top"><span class="small">${o.note||''}</span><span class="money">${money(o.price)}</span></div>`;
    d.onclick=()=>openOrderDetail(orderKey(o));
    list.appendChild(d);
  });
}
function detailRow(label,value){return `<div class="detail-row"><span>${label}</span><b>${value===undefined||value===null||value===''?'—':value}</b></div>`}
function openOrderDetail(id){
  const o=findOrder(id);if(!o)return;
  S.selectedOrderId=orderKey(o);storageWrite(KEY,JSON.stringify(S));
  const box=document.getElementById('orderDetailContent');
  const remaining=Math.max(0,Number(o.price||0)-Number(o.deposit||0));
  const detailCust=liveCustomerForOrder(o)||customerForOrder(o);
  const detailIsBusiness=String(detailCust?.customer_type||'').toLowerCase()==='business'||!!detailCust?.business_name||!!detailCust?.abn;
  const detailCustomer=detailIsBusiness?(detailCust.business_name||o.customer):(detailCust?.name||o.customer);
  let html=`<div class="card detail-card">${detailRow(detailIsBusiness?'Business':'Customer',detailCustomer)}${detailIsBusiness&&detailCust.abn?detailRow('Customer ABN',detailCust.abn):''}${detailIsBusiness&&(detailCust.contact_person||detailCust.name)?detailRow('Contact Person',detailCust.contact_person||detailCust.name):''}${o.order_no?detailRow('Order / Quotation No.',o.order_no):''}${o.invoice_no?detailRow('Invoice No.',o.invoice_no):''}${detailRow('Item',titleItem(o.item||'Order'))}${detailRow('Status',o.workflow_status||o.status)}${detailRow('Delivery date',o.date)}${detailRow('Weight',Number(o.target_weight_g||0)>0?`${Number(o.target_weight_g)} g`:'—')}${detailRow('Quantity',o.quantity||1)}</div>`;
  if(Array.isArray(o.items)&&o.items.length){
    html+=`<div class="card detail-card"><div class="detail-section-title">Cake / Add-Ons</div>`;
    o.items.forEach(it=>{
      const raw=Number(it.raw_cost||0),cost=Number(it.base_cost||0);
      html+=detailRow(titleItem(it.item||it.recipe||'Item'),raw>0&&Math.abs(raw-cost)>.001?`${money(cost)} (raw ${money(raw)})`:money(cost));
    });
    html+='</div>';
  }
  html+=`<div class="card detail-card"><div class="detail-section-title">Cost & Price</div>${detailRow('Full Cost',money(o.cost||o.base_cost||0))}${Number(o.addon_cost||0)>0?detailRow('Add-On Cost',money(o.addon_cost)):''}${Number(o.packaging_cost||0)>0?detailRow('Packaging Cost',money(o.packaging_cost)):''}${Number(o.customisation||0)>0?detailRow('Customization Cost',money(o.customisation)):''}${Number(o.profit_percent||0)>0?detailRow('Profit %',`${Number(o.profit_percent).toFixed(0)}%`):''}${detailRow('Delivery',o.delivery_needed?`Yes • ${money(o.delivery_charge)}`:'Pickup')}${detailRow('Customer Price',money(o.price))}${detailRow('Deposit',money(o.deposit))}${detailRow('Balance',money(remaining))}</div>`;
  if(o.note)html+=`<div class="card detail-card"><div class="detail-section-title">Notes</div><div>${o.note}</div></div>`;
  const receiptReady=(
    ['completed','finalised'].includes(String(o.workflow_status||o.status||'').toLowerCase()) ||
    String(o.payment_state||'').toLowerCase()==='paid in full'
  ) && Math.max(0,Number(o.price||0)-Number(o.deposit||0))<=0.01;
  box.innerHTML=html;
  if(['quotation','confirmed'].includes(String(o.workflow_status||o.status||'').toLowerCase())&&!o.inventory_deducted){
    const correction=document.createElement('button');correction.className='secondary';correction.style.cssText='width:100%;margin:10px 0';correction.textContent='Correct Deposit / Total Paid';correction.onclick=()=>openDepositCorrection(o);box.appendChild(correction);
  }
  if(remaining>0.005&&!['quotation','cancelled','draft',''].includes(String(o.workflow_status||o.status||'').toLowerCase())){
    const payBtn=document.createElement('button');payBtn.textContent='Add Payment';box.appendChild(payBtn);
    payBtn.onclick=()=>{
      const raw=prompt('Payment received (remaining '+money(remaining)+')',remaining.toFixed(2));
      if(raw===null)return;const amount=Math.round(Number(raw)*100)/100;
      if(!Number.isFinite(amount)||amount<=0||amount>remaining+0.005){alert('Enter a valid payment up to the outstanding balance.');return;}
      const method=prompt('Payment method','PayID');if(method===null)return;
      try{backupOrders('before payment');}catch(e){alert('Recovery backup failed. Payment not applied.');return;}
      o.payments=Array.isArray(o.payments)?o.payments:[];
      o.payments.push({id:uid(),date:todayIso(),amount,method,note:'Customer payment',source:'phone_order_payment'});
      o.deposit=Math.round((Number(o.deposit||0)+amount)*100)/100;
      const left=Math.max(0,Number(o.price||0)-o.deposit);
      o.payment_state=left<=0.005?'Paid in Full':'Partially Paid';
      o.payment_status=left<=0.005?'Paid in Full':money(left)+' Remaining';
      if(left<=0.005)o.full_payment_date=todayIso();
      markOrder(o);save();openOrderDetail(orderKey(o));
    };
  }
  const receiptBtn=document.getElementById('orderReceiptBtn');
  if(receiptBtn){
    const eligible=!['quotation','cancelled','draft',''].includes(String(o.workflow_status||o.status||'').toLowerCase());
    receiptBtn.hidden=!eligible;
    receiptBtn.disabled=!eligible;
    receiptBtn.textContent=o.invoice_no?(remaining>0.01?'View Due Invoice':'View Final Invoice'):'Request Invoice';
    receiptBtn.onclick=eligible?(()=>{if(o.invoice_no){openPosReceipt(o);return;}if(confirm('Request an invoice from the laptop? Sync to receive the official number.')){o.invoice_requested=true;markOrder(o);save();alert('Invoice request queued. Sync with laptop.');}}):null;
  }
  const quoteBtn=document.getElementById('orderQuoteBtn');
  if(quoteBtn){
    const quoteReady=String(o.status||'').toLowerCase()==='quotation'||!!o.quote_no;
    quoteBtn.hidden=!quoteReady;
    quoteBtn.disabled=!quoteReady;
    quoteBtn.onclick=quoteReady?(()=>openQuotation(o)):null;
  }
  const confirmQuoteBtn=document.getElementById('confirmQuoteBtn');
  if(confirmQuoteBtn){
    const canConfirm=String(o.status||'').toLowerCase()==='quotation'&&!['confirmed','completed','finalised'].includes(String(o.workflow_status||'').toLowerCase());
    confirmQuoteBtn.hidden=!canConfirm;
    confirmQuoteBtn.disabled=!canConfirm;
    confirmQuoteBtn.onclick=canConfirm?(()=>confirmQuotationFromDetail(o)):null;
  }
  const refreshInvoiceCustomerBtn=document.getElementById('refreshInvoiceCustomerBtn');
  if(refreshInvoiceCustomerBtn){
    refreshInvoiceCustomerBtn.hidden=!o.invoice_no;
    refreshInvoiceCustomerBtn.disabled=!o.invoice_no;
    refreshInvoiceCustomerBtn.onclick=o.invoice_no?(()=>refreshInvoiceCustomerDetails(o)):null;
  }
  const receiptHelp=document.getElementById('orderReceiptHelp');
  if(receiptHelp)receiptHelp.hidden=!receiptReady;
  const completeBtn=document.getElementById('completeOrderBtn');
  const finalStatus=String(o.workflow_status||o.status||'').toLowerCase();
  const completed=['completed','finalised','cancelled'].includes(finalStatus);
  if(completeBtn){
    completeBtn.hidden=finalStatus==='cancelled';
    completeBtn.disabled=completed;
    completeBtn.classList.toggle('completed',completed);
    completeBtn.textContent=finalStatus==='cancelled'?'Order Cancelled':(completed?'✓ Order Completed':'✓ Complete Order');
  }
  go('orderDetail');
}

function openDepositCorrection(o){
  const key=orderKey(o),revision=o.modified_at||'',base=o.sync_revision;
  const {wrap,card}=seasonalModal('Correct Deposit / Total Paid','<p class="small">Enter the actual total received so far, not another payment. The original payment history is retained. This does not transfer or refund money. Requires laptop V438.</p><div class="price-card"><div><span>Current recorded total</span><b>'+money(o.deposit||0)+'</b></div><div><span>Order total</span><b>'+money(o.price||0)+'</b></div></div><label style="margin-top:14px">Correct total paid ($)<input id="dcAmount" type="number" min="0" step="0.01" inputmode="decimal" value="'+Number(o.deposit||0).toFixed(2)+'"></label><label>Reason for correction<textarea id="dcReason" rows="2" placeholder="e.g. Deposit entered incorrectly"></textarea></label><div id="dcPreview" class="price-card"></div><p id="dcError" style="color:#a01644" role="alert"></p><button id="dcSave" style="width:100%;margin-bottom:10px">Save correction</button><button id="dcCancel" class="secondary" style="width:100%">Cancel</button>');
  const amount=card.querySelector('#dcAmount'),reason=card.querySelector('#dcReason'),saveBtn=card.querySelector('#dcSave'),error=card.querySelector('#dcError');
  const old=Math.round(Number(o.deposit||0)*100),total=Math.round(Number(o.price||0)*100);
  const pending=!!S.changes.orders[key],verified=Number.isInteger(base)&&base>0&&!pending;
  let busy=false;
  function value(){const n=Number(amount.value);return amount.value.trim()&&Number.isFinite(n)&&Math.abs(n*100-Math.round(n*100))<0.00001?Math.round(n*100):null;}
  function refresh(){const n=value(),valid=n!==null&&n>=0&&n<=total;
    card.querySelector('#dcPreview').textContent=valid?'New balance: '+money((total-n)/100)+' • Adjustment: '+money((n-old)/100):'Enter a valid amount.';
    error.textContent=!verified?'Sync this order successfully first. Pending or conflicting edits must be resolved before correcting payments.':'';
    saveBtn.disabled=busy||!verified||!valid||n===old||!reason.value.trim();
  }
  amount.oninput=reason.oninput=refresh;
  card.querySelector('#dcCancel').onclick=()=>wrap.remove();
  saveBtn.onclick=()=>{
    const n=value();if(busy||!verified||n===null||n<0||n>total||n===old||!reason.value.trim())return;
    const current=findOrder(key);
    if(current!==o||S.changes.orders[key]||o.sync_revision!==base||(o.modified_at||'')!==revision){error.textContent='Order changed. Close and reopen after sync.';saveBtn.disabled=true;return;}
    busy=true;refresh();
    try{
      backupOrders('before deposit correction');
      o.payments=Array.isArray(o.payments)?o.payments:[];
      o.payments.push({id:uid(),date:todayIso(),amount:(n-old)/100,method:'Correction',note:reason.value.trim(),source:'deposit_correction',previous_deposit:old/100,corrected_deposit:n/100});
      o.deposit=n/100;const left=(total-n)/100;
      o.payment_state=left<=0.005?'Paid in Full':n>0?'Partially Paid':'Unpaid';
      o.payment_status=left<=0.005?'Paid in Full':money(left)+' Remaining';
      if(left<=0.005)o.full_payment_date=todayIso();else delete o.full_payment_date;
      markOrder(o);save();wrap.remove();openOrderDetail(key);
    }catch(e){error.textContent='Correction could not finish: '+e.message+'. Check the order before retrying.';saveBtn.disabled=true;}
  };
  refresh();
}
function confirmQuotationFromDetail(o){
  if(!o)return;
  const key=orderKey(o),revision=o.modified_at||'',totalCents=Math.round(Number(o.price||0)*100),paidCents=Math.round(Math.max(0,Number(o.deposit||0))*100);
  const minRequired=minimumConfirmDeposit(totalCents/100,Number(o.cost||o.base_cost||0));
  const needed=Math.max(0,Math.round(minRequired*100)-paidCents);
  const remaining=Math.max(0,totalCents-paidCents);
  const {wrap,card}=seasonalModal('Record Payment & Confirm Order',
    '<div class="price-card"><div><span>Order total</span><b>'+money(totalCents/100)+'</b></div><div><span>Already paid</span><b>'+money(paidCents/100)+'</b></div><div><span>Suggested additional deposit</span><b>'+money(needed/100)+'</b></div></div>'+
    '<label style="margin-top:16px">Payment received now ($)<input id="confirmPayAmount" type="number" inputmode="decimal" min="0" max="'+(remaining/100).toFixed(2)+'" step="0.01" placeholder="Enter actual amount"></label>'+
    '<label>Payment method<select id="confirmPayMethod"><option>Bank Transfer</option><option>PayID</option><option>Cash</option><option>Card</option><option>Other</option></select></label>'+
    '<div class="price-card" style="margin:12px 0"><div><span>Balance after payment</span><b id="confirmPayBalance">'+money(remaining/100)+'</b></div></div>'+
    '<div id="confirmPayWarning" style="display:none;background:#fff4df;color:#704800;padding:12px;border-radius:12px;margin:12px 0"></div>'+
    '<div id="confirmPayError" role="alert" style="color:#a01644;margin:8px 0"></div>'+
    '<button id="confirmPaySubmit" type="button" style="width:100%;margin-bottom:10px" disabled>Confirm Order</button><button id="confirmPayCancel" class="secondary" type="button" style="width:100%">Cancel</button>');
  const input=card.querySelector('#confirmPayAmount'),method=card.querySelector('#confirmPayMethod'),submit=card.querySelector('#confirmPaySubmit'),warning=card.querySelector('#confirmPayWarning'),error=card.querySelector('#confirmPayError');
  let busy=false;
  function amountCents(){
    const raw=input.value.trim(),n=Number(raw);
    if(!raw||!Number.isFinite(n)||n<0||Math.abs(n*100-Math.round(n*100))>0.00001)return null;
    const cents=Math.round(n*100);return cents<=remaining?cents:null;
  }
  function refresh(){
    const cents=amountCents(),valid=cents!==null,short=valid&&cents<needed;
    card.querySelector('#confirmPayBalance').textContent=money((remaining-(valid?cents:0))/100);
    warning.style.display=short?'block':'none';
    warning.textContent=short?'Payment is '+money((needed-cents)/100)+' below the suggested deposit. You may still confirm this order; the unpaid balance will remain due.':'';
    error.textContent=!valid&&input.value.trim()?'Enter a valid amount between $0.00 and '+money(remaining/100)+'.':'';
    method.disabled=valid&&cents===0;
    submit.textContent=short?'Confirm With Lower Deposit':'Confirm Order';
    submit.disabled=busy||!valid;
  }
  input.addEventListener('input',refresh);
  card.querySelector('#confirmPayCancel').onclick=()=>wrap.remove();
  submit.onclick=()=>{
    const cents=amountCents();if(busy||cents===null)return;
    const current=findOrder(key);
    if(!current||current!==o||(current.modified_at||'')!==revision||String(current.workflow_status||current.status||'').toLowerCase()!=='quotation'){
      error.textContent='This order has changed. Close and reopen it before recording payment.';submit.disabled=true;return;
    }
    busy=true;refresh();
    try{
      backupOrders('before confirming quotation');
      ensureQuotationNumber(o);
      o.deposit=(paidCents+cents)/100;
      o.payments=Array.isArray(o.payments)?o.payments:[];
      if(cents>0)o.payments.push({id:uid(),date:todayIso(),amount:cents/100,method:method.value,note:'Recorded on phone when quotation confirmed'});
      if(cents<needed){o.deposit_override=true;o.deposit_override_at=nowIso();o.deposit_override_required=minRequired;}
      o.status='Confirmed';o.workflow_status='Confirmed';o.confirmed_date=o.confirmed_date||todayIso();
      o.modified_at=nowIso();markOrder(o);save();
      wrap.remove();openOrderDetail(orderKey(o));
    }catch(e){error.textContent='Could not finish saving: '+e.message+'. Check the order before retrying.';submit.disabled=true;}
  };
  refresh();
}
function liveCustomerForOrder(o){
  const rows=S.customers||[];
  const cid=String(o?.customer_id||'').trim();
  if(cid){const c=rows.find(x=>String(x.customer_id||'').trim()===cid);if(c)return c}
  const psid=String(o?.customer_phone_sync_id||'').trim();
  if(psid){const c=rows.find(x=>String(x.phone_sync_id||x.id||'').trim()===psid);if(c)return c}
  const target=String(o?.customer||'').trim().toLowerCase();
  const matches=rows.filter(c=>[c.name,c.contact_person,c.business_name].some(v=>String(v||'').trim().toLowerCase()===target));
  return matches.find(c=>String(c.customer_type||'').toLowerCase()==='business'||c.business_name||c.abn)||matches[0]||null;
}
function customerForOrder(o){
  if(o?.invoice_no&&(o.customer_business_name||o.customer_abn||o.customer_email||o.customer_contact_person||o.customer_type)){
    return {
      customer_type:o.customer_type||((o.customer_business_name||o.customer_abn)?'Business':'Personal'),
      business_name:o.customer_business_name||'',
      abn:o.customer_abn||'',
      contact_person:o.customer_contact_person||'',
      name:o.customer_contact_person||o.customer||'',
      email:o.customer_email||'',
      phone:o.customer_phone||'',
      address:o.customer_address||'',
      billing_address:o.customer_billing_address||'',
      delivery_address:o.customer_delivery_address||'',
      po_reference:o.customer_po_reference||'',
      customer_id:o.customer_id||''
    };
  }
  const rows=S.customers||[];
  const cid=String(o?.customer_id||'').trim();
  if(cid){const c=rows.find(x=>String(x.customer_id||'').trim()===cid);if(c)return c}
  const psid=String(o?.customer_phone_sync_id||'').trim();
  if(psid){const c=rows.find(x=>String(x.phone_sync_id||x.id||'').trim()===psid);if(c)return c}
  const target=String(o?.customer||'').trim().toLowerCase();
  const matches=rows.filter(c=>[c.name,c.contact_person,c.business_name].some(v=>String(v||'').trim().toLowerCase()===target));
  const business=matches.find(c=>String(c.customer_type||'').toLowerCase()==='business'||c.business_name||c.abn);
  if(business)return business;
  if(matches[0])return matches[0];
  if(o&&(o.customer_business_name||o.customer_abn||o.customer_email)){
    return {
      customer_type:o.customer_type||'Business',
      business_name:o.customer_business_name||'',
      abn:o.customer_abn||'',
      contact_person:o.customer_contact_person||o.customer||'',
      name:o.customer_contact_person||o.customer||'',
      email:o.customer_email||'',
      phone:o.customer_phone||'',
      address:o.customer_address||'',
      billing_address:o.customer_billing_address||'',
      delivery_address:o.customer_delivery_address||'',
      po_reference:o.customer_po_reference||''
    };
  }
  return {};
}
function openInvoiceCustomerPicker(o){
  if(!o||!o.invoice_no)return;
  const old=document.getElementById('invoiceCustomerPickerOverlay');
  if(old)old.remove();

  const wrap=document.createElement('div');
  wrap.id='invoiceCustomerPickerOverlay';
  wrap.style.cssText='position:fixed;inset:0;z-index:25000;background:rgba(25,15,20,.72);padding:14px;overflow:auto;display:flex;align-items:flex-start;justify-content:center';

  const card=document.createElement('div');
  card.style.cssText='background:white;border-radius:20px;padding:18px;width:min(430px,100%);margin:40px auto';

  const rows=[...(S.customers||[])].sort((x,y)=>String(x.business_name||x.name||'').localeCompare(String(y.business_name||y.name||'')));
  const currentId=String(o.customer_id||'').trim();

  const options=rows.map(c=>{
    const isBusiness=String(c.customer_type||'').toLowerCase()==='business'||!!c.business_name||!!c.abn;
    const label=isBusiness
      ? (c.business_name||c.name||'Business Customer')+(c.contact_person?' — '+c.contact_person:'')+(c.abn?' — ABN '+c.abn:'')
      : (c.name||'Customer');
    return '<option value="'+escapeHtml(customerKey(c))+'"'+(String(c.customer_id||'').trim()===currentId?' selected':'')+'>'+escapeHtml(label)+'</option>';
  }).join('');

  card.innerHTML=
    '<div style="font-size:22px;font-weight:900;margin-bottom:14px">Change Invoice Customer</div>'+
    '<div class="small" style="margin-bottom:12px">Invoice '+escapeHtml(o.invoice_no)+' • Order '+escapeHtml(o.order_no||'')+'</div>'+
    '<label>Choose Customer<select id="invoiceCustomerSelect">'+options+'</select></label>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:16px">'+
      '<button id="applyInvoiceCustomer">Apply to Invoice</button>'+
      '<button id="cancelInvoiceCustomer" class="secondary">Cancel</button>'+
    '</div>';

  wrap.appendChild(card);
  document.body.appendChild(wrap);

  document.getElementById('cancelInvoiceCustomer').onclick=()=>wrap.remove();
  document.getElementById('applyInvoiceCustomer').onclick=()=>{
    const key=document.getElementById('invoiceCustomerSelect').value;
    const c=(S.customers||[]).find(x=>customerKey(x)===key);
    if(!c){alert('Choose a customer.');return}

    Object.assign(o,customerSnapshot(c));
    o.customer=c.name||c.contact_person||c.business_name||o.customer;
    o.invoice_customer_refreshed_at=nowIso();
    o.modified_at=nowIso();
    markOrder(o);
    storageWrite(KEY,JSON.stringify(S));
    save();
    wrap.remove();
    alert('Invoice customer changed to '+(c.business_name||c.name||'customer')+'.');
    openOrderDetail(orderKey(o));
  };
}
function refreshInvoiceCustomerDetails(o){
  openInvoiceCustomerPicker(o);
}
function receiptRef(o){
  return ensureInvoiceNumber(o);
}
function latestPaymentMethods(o){
  const methods=[...new Set((o.payments||[]).map(p=>String(p.method||'').trim()).filter(Boolean))];
  return methods.length?methods.join(' + '):'Not recorded';
}
function canvasRoundedRect(ctx,x,y,w,h,r){
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
}
function loadReceiptLogo(){
  return new Promise(resolve=>{
    const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>resolve(null);img.src='sugar-canvas-logo.png?v=25';
  });
}
function loadFacebookReviewQr(){
  return new Promise(resolve=>{
    const img=new Image();
    img.onload=()=>resolve(img);
    img.onerror=()=>resolve(null);
    img.src='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAXIAAAFyAQAAAADAX2ykAAACeklEQVR4nO2bQW7jMAxFH0fay0AP0KPIN8iZ5khzA/soPUABaRlABmchyXUbFEFn0jQCqIUTRW9BgCD1STOifGWtv76Eg/HGG2+88cYb/xkvbXlkzh7WCVhFRObcz+Y72mP8rXhfP+ICkJ/qTgggMT0VyK603+5ij/Hfw+cWofp72kQXNnljRMTf2x7jb8P7D3sBVwQ8rM/l/vYY/728LuEsqgmI6RjEP2SP8f/H9/gNCuS2kbad6vbYAnk0+42/slRVdwc6JaYPj34WVVWXR7Pf+CtL36/Db8vlqfl3TF7mLMIqIqrJqczZI3NQhVoOb1b/jsnX+1eheIkKrKdzV1VZ0HVGiAm1+ndIvvpX4p+JKqjii0ehoOSnAuHVQ566yHo0+42/suqtG1UVQkGXUPpBcqqqpUor01dD8j0/5wnIvrYmFTYvhLMoOGUVVyx+h+R7fRT2CMVV6dxOU3tY/A7Mq740/QzhLLX0JRRkhvq4qz3G34rf+8+usJ5evYBHCAXisgGheAjFW34ekj/k55aaa6YuLSsTuvCy/saIfO9QJZp0rtdsKFU/V08vO2f+HYx/Vx/RCqJDVUT3tPl3SP7QYW4iukZt7z8vODX/jsv3vBvahasLrnka3OHFkvl3SP7i/VFM3cl7JFfQ6t8R+dZ/bjtXIBQvhASwCXsT2uqjkfnYRTSreFTraE5rcvyAPcbfiOctKxPTXv8mqN+gH9j9OyJ/OT8ZNq/kNgSt6ykh63NB6oj0o9lv/D/wIpPTOj8Z0yaqLzb/PCh/6G/UMrdK5zc5re2dsOXnIfmL+cm91m2jk2Gvjs2/A/Ji/+823njjjTfe+LvzfwFgRgKiarxjsQAAAABJRU5ErkJggg==';
  });
}
async function buildPosReceiptCanvas(o){
  const width=720, height=Math.max(1500, 1250+(customerDocumentLines(o).length+2)*100);
  const c=document.createElement('canvas');c.width=width;c.height=height;
  const x=c.getContext('2d');x.fillStyle='#ffffff';x.fillRect(0,0,width,height);
  const b=S.business||{}, cust=customerForOrder(o);
  const total=Number(o.price||0), paid=Number(o.deposit||0), balance=Math.max(0,total-paid);
  const delivery=Math.max(0,Number(o.delivery_charge||0));
  const goodsTotal=Math.max(0,total-delivery);
  const qty=Math.max(1,Number(o.quantity||1));
  const receiptNo=receiptRef(o);
  const orderNo=String(o.order_reference||o.order_no||o.quote_no||'').trim();
  const issueDate=todayIso();
  const saleDate=o.completed_date||o.full_payment_date||o.date||issueDate;

  x.fillStyle='#38232d';x.textAlign='center';
  const logo=await loadReceiptLogo();
  if(logo){
    const max=110,scale=Math.min(max/logo.width,max/logo.height);
    x.drawImage(logo,(width-logo.width*scale)/2,30,logo.width*scale,logo.height*scale);
  }
  let y=logo?160:58;
  x.font='bold 34px Arial';x.fillText(b.name||'Sugar Canvas AU',width/2,y);y+=32;
  x.font='18px Arial';x.fillStyle='#6f5963';
  x.fillText('ABN '+(b.abn||'Not synced'),width/2,y);y+=26
  const contact=[b.email,b.phone].filter(Boolean).join('  •  ');
  if(contact){x.fillText(contact,width/2,y);y+=24}
  x.fillText('Darwin City, Northern Territory',width/2,y);y+=24;
  x.font='bold 21px Arial';x.fillStyle='#38232d';x.fillText(balance>0.01?'DUE INVOICE':'FINAL INVOICE',width/2,y+10);y+=48;

  x.strokeStyle='#cdb7c1';x.setLineDash([8,7]);x.beginPath();x.moveTo(45,y);x.lineTo(width-45,y);x.stroke();x.setLineDash([]);y+=34;

  const left=55,right=width-55;
  function row(label,value,bold=false){
    x.textAlign='left';x.fillStyle='#38232d';x.font=(bold?'bold ':'')+'19px Arial';x.fillText(label,left,y);
    x.textAlign='right';x.font=(bold?'bold ':'')+'19px Arial';x.fillText(String(value||'—'),right,y);y+=32;
  }

  row('Invoice No.',receiptNo,true);
  if(orderNo)row('Order Reference',orderNo);
  row('Date issued',o.invoice_created_date||issueDate);
  row('Delivery date',o.date||'—');
  const isBusiness=String(cust.customer_type||'').toLowerCase()==='business'||!!cust.business_name||!!cust.abn;
  if(isBusiness){
    row('Business',cust.business_name||o.customer||'Business Customer',true);
    if(cust.abn)row('Customer ABN',cust.abn);
    if(cust.contact_person||cust.name)row('Contact person',cust.contact_person||cust.name);
    if(cust.email)row('Business email',cust.email);
    if(cust.phone)row('Business phone',cust.phone);
    const receiptAddress=cust.delivery_address||cust.address||cust.billing_address;
    if(receiptAddress)row('Delivery address',String(receiptAddress).slice(0,52));
    if(cust.po_reference)row('PO / Reference',cust.po_reference);
  }else{
    row('Customer',cust.name||o.customer||'Customer');
    if(cust.email)row('Customer email',cust.email);
    if(cust.phone)row('Customer phone',cust.phone);
  }

  y+=10;x.strokeStyle='#ead7df';x.beginPath();x.moveTo(left,y);x.lineTo(right,y);x.stroke();y+=34;

  x.textAlign='left';x.fillStyle='#38232d';x.font='bold 18px Arial';x.fillText('Description',left,y);
  x.textAlign='center';x.fillText('Qty',520,y);
  x.textAlign='right';x.fillText('Amount',right,y);y+=28;
  x.strokeStyle='#ead7df';x.beginPath();x.moveTo(left,y);x.lineTo(right,y);x.stroke();y+=30;

  const lines=customerDocumentLines(o).map(it=>({name:it.document_name,qty:Number(it.quantity||1),amount:it.price==null?null:Number(it.price)}));
  if(!lines.length)lines.push({name:titleItem(o.item||'Order'),qty,amount:goodsTotal});
  if(delivery>0&&!lines.some(l=>l.name.toLowerCase()==='delivery')){
    if(!o.items?.length&&lines.length===1&&Math.abs(lines[0].amount-total)<0.005)lines[0].amount-=delivery;
    lines.push({name:'Delivery',qty:1,amount:delivery});
  }
  const delta=Math.round((total-lines.reduce((sum,l)=>sum+l.amount,0))*100)/100;
  if(lines.every(l=>l.amount!=null)&&Math.abs(delta)>=0.01)lines.push({name:delta<0&&Math.abs(delta+Number(o.discount||0))<0.005?'Discount':'Order price adjustment',qty:'',amount:delta});
  for(const l of lines){
    x.font='18px Arial';x.textAlign='left';x.fillStyle='#38232d';
    const words=l.name.split(/\s+/),wrapped=[];let line='';
    for(const word of words){const next=line?line+' '+word:word;if(x.measureText(next).width>410&&line){wrapped.push(line);line=word;}else line=next;}
    if(line)wrapped.push(line);
    wrapped.forEach((part,i)=>x.fillText(part,left,y+i*24));
    x.textAlign='center';x.fillText(String(l.qty),520,y);
    x.textAlign='right';x.fillText(l.amount==null?'—':money(l.amount),right,y);
    y+=Math.max(1,wrapped.length)*24+15;
  }
  y+=8;x.strokeStyle='#ead7df';x.beginPath();x.moveTo(left,y);x.lineTo(right,y);x.stroke();y+=38;
  row('TOTAL',money(total),true);
  if(!b.gst_registered){
    row('GST','Not registered for GST');
  }
  row('AMOUNT PAID',money(paid),true);
  row('BALANCE DUE',money(balance),true);
  row('Payment method',latestPaymentMethods(o));

  y+=28;
  x.fillStyle=balance>0.01?'#8a124c':'#159a68';canvasRoundedRect(x,150,y,width-300,70,18);x.fill();
  x.fillStyle='white';x.textAlign='center';x.font='bold 27px Arial';x.fillText(balance>0.01?'BALANCE DUE':'PAID IN FULL',width/2,y+46);y+=110;

  x.fillStyle='#6f5963';x.font='16px Arial';x.textAlign='center';
  x.fillText('Invoice from Sugar Canvas AU',width/2,y);y+=24;
  x.fillText('Please keep this invoice for your records.',width/2,y);y+=28;
  const fb='https://www.facebook.com/sugarcanvas.au', ig=b.instagram_url||'https://www.instagram.com/sugarcanvas.au';
  x.font='15px Arial';x.fillText('Facebook: '+fb.replace(/^https?:\/\/(www\.)?/,'').slice(0,54),width/2,y);y+=22;
  x.fillText('Instagram: '+ig.replace(/^https?:\/\/(www\.)?/,'').slice(0,54),width/2,y);y+=30;
  x.font='16px Arial';x.fillText('Thank you for supporting Sugar Canvas',width/2,y);y+=30;
  return c;
}

async function posReceiptFile(o){
  const canvas=await buildPosReceiptCanvas(o);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png',1));
  return {canvas,blob,file:new File([blob],`Sugar_Canvas_Invoice_${receiptRef(o).replace(/[^A-Za-z0-9_-]/g,'_')}.png`,{type:'image/png'})};
}
async function sharePosReceipt(o){
  try{
    const {file}=await posReceiptFile(o);
    const cust=customerForOrder(o);
    const data={title:'Sugar Canvas Invoice '+receiptRef(o),text:`Sugar Canvas invoice for ${cust.business_name||cust.name||o.customer||'customer'}${cust.abn?' — ABN '+cust.abn:''}${cust.email?' — '+cust.email:''}.\nFacebook: https://www.facebook.com/sugarcanvas.au\nInstagram: ${S.business?.instagram_url||'https://www.instagram.com/sugarcanvas.au'}`,files:[file]};
    if(navigator.share && (!navigator.canShare || navigator.canShare({files:[file]}))){
      await navigator.share(data);return;
    }
    alert('This phone does not support sharing the receipt file directly. Use Save Receipt or Print / Save PDF instead.');
  }catch(e){if(e?.name!=='AbortError')alert('Could not share receipt: '+e.message)}
}
async function savePosReceipt(o){
  const {blob,file}=await posReceiptFile(o);const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}
async function printPosReceipt(o){
  const {canvas}=await posReceiptFile(o);const w=window.open('','_blank');
  if(!w){alert('Allow pop-ups to print or save this receipt as PDF.');return}
  const url=canvas.toDataURL('image/png');
  w.document.write(`<!doctype html><title>Sugar Canvas Receipt</title><style>@page{size:80mm auto;margin:4mm}body{margin:0;text-align:center}img{width:72mm;max-width:100%;height:auto}</style><img src="${url}" onload="setTimeout(()=>window.print(),250)">`);
  w.document.close();
}

function quoteRef(o){
  return ensureQuotationNumber(o);
}
function legacyCustomerQuotationLines(o){
  const clean=name=>String(name||'Order item').replace(/\s*\(\s*\d+(?:\.\d+)?\s*(?:grams?|gm?s?|kg)\s*\)/gi,'').replace(/\s*[•–-]\s*\d+(?:\.\d+)?\s*(?:grams?|gm?s?|kg)\b/gi,'').trim();
  const raw=Array.isArray(o.items)&&o.items.length?o.items:[o];
  const rows=[],groups=new Map(),pending=[];let main=null;
  for(const it of raw){
    const name=clean(it.item||it.recipe||o.item),type=String(it.item_type||'').toLowerCase(),group=String(it.quote_group_id||''),price=Number(it.price||0);
    const butter=/\bbutter\s*cream\b/i.test(name)&&! /\b(extra|additional|premium|separate)\b/i.test(name)&& (type==='add-on'||/^(?:vanilla |plain |standard )?butter\s*cream(?: frosting| icing)?$/i.test(name));
    if(butter){pending.push({group,main,price,name,quantity:it.quantity});continue;}
    const row={...it,item:name,price};rows.push(row);
    if(type!=='add-on'){main=row;if(group)groups.set(group,row);}
  }
  for(const p of pending){const target=(p.group&&groups.get(p.group))||p.main||rows.find(r=>String(r.item_type||'').toLowerCase()!=='add-on');if(target)target.price=Math.round((target.price+p.price)*100)/100;else rows.push({item:p.name,quantity:p.quantity,price:p.price});}
  return rows;
}
function customerDocumentLines(o){
  const delivery=Math.max(0,Number(o.delivery_charge||0)),total=Number(o.price||0);
  const sections=Array.isArray(o.order_sections)?o.order_sections.filter(Boolean):[];
  const combined=String(o.product_type||'').toLowerCase()==='combined'||/^combined order/i.test(String(o.item||''));
  const clean=n=>String(n||'Order item').replace(/\s*\(\s*\d+(?:\.\d+)?\s*(?:grams?|gm?s?|kg)\s*\)/gi,'').replace(/\s*[•–-]\s*\d+(?:\.\d+)?\s*(?:grams?|gm?s?|kg)\b/gi,'').trim();
  let rows;
  if(sections.length){
    rows=sections.map(t=>({item:clean(t.item||t.recipe||t.product_type),quantity:t.quantity||1,price:Number(t.price||0)-Math.max(0,Number(t.delivery_charge||0))}));
  }else{
    rows=legacyCustomerQuotationLines(o);
    if(!combined&&(!rows.some(t=>t.price>0)||!Array.isArray(o.items)||!o.items.length)){
      rows=[{item:clean(o.item||o.recipe),quantity:o.quantity||1,price:total-delivery}];
    }else if(combined){
      rows=rows.map(t=>({...t,price:t.price>0?t.price:null}));
    }
  }
  if(!rows.length)rows=[{item:clean(o.item||o.recipe),quantity:o.quantity||1,price:total-delivery}];
  const key='sugar_canvas_document_names:'+orderKey(o);
  let names={};try{names=JSON.parse(storageRead(key)||'{}')||{}}catch(e){}
  return rows.map((t,i)=>{const original=titleItem(t.item||t.recipe||'Order item');return {...t,item:original,document_name:names[i]?.original===original?names[i].name:original,document_original:original};});
}
function editDocumentNames(o,reopen){
  const rows=customerDocumentLines(o);
  const {wrap,card}=seasonalModal('Edit customer-facing descriptions','<p class="small">These names appear on the quotation and invoice on this phone. Recipe names, prices and costs do not change.</p><div id="documentNameRows"></div><button id="documentNameSave">Save descriptions</button><button id="documentNameCancel" class="secondary">Cancel</button>');
  wrap.style.zIndex='30000';
  const container=card.querySelector('#documentNameRows');
  container.style.cssText='display:flex;flex-direction:column;gap:14px;margin:16px 0 20px;min-width:0';
  rows.forEach((row,i)=>{
    const label=document.createElement('label');label.style.cssText='display:flex;flex-direction:column;gap:6px;min-width:0;margin:0';
    const caption=document.createElement('span');caption.textContent='Item '+(i+1);caption.style.cssText='font-size:14px;font-weight:700;color:#38232d';
    const input=document.createElement('input');input.type='text';input.maxLength=100;input.value=row.document_name;
    input.style.cssText='display:block;width:100%;min-width:0;box-sizing:border-box;padding:12px;border:1px solid #e7b7cd;border-radius:10px;background:#fff7fa;color:#38232d;font-size:16px;min-height:46px';
    label.append(caption,input);container.appendChild(label);
  });
  const saveButton=card.querySelector('#documentNameSave'),cancelButton=card.querySelector('#documentNameCancel');
  saveButton.style.cssText='display:block;width:100%;box-sizing:border-box;margin:0 0 10px;min-height:46px';
  cancelButton.style.cssText='display:block;width:100%;box-sizing:border-box;margin:0;min-height:46px';
  card.querySelector('#documentNameCancel').onclick=()=>wrap.remove();
  card.querySelector('#documentNameSave').onclick=()=>{const names={};const inputs=[...container.querySelectorAll('input')];if(inputs.some(x=>!x.value.trim())){alert('Enter a description for every item.');return;}rows.forEach((row,i)=>names[i]={original:row.document_original,name:inputs[i].value.trim()});try{storageWrite('sugar_canvas_document_names:'+orderKey(o),JSON.stringify(names));}catch(e){alert('Could not save descriptions: '+e.message);return;}wrap.remove();reopen(o);};
}
async function buildQuoteCanvas(o){
  const linesToDraw=customerDocumentLines(o);const width=720,height=Math.max(1420,1420+Math.max(0,linesToDraw.length-3)*46);
  const c=document.createElement('canvas');c.width=width;c.height=height;
  const x=c.getContext('2d');
  const b=S.business||{},cust=customerForOrder(o),ref=quoteRef(o);
  const left=48,right=width-48,total=Math.max(0,Number(o.price||0)),paid=Math.max(0,Number(o.deposit||0));
  const minDep=minimumConfirmDeposit(total,Number(o.cost||o.base_cost||0));
  const amountToConfirm=Math.max(0,Math.min(total,minDep)-paid);
  const balance=Math.max(0,total-paid);
  const pink='#db3f8e',deep='#8a124c',blush='#fdeaf3',soft='#fff7fa',dark='#38232d',muted='#7a5c6b',line='#efd0df';

  x.fillStyle='#fff';x.fillRect(0,0,width,height);
  x.fillStyle=blush;x.fillRect(0,0,width,240);
  x.fillStyle=pink;x.fillRect(0,0,width,18);

  const logo=await Promise.race([loadReceiptLogo(),new Promise(resolve=>setTimeout(()=>resolve(null),3000))]);
  if(logo){const max=108,scale=Math.min(max/logo.width,max/logo.height);x.drawImage(logo,54,46,logo.width*scale,logo.height*scale)}
  x.textAlign='left';x.fillStyle=deep;x.font='bold 31px Arial';x.fillText(b.name||'Sugar Canvas AU',185,82);
  x.fillStyle=muted;x.font='16px Arial';x.fillText('ABN '+(b.abn||'Not synced'),185,111);
  const contact=[b.email,b.phone].filter(Boolean).join(' • ');if(contact)x.fillText(contact.slice(0,58),185,138);
  x.fillText('Darwin City, Northern Territory',185,165);

  x.textAlign='right';x.fillStyle=deep;x.font='bold 27px Arial';x.fillText('QUOTATION',right,78);
  x.textAlign='left';x.fillStyle=muted;x.font='15px Arial';
  x.fillText('Facebook: '+String('https://www.facebook.com/sugarcanvas.au').replace(/^https?:\/\//,''),185,192);
  x.fillText('Instagram: '+String(b.instagram_url||'https://www.instagram.com/sugarcanvas.au').replace(/^https?:\/\//,''),185,218);


  // Customer and order cards
  const cardY=270,cardW=300,cardH=185,gap=24;
  x.fillStyle=soft;x.strokeStyle=line;x.lineWidth=1.5;
  roundRect(x,left,cardY,cardW,cardH,18);x.fill();x.stroke();
  roundRect(x,left+cardW+gap,cardY,cardW,cardH,18);x.fill();x.stroke();

  x.textAlign='left';x.fillStyle=deep;x.font='bold 17px Arial';x.fillText('CUSTOMER',left+18,cardY+31);
  const isBusiness=String(cust.customer_type||'').toLowerCase()==='business'||!!cust.business_name||!!cust.abn;
  const customerLines=isBusiness?[
    cust.business_name||o.customer||'Business Customer',
    cust.contact_person||cust.name||'',
    cust.abn?('ABN '+cust.abn):'',
    cust.phone||'',
    cust.email||''
  ]:[cust.name||o.customer||'Customer',cust.phone||'',cust.email||''];
  let yy=cardY+62;x.fillStyle=dark;x.font='15px Arial';
  customerLines.filter(Boolean).slice(0,5).forEach((t,i)=>{x.font=(i===0?'bold ':'')+'15px Arial';x.fillText(String(t).slice(0,38),left+18,yy);yy+=27});

  const rx=left+cardW+gap+18;
  x.fillStyle=deep;x.font='bold 17px Arial';x.fillText('ORDER DETAILS',rx,cardY+31);
  const rows=[
    ['Reference',ref],
    ['Date issued',o.quote_created_date||todayIso()],
    ['Delivery',o.date||'—'],
    ['Status','Quotation']
  ];
  yy=cardY+64;
  rows.forEach(([lab,val])=>{x.fillStyle=muted;x.font='bold 12px Arial';x.fillText(lab.toUpperCase(),rx,yy);x.fillStyle=dark;x.font='15px Arial';x.textAlign='right';x.fillText(String(val),right-18,yy);x.textAlign='left';yy+=30});

  // Items table
  let y=500;
  x.fillStyle=deep;x.font='bold 20px Arial';x.fillText('YOUR ORDER',left,y);y+=24;
  x.fillStyle=deep;roundRect(x,left,y,right-left,46,12);x.fill();
  x.fillStyle='#fff';x.font='bold 14px Arial';x.fillText('DESCRIPTION',left+16,y+29);x.textAlign='center';x.fillText('QTY',527,y+29);x.textAlign='right';x.fillText('AMOUNT',right-16,y+29);x.textAlign='left';y+=62;

  linesToDraw.forEach((it,i)=>{
    if(i%2===0){x.fillStyle=soft;x.fillRect(left,y-20,right-left,46)}
    let name=it.document_name||it.item||'Item';

    x.fillStyle=dark;x.font='15px Arial';x.textAlign='left';x.fillText(name,left+16,y+9,440);
    x.textAlign='center';x.fillText(String(Math.max(1,Number(it.quantity||1))),527,y+9);
    x.textAlign='right';x.fillText(it.price==null?'—':money(it.price),right-16,y+9);
    x.strokeStyle=line;x.beginPath();x.moveTo(left,y+24);x.lineTo(right,y+24);x.stroke();x.textAlign='left';y+=46;
  });
  const delivery=Number(o.delivery_charge||0);
  if(delivery>0){x.fillStyle=dark;x.font='15px Arial';x.fillText('Delivery',left+16,y+9);x.textAlign='center';x.fillText('1',527,y+9);x.textAlign='right';x.fillText(money(delivery),right-16,y+9);x.textAlign='left';y+=46}

  const knownLines=linesToDraw.every(it=>it.price!=null);const adjustment=Math.round((total-delivery-linesToDraw.reduce((n,it)=>n+Number(it.price||0),0))*100)/100;if(knownLines&&Math.abs(adjustment)>=0.01){x.fillStyle=dark;x.font='15px Arial';x.fillText('Order price adjustment',left+16,y+9);x.textAlign='right';x.fillText(money(adjustment),right-16,y+9);x.textAlign='left';y+=46;}
  // Total summary
  const boxW=300,boxH=158,boxX=right-boxW;
  x.fillStyle=blush;roundRect(x,boxX,y+10,boxW,boxH,18);x.fill();
  let sy=y+44;
  const sumRows=[['Quotation total',total,true],['Already paid',paid,false],['Balance',balance,false],['Minimum deposit',minDep,true]];
  sumRows.forEach(([lab,val,bold])=>{x.fillStyle=bold?deep:muted;x.font=(bold?'bold ':'')+'15px Arial';x.textAlign='left';x.fillText(lab,boxX+20,sy);x.textAlign='right';x.fillText(money(val),boxX+boxW-20,sy);sy+=31});
  x.textAlign='left';

  // Payment action card
  y+=193;
  const payid=String(b.payid||'').trim(),payH=payid?190:145;
  x.fillStyle=deep;roundRect(x,left,y,right-left,payH,20);x.fill();
  x.fillStyle='#fff';x.textAlign='left';x.font='bold 20px Arial';x.fillText('READY TO CONFIRM YOUR ORDER?',left+24,y+39);
  x.font='15px Arial';x.fillText('Please send the required payment to the PayID below.',left+24,y+72);
  if(payid){
    x.font='bold 19px Arial';x.fillText('PayID: '+payid,left+24,y+108);
    x.font='15px Arial';x.fillText('Use the reference in Order Details as your payment description.',left+24,y+143);
  }else{
    x.font='15px Arial';x.fillText('Use the reference in Order Details as your payment description.',left+24,y+108);
  }

  y+=payH+35;
  if(o.note){x.fillStyle=deep;x.font='bold 15px Arial';x.textAlign='left';x.fillText('Notes',left,y);x.fillStyle=muted;x.font='14px Arial';x.fillText(String(o.note).slice(0,75),left+58,y);y+=28}

  x.strokeStyle=line;x.beginPath();x.moveTo(left,height-70);x.lineTo(right,height-70);x.stroke();
  x.fillStyle=deep;x.textAlign='center';x.font='bold 15px Arial';x.fillText('Sugar Canvas AU • Where Cake Becomes Art',width/2,height-42);
  x.fillStyle=muted;x.font='13px Arial';x.fillText('Thank you for choosing Sugar Canvas AU',width/2,height-18);
  return c;
}
function roundRect(ctx,x,y,w,h,r){
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
}
async function quoteFile(o){
  const canvas=await buildQuoteCanvas(o);const blob=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Quotation image export timed out. Try again.')),8000);canvas.toBlob(b=>{clearTimeout(timer);if(b)resolve(b);else reject(new Error('Could not export quotation image.'));},'image/png',1);});
  return {canvas,blob,file:new File([blob],`Sugar_Canvas_Quotation_${quoteRef(o).replace(/[^A-Za-z0-9_-]/g,'_')}.png`,{type:'image/png'})};
}
async function shareQuote(o){
  try{const {file}=await quoteFile(o);const data={title:'Sugar Canvas Quotation '+quoteRef(o),text:`Sugar Canvas quotation for ${o.customer||'customer'}.\nFacebook: https://www.facebook.com/sugarcanvas.au\nInstagram: ${S.business?.instagram_url||'https://www.instagram.com/sugarcanvas.au'}`,files:[file]};if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]}))){await navigator.share(data);return}alert('Use Save Quotation or Print / Save PDF on this phone.')}catch(e){if(e?.name!=='AbortError')alert('Could not share quotation: '+e.message)}
}
async function saveQuoteFile(o){const {blob,file}=await quoteFile(o);const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}
async function printQuote(o){const {canvas}=await quoteFile(o);const w=window.open('','_blank');if(!w){alert('Allow pop-ups to print or save this quotation as PDF.');return}const url=canvas.toDataURL('image/png');w.document.write(`<!doctype html><title>Sugar Canvas Quotation</title><style>@page{size:A4;margin:8mm}body{margin:0;text-align:center}img{width:190mm;max-width:100%;height:auto}</style><img src="${url}"><script>onload=()=>setTimeout(()=>print(),250)<\/script>`);w.document.close()}
async function openQuotation(o){
  const old=document.getElementById('quoteOverlay');if(old)old.remove();
  const wrap=document.createElement('div');wrap.id='quoteOverlay';wrap.style.cssText='position:fixed;inset:0;z-index:20000;background:rgba(25,15,20,.72);padding:14px;overflow:auto;display:flex;align-items:flex-start;justify-content:center';
  const card=document.createElement('div');card.style.cssText='background:white;border-radius:20px;padding:14px;width:min(430px,100%);margin:14px auto';
  card.innerHTML='<div style="font-size:20px;font-weight:900;text-align:center;margin:4px 0 12px">Sugar Canvas Quotation</div><div id="quotePreview" style="text-align:center">Preparing quotation…</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px"><button id="shareQuote">Share / Email</button><button id="saveQuote" class="secondary">Save Quotation</button><button id="printQuote" class="secondary">Print / Save PDF</button><button id="closeQuote" class="secondary">Close</button><button id="editQuoteNames" class="secondary" style="grid-column:1/-1">Edit item descriptions</button></div>';
  wrap.appendChild(card);document.body.appendChild(wrap);
  const prev=card.querySelector('#quotePreview');
  const share=card.querySelector('#shareQuote'),saveBtn=card.querySelector('#saveQuote'),print=card.querySelector('#printQuote');
  card.querySelector('#closeQuote').onclick=()=>wrap.remove();card.querySelector('#editQuoteNames').onclick=()=>editDocumentNames(o,openQuotation);
  const actions=[share,saveBtn,print];actions.forEach(btn=>btn.disabled=true);
  try{
    const {canvas,blob,file}=await quoteFile(o);
    if(!wrap.isConnected)return;
    canvas.style.cssText='width:100%;height:auto;border:1px solid #eee;border-radius:8px';prev.replaceChildren(canvas);
    share.onclick=async()=>{try{if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]})))await navigator.share({title:'Sugar Canvas Quotation',files:[file]});else alert('Use Save Quotation on this phone.');}catch(e){if(e.name!=='AbortError')alert(e.message);}};
    saveBtn.onclick=()=>{const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=file.name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500);};
    print.onclick=()=>{const w=window.open('','_blank');if(!w){alert('Allow pop-ups to print the quotation.');return;}w.document.write('<!doctype html><title>Quotation</title><style>@page{size:A4;margin:8mm}img{width:100%;height:auto}</style><img src="'+canvas.toDataURL('image/png')+'">');w.document.close();const img=w.document.querySelector('img');if(img.complete)w.print();else img.onload=()=>w.print();};
    actions.forEach(btn=>btn.disabled=false);
  }catch(e){if(wrap.isConnected){prev.textContent='Could not prepare quotation: '+(e.message||String(e));const retry=document.createElement('button');retry.textContent='Try again';retry.onclick=()=>openQuotation(o);prev.appendChild(retry);}}

}

async function openPosReceipt(o){
  if(!o.invoice_no){alert('Sync with the laptop to receive the official invoice number first.');return;}
  const old=document.getElementById('posReceiptOverlay');if(old)old.remove();
  const wrap=document.createElement('div');wrap.id='posReceiptOverlay';
  wrap.style.cssText='position:fixed;inset:0;z-index:20000;background:rgba(25,15,20,.72);padding:14px;overflow:auto;display:flex;align-items:flex-start;justify-content:center';
  const card=document.createElement('div');card.style.cssText='background:white;border-radius:20px;padding:14px;width:min(430px,100%);margin:14px auto';
  card.innerHTML='<div style="font-size:20px;font-weight:900;text-align:center;margin:4px 0 12px">Sugar Canvas Receipt</div><div id="posReceiptPreview" style="text-align:center">Preparing receipt…</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px"><button id="sharePosReceipt">Share / Email</button><button id="savePosReceipt" class="secondary">Save Receipt</button><button id="printPosReceipt" class="secondary">Print / Save PDF</button><button id="closePosReceipt" class="secondary">Close</button><button id="editReceiptNames" class="secondary" style="grid-column:1/-1">Edit item descriptions</button></div>';
  wrap.appendChild(card);document.body.appendChild(wrap);
  const {canvas}=await posReceiptFile(o);canvas.style.cssText='width:100%;height:auto;border:1px solid #eee;border-radius:8px';const prev=document.getElementById('posReceiptPreview');prev.innerHTML='';prev.appendChild(canvas);
  document.getElementById('sharePosReceipt').onclick=()=>sharePosReceipt(o);
  document.getElementById('savePosReceipt').onclick=()=>savePosReceipt(o);
  document.getElementById('printPosReceipt').onclick=()=>printPosReceipt(o);
  document.getElementById('closePosReceipt').onclick=()=>wrap.remove();document.getElementById('editReceiptNames').onclick=()=>editDocumentNames(o,openPosReceipt);
}

function completeSelectedOrder(){
  const o=findOrder(S.selectedOrderId);if(!o)return;
  const current=String(o.workflow_status||o.status||'').toLowerCase();
  if(['completed','finalised','cancelled'].includes(current))return;

  const total=Math.max(0,Number(o.price||0));
  let paid=Math.max(0,Number(o.deposit||0));
  let remaining=Math.max(0,total-paid);

  if(remaining>0.005){
    const raw=prompt(
      'Order Total: '+money(total)+'\n'+
      'Already Paid: '+money(paid)+'\n'+
      'Remaining: '+money(remaining)+'\n\n'+
      'How much did the customer pay now?',
      remaining.toFixed(2)
    );
    if(raw===null)return;
    const amount=Number(String(raw).replace('$','').replace(',','').trim());
    if(!Number.isFinite(amount)||amount<=0){
      alert('Enter a valid payment amount.');
      return;
    }
    if(amount>remaining+0.005){
      alert('Payment cannot be more than the remaining balance of '+money(remaining)+'.');
      return;
    }

    const methodRaw=prompt('Payment method?\nExample: Cash, Bank Transfer, Card, PayID','Cash');
    if(methodRaw===null)return;
    const method=String(methodRaw||'Cash').trim()||'Cash';

    o.payments=Array.isArray(o.payments)?o.payments:[];
    o.payments.push({
      id:uid(),
      date:todayIso(),
      amount:Number(amount.toFixed(2)),
      method,
      note:'Customer payment entered on phone',
      source:'phone_order_payment'
    });
    paid=Number((paid+amount).toFixed(2));
    o.deposit=paid;
    remaining=Math.max(0,Number((total-paid).toFixed(2)));
    o.modified_at=nowIso();

    if(remaining>0.005){
      o.payment_state='Partially Paid';
      o.payment_status=money(remaining)+' Remaining';
      // Do not complete an order while any balance is outstanding.
      if(String(o.status||'').toLowerCase()==='quotation')o.status='Confirmed';
      if(String(o.workflow_status||'').toLowerCase()==='quotation')o.workflow_status='Confirmed';
      markOrder(o);
      S.selectedOrderId=orderKey(o);
      save();
      openOrderDetail(S.selectedOrderId);
      alert('Payment saved. '+money(remaining)+' is still due, so the order has NOT been completed.\n\nTap Sync Now to send this payment to the laptop.');
      return;
    }
  }

  // Completion is allowed only after the full amount has been received.
  o.deposit=total;
  o.payment_state='Paid in Full';
  o.payment_status='Paid in Full';
  o.full_payment_date=o.full_payment_date||todayIso();

  markOrder(o);save();
  if(!confirm('Full amount received: '+money(total)+'\n\nMark this order as Completed?')){openOrderDetail(orderKey(o));return;}

  o.workflow_status='Completed';
  o.status='Completed';
  o.completed_at=nowIso();
  o.completed_date=todayIso();
  o.modified_at=nowIso();
  ensureInvoiceNumber(o);
  processPhoneReferralCompletion(o);

  o.receipt_requested=false;
  o.invoice_requested=true;
  markOrder(o);
  S.selectedOrderId=orderKey(o);
  save();
  openOrderDetail(S.selectedOrderId);
  alert('Order completed. Sync Now to automatically receive the official invoice number and generate the laptop PDF.');
}
function restoreCart93(o){
 if(o.invoice_no||Number(o.deposit||0)>0||(o.payments||[]).length||o.inventory_deducted||['completed','finalised','cancelled'].includes(String(o.workflow_status||o.status||'').toLowerCase()))throw Error('This order has payment, invoice or stock history. Edit it on the laptop to protect that history.');
 let items;
 if(Array.isArray(o.order_sections)&&o.order_sections.length)items=JSON.parse(JSON.stringify(o.order_sections));
 else{
  const item=JSON.parse(JSON.stringify(o));
  delete item.order_sections;delete item.cart_extra_packaging;
  for(const k of ['id','phone_sync_id','order_no','order_reference','quote_no','invoice_no','payments','sync_change_id','sync_revision','sync_base_revision'])delete item[k];
  item.price=Math.max(0,Number(o.price||0)-Number(o.delivery_charge||0));item.delivery_charge=0;item.delivery_needed=false;item.deposit=0;
  items=[item];
 }
 return {active:true,edit_key:orderKey(o),edit_revision:o.sync_revision??null,edit_modified:o.modified_at||'',customer:o.customer||'',customer_key:o.customer_phone_sync_id||'',items,note:String(o.note||''),extra_packaging:Array.isArray(o.order_sections)&&o.order_sections.length?JSON.parse(JSON.stringify(o.cart_extra_packaging||[])):[],date:o.date||todayIso(),delivery_needed:!!o.delivery_needed,delivery_charge:Number(o.delivery_charge||0),deposit:Number(o.deposit||0)};
}
function startEditOrder(id){
 const o=findOrder(id);if(!o)return;
 try{if(S.orderCart?.active&&!confirmLeaveUnsavedOrder())return;const cart=restoreCart93(o);backupOrders('before order edit');clearEditMode();S.orderCart=cart;storageWrite(KEY,JSON.stringify(S));go('orderCart',{force:true});}catch(e){alert(e.message);}
}
function deleteSelectedOrder(){const o=findOrder(S.selectedOrderId);if(!o)return;if(o.invoice_no||Number(o.deposit||0)>0||(o.payments||[]).length||o.inventory_deducted){alert('Orders with payments, invoices or stock deductions must be retained for cancellation review.');return;}if(!confirm('Delete this unpaid order on all paired devices?'))return;try{backupOrders('before deletion');o._deleted=true;markOrder(o);save();go('orders');}catch(e){alert('Deletion not saved: '+e.message);}}

document.getElementById('completeOrderBtn').onclick=completeSelectedOrder;
document.getElementById('editOrderBtn').onclick=()=>startEditOrder(S.selectedOrderId);
document.getElementById('deleteOrderBtn').onclick=deleteSelectedOrder;
document.getElementById('orderSearch').oninput=renderOrders;document.getElementById('orderFilter').onchange=renderOrders;
function renderCustomers(){
  ensurePhoneCustomerIds();
  const list=document.getElementById('customersList');list.innerHTML='';
  [...S.customers].sort((a,b)=>String(a.business_name||a.name||'').localeCompare(String(b.business_name||b.name||''))).forEach(c=>{
    const d=document.createElement('div');d.className='list-item';
    const isBusiness=String(c.customer_type||'').toLowerCase()==='business'||c.business_name||c.abn;
    const title=isBusiness?(c.business_name||c.name||'Business Customer'):(c.name||'Customer');
    const contact=isBusiness?(c.contact_person||c.name||''):'';
    const addr=c.delivery_address||c.address||'';
    d.innerHTML=`<div class="list-top"><b>${escapeHtml(title)}</b><span class="status">${escapeHtml(c.customer_id||'')}</span></div>
      ${isBusiness?`<div class="small"><b>Business</b>${c.abn?' • ABN '+escapeHtml(c.abn):''}</div>${contact?`<div class="small">Contact: ${escapeHtml(contact)}</div>`:''}`:''}
      <div class="small">${escapeHtml(c.phone||'')}${c.email?' • '+escapeHtml(c.email):''}</div>
      ${addr?`<div class="small">${escapeHtml(addr)}</div>`:''}
      ${isBusiness&&c.po_reference?`<div class="small">PO / Ref: ${escapeHtml(c.po_reference)}</div>`:''}
      ${c.referred_by_customer_id?`<div class="small">Referred by: ${escapeHtml(c.referred_by_customer_id)}</div>`:''}
      <div class="small">Referral rewards: ${Number(c.referral_rewards_available||0)} × 5% available • ${Number(c.referral_rewards_used||0)} used</div>
      <button type="button" class="secondary customer-edit-btn">Edit Customer</button>`;
    d.querySelector('.customer-edit-btn').onclick=()=>openCustomerForm('customers','',customerKey(c));
    list.appendChild(d);
  });
  if(!S.customers.length)list.innerHTML='<div class="card muted">No customers yet.</div>';
}
function recipeKey(r){return String(r?.id||r?.name||'')}
function findRecipeForPhone(id){return S.recipes.find(r=>recipeKey(r)===String(id||''))}
function formatQty(v){const n=Number(v);if(Number.isFinite(n))return Number.isInteger(n)?String(n):String(Math.round(n*100)/100);return String(v??'')}
function escapeHtml(v){return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function renderRecipes(){
  const list=document.getElementById('recipesList');if(!list)return;
  const q=String(document.getElementById('recipeSearch')?.value||'').trim().toLowerCase();
  const type=String(document.getElementById('recipeTypeFilter')?.value||'');
  let rows=[...S.recipes].sort((a,b)=>String(a.name||'').localeCompare(String(b.name||'')));
  rows=rows.filter(r=>{if(type&&String(r.type||'')!==type)return false;const ingredientText=(r.ingredients||[]).map(x=>x.name||'').join(' ');return `${r.name||''} ${r.type||''} ${r.description||''} ${ingredientText}`.toLowerCase().includes(q)});
  list.innerHTML='';
  if(!rows.length){list.innerHTML='<div class="card muted">No recipes found. Sync with the laptop if recipes are missing.</div>';return}
  rows.forEach(r=>{const d=document.createElement('div');d.className='list-item recipe-card';const count=(r.ingredients||[]).length;d.innerHTML=`<div class="list-top"><b>${titleItem(r.name||'Recipe')}</b><span class="recipe-type">${titleItem(r.type||'Recipe')}</span></div><div class="recipe-meta"><span>${Math.round(Number(r.yield_qty||r.base_weight_g||0))} ${escapeHtml(r.yield_unit||'g')} yield</span><span>${count} ingredient${count===1?'':'s'}</span><span>Cost ${money(r.base_cost)}</span></div>${r.description?`<div class="small">${escapeHtml(String(r.description).slice(0,120))}${String(r.description).length>120?'…':''}</div>`:''}`;d.onclick=()=>openRecipeDetail(recipeKey(r));list.appendChild(d)})
}
function openRecipeDetail(id){
  const r=findRecipeForPhone(id);if(!r)return;S.selectedRecipeId=recipeKey(r);storageWrite(KEY,JSON.stringify(S));
  const box=document.getElementById('recipeDetailContent');if(!box)return;const ingredients=Array.isArray(r.ingredients)?r.ingredients:[];
  let html=`<div class="card detail-card"><div class="list-top"><h2 style="margin:0">${titleItem(r.name||'Recipe')}</h2><span class="recipe-type">${titleItem(r.type||'Recipe')}</span></div>${detailRow('Base Weight / Yield',`${formatQty(r.yield_qty||r.base_weight_g||0)} ${escapeHtml(r.yield_unit||'g')}`)}${detailRow('Current Recipe Cost',money(r.base_cost))}${r.updated?detailRow('Last Updated',r.updated):''}</div>`;
  html+=`<div class="card detail-card"><div class="detail-section-title">Ingredients</div>`;
  if(!ingredients.length)html+='<div class="muted">No ingredients saved in this recipe.</div>';else{html+='<table class="ingredient-table"><thead><tr><th>Ingredient</th><th>Amount</th><th>Cost</th></tr></thead><tbody>';ingredients.forEach(line=>{html+=`<tr><td>${titleItem(line.name||'Ingredient')}</td><td>${escapeHtml(`${formatQty(line.used_qty)} ${line.used_unit||''}`.trim())}</td><td>${money(line.cost)}</td></tr>`});html+='</tbody></table>'}html+='</div>';
  html+=`<div class="card detail-card"><div class="detail-section-title">Description / Notes</div><div class="recipe-description">${r.description?escapeHtml(r.description).replace(/\n/g,'<br>'):'No description or method notes saved on the laptop.'}</div></div><div class="card small">This recipe is read-only on the phone. Make changes on the laptop and press Sync Now to update it here.</div>`;
  box.innerHTML=html;go('recipeDetail')
}
document.getElementById('recipeSearch').addEventListener('input',renderRecipes);
document.getElementById('recipeTypeFilter').addEventListener('change',renderRecipes);


let purchaseDraftItems=[];let purchaseDraftAttachments=[];let editingPurchaseId='';let selectedPurchaseId='';

function purchaseKey(p){return String(p?.phone_sync_id||p?.id||'')}
function findPhonePurchase(id){return S.purchases.find(p=>purchaseKey(p)===String(id||''))}
function renderPurchaseVendorOptions(){
  const sel=document.getElementById('purSupplier');if(!sel)return;
  const current=sel.value;
  const rows=[...S.suppliers].sort((a,b)=>String(a.name||'').localeCompare(String(b.name||'')));
  sel.innerHTML='<option value="">Choose Vendor</option>'+rows.map(s=>'<option value="'+(s.id||s.name)+'">'+titleItem(s.name||'Vendor')+'</option>').join('');
  if(rows.some(s=>String(s.id||s.name)===current))sel.value=current;
}
function selectedVendor(){
  const val=document.getElementById('purSupplier').value;
  return S.suppliers.find(s=>String(s.id||s.name)===String(val))||null;
}
function renderPurchasePaymentOptions(){
  const sel=document.getElementById('purPaidWith');if(!sel)return;
  const rows=(S.finance_payment_methods&&S.finance_payment_methods.length?S.finance_payment_methods:[{id:'',name:'Cash',type:'Cash'}]);
  const current=sel.value;
  sel.innerHTML=rows.map(x=>'<option value="'+(x.id||x.name)+'" data-name="'+x.name+'" data-type="'+(x.type||'')+'">'+titleItem(x.name)+'</option>').join('');
  if([...sel.options].some(o=>o.value===current))sel.value=current;
}

function ingredientRecipeUsage(ingredientId){
  const id=String(ingredientId||'');
  const names=[];
  (S.recipes||[]).forEach(r=>{
    if((r.ingredients||[]).some(line=>String(line.ingredient_id||'')===id))names.push(r.name||'Recipe');
  });
  return [...new Set(names)];
}
function ingredientUsageLabel(ingredientId){
  const n=ingredientRecipeUsage(ingredientId).length;
  return n?('Used in '+n+' recipe'+(n===1?'':'s')):'Not used';
}
function ingredientNameTokens(name){
  return String(name||'').toLowerCase()
    .replace(/\b\d+(?:\.\d+)?\s*(kg|g|ml|l|pcs?|pack|pk)\b/g,' ')
    .replace(/[^a-z0-9 ]+/g,' ')
    .split(/\s+/).filter(w=>w.length>=4&&!['with','from','size','large','small','extra'].includes(w)&&!/^\d+$/.test(w));
}
function similarIngredients(name){
  const t=new Set(ingredientNameTokens(name)); if(!t.size)return [];
  return (S.ingredients||[]).map(ing=>{
    const ot=new Set(ingredientNameTokens(ing.name));
    const common=[...t].filter(x=>ot.has(x));
    const score=common.length/Math.max(1,Math.min(t.size,ot.size));
    return {ing,common,score};
  }).filter(x=>x.common.length>=1).sort((x,y)=>y.score-x.score||y.common.length-x.common.length).slice(0,6);
}

function renderPurchaseCatalogOptions(){
  const type=document.getElementById('purItemType')?.value||'Ingredient';
  const sel=document.getElementById('purIngredient');if(!sel)return;
  const cur=sel.value;
  if(type==='Ingredient'){
    sel.innerHTML='<option value="">Choose Ingredient</option>'+[...S.ingredients].sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''))).map(i=>'<option value="'+i.id+'">'+titleItem(i.name||'Ingredient')+' — '+ingredientUsageLabel(i.id)+'</option>').join('');
  }else if(type==='Packaging'){
    sel.innerHTML='<option value="">Choose Packaging</option>'+[...(S.packaging||[])].sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''))).map(i=>'<option value="'+i.id+'">'+titleItem(i.name||'Packaging')+' — '+money(i.total_cost||0)+'</option>').join('');
  }else sel.innerHTML='';
  if([...sel.options].some(o=>o.value===cur))sel.value=cur;
}
function updatePurchaseItemTypeUI(){
  const type=document.getElementById('purItemType').value;
  const catalog=document.getElementById('purCatalogWrap'),free=document.getElementById('purFreeNameWrap'),newBtn=document.getElementById('purNewIngredient');
  const label=document.getElementById('purCatalogLabel'),updateWrap=document.getElementById('purUpdatePriceWrap'),updateText=document.getElementById('purUpdatePriceText'),unit=document.getElementById('purUnit');
  const isCatalog=type==='Ingredient'||type==='Packaging';
  catalog.hidden=!isCatalog;free.hidden=isCatalog;updateWrap.hidden=!(type==='Ingredient'||type==='Packaging');
  if(type==='Ingredient'){label.childNodes[0].nodeValue='Ingredient';newBtn.textContent='+ New Ingredient';updateText.textContent='Update normal recipe price only if same/higher';unit.innerHTML='<option>g</option><option>kg</option><option>ml</option><option>L</option><option>pcs</option>';}
  else if(type==='Packaging'){label.childNodes[0].nodeValue='Packaging';newBtn.textContent='+ New Packaging';updateText.textContent='Update normal packaging cost only if same/higher';unit.innerHTML='<option>pcs</option><option>each</option>';}
  else{unit.innerHTML='<option>pcs</option><option>each</option>';document.getElementById('purUpdatePrice').checked=false;}
  renderPurchaseCatalogOptions();
}
function renderPurchaseIngredientOptions(){renderPurchaseCatalogOptions()}
function renderPurchaseDraft(){
  const box=document.getElementById('purItemsList');if(!box)return;box.innerHTML='';
  const itemsTotal=purchaseDraftItems.reduce((sum,x)=>sum+Number(x.amount||0),0);
  const totalEl=document.getElementById('purItemsTotal');if(totalEl)totalEl.textContent=money(itemsTotal);
  const purchaseTotal=document.getElementById('purTotal');if(purchaseTotal)purchaseTotal.value=itemsTotal?Number(itemsTotal.toFixed(2)):0;
  if(!purchaseDraftItems.length){box.innerHTML='<div class="small muted">No items added yet.</div>';return}
  purchaseDraftItems.forEach(x=>{
    const d=document.createElement('div');d.className='purchase-item';
    d.innerHTML='<div><b>'+titleItem(x.item_name||x.ingredient)+'</b><div class="small">'+escapeHtml(x.item_type||'Ingredient')+' • '+(x.packs||1)+' × '+(x.pack_size||x.qty)+' '+x.unit+' = '+x.qty+' '+x.unit+' • '+money(x.amount)+(x.item_type==='Ingredient'?' • '+ingredientUsageLabel(x.ingredient_id):'')+' • Normal price update: '+(x.update_price?'Same/higher only':'No')+'</div></div><button type="button" class="remove-mini">×</button>';
    d.querySelector('button').onclick=()=>{purchaseDraftItems=purchaseDraftItems.filter(y=>y.id!==x.id);renderPurchaseDraft()};box.appendChild(d)
  })
}
function monthLabelFromDate(value){
  const d=new Date(String(value||'')+'T00:00:00');if(Number.isNaN(d.getTime()))return String(value||'Unknown');
  return d.toLocaleDateString(undefined,{month:'long',year:'numeric'});
}
function renderPurchases(){
  const box=document.getElementById('purchasesList');if(!box)return;box.innerHTML='';
  const rows=[...S.purchases].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  if(!rows.length){box.innerHTML='<div class="card muted">No purchases yet.</div>';return}
  let lastMonth='';
  rows.forEach(p=>{
    const m=monthLabelFromDate(p.date);
    if(m!==lastMonth){
      const monthRows=rows.filter(x=>monthLabelFromDate(x.date)===m);
      const total=monthRows.reduce((a,x)=>a+Number(x.total_amount||0),0);
      const h=document.createElement('div');h.className='month-group';h.innerHTML='<span>'+m+'</span><span>'+money(total)+'</span>';box.appendChild(h);lastMonth=m;
    }
    const d=document.createElement('div');d.className='list-item purchase-row';
    const fin=p.finance_status||'Pending laptop sync';
    d.innerHTML='<div class="list-top"><b>'+titleItem(p.supplier||'Vendor')+'</b><span class="money">'+money(p.total_amount)+'</span></div><div>'+(p.invoice_no||'No invoice number')+'</div><div class="small">'+(p.date||'')+(p.time?' • '+p.time:'')+' • '+((p.items||[]).length)+' item(s) • '+titleItem(p.paid_with||'')+'</div><div class="small"><span class="finance-chip">'+fin+'</span></div>';
    d.onclick=()=>openPurchaseDetail(purchaseKey(p));box.appendChild(d)
  })
}
function openPurchaseDetail(id){
  const p=findPhonePurchase(id);if(!p)return;selectedPurchaseId=purchaseKey(p);
  const items=(p.items||[]).map(x=>'<div class="detail-row"><span>'+titleItem(x.ingredient||'Item')+'</span><b>'+(x.packs||1)+' × '+(x.pack_size||x.qty)+' '+x.unit+' = '+x.qty+' '+x.unit+'<br>'+money(x.amount)+'</b></div>').join('');
  document.getElementById('purchaseDetailContent').innerHTML='<div class="card detail-card">'+detailRow('Vendor',titleItem(p.supplier||''))+detailRow('ABN',p.supplier_abn||'—')+detailRow('Invoice / Docket',p.invoice_no||'—')+detailRow('Date / Time',(p.date||'')+(p.time?' '+p.time:''))+detailRow('Paid With',titleItem(p.paid_with||'—'))+detailRow('GST Paid',money(p.gst_paid||0))+detailRow('Total',money(p.total_amount||0))+detailRow('Finance',p.finance_status||'Pending laptop sync')+'</div><div class="card detail-card"><div class="detail-section-title">Items Bought</div>'+(items||'<div class="muted">No items.</div>')+'</div><div class="card small">Receipt attachments are stored on the laptop after sync.</div>';
  go('purchaseDetail');
}
function resetPurchaseForm(){
  editingPurchaseId='';purchaseDraftItems=[];purchaseDraftAttachments=[];
  document.getElementById('purchaseFormTitle').textContent='New Purchase';
  document.getElementById('savePurchaseBtn').textContent='Save Purchase';
  document.getElementById('cancelPurchaseEditBtn').hidden=true;
  renderPurchaseVendorOptions();renderPurchasePaymentOptions();renderPurchaseIngredientOptions();
  document.getElementById('purSupplier').value='';document.getElementById('purABN').value='';
  document.getElementById('purInvoice').value='';document.getElementById('purDate').value=todayIso();
  document.getElementById('purTime').value=new Date().toTimeString().slice(0,5);
  document.getElementById('purGST').value='0';document.getElementById('purTotal').value='0';
  document.getElementById('purPacks').value='1';document.getElementById('purPackSize').value='';document.getElementById('purAmount').value='';
  document.getElementById('purTotalQty').textContent='0';document.getElementById('purAttachment').value='';
  document.getElementById('purAttachmentInfo').textContent='Optional. Photo/PDF transfers to the laptop on Sync Now.';
  renderPurchaseDraft();
}
document.getElementById('newPurchaseBtn').onclick=()=>{resetPurchaseForm();go('newPurchase')};
document.getElementById('purSupplier').addEventListener('change',()=>{const s=selectedVendor();document.getElementById('purABN').value=s?.abn||''});

async function scanPurchaseReceiptCode(){
  if(!('BarcodeDetector' in window)){
    alert('Barcode scanning is not supported by this browser. You can still type the receipt/invoice number manually.');
    return;
  }
  let stream=null,raf=0,stopped=false;
  try{
    const supported=await BarcodeDetector.getSupportedFormats().catch(()=>[]);
    const preferred=['qr_code','code_128','code_39','ean_13','ean_8','upc_a','upc_e','itf','data_matrix','pdf417'];
    const formats=preferred.filter(x=>supported.includes(x));
    const detector=new BarcodeDetector(formats.length?{formats}:{});
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    const wrap=document.createElement('div');
    wrap.id='receiptBarcodeScanner';
    wrap.style.cssText='position:fixed;inset:0;z-index:40000;background:rgba(0,0,0,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px';
    const panel=document.createElement('div');
    panel.style.cssText='width:min(560px,96vw);background:#fff;border-radius:20px;padding:14px';
    panel.innerHTML='<div style="font-size:22px;font-weight:800;margin-bottom:8px">Scan Receipt Barcode / QR</div><div class="small" style="margin-bottom:10px">Point the camera at the barcode or QR code printed on the receipt.</div><video id="receiptScanVideo" autoplay playsinline style="width:100%;max-height:65vh;background:#000;border-radius:14px"></video><div id="receiptScanStatus" class="small" style="margin:10px 0">Looking for a code…</div><button id="receiptScanCancel" type="button" class="secondary wide">Cancel</button>';
    wrap.appendChild(panel);document.body.appendChild(wrap);
    const video=panel.querySelector('#receiptScanVideo'),status=panel.querySelector('#receiptScanStatus');
    video.srcObject=stream;
    await video.play();
    const cleanup=()=>{
      if(stopped)return;stopped=true;
      cancelAnimationFrame(raf);
      if(stream)stream.getTracks().forEach(t=>t.stop());
      wrap.remove();
    };
    panel.querySelector('#receiptScanCancel').onclick=cleanup;
    const loop=async()=>{
      if(stopped)return;
      try{
        if(video.readyState>=2){
          const codes=await detector.detect(video);
          if(codes&&codes.length){
            const raw=String(codes[0].rawValue||'').trim();
            if(raw){
              document.getElementById('purInvoice').value=raw;
              status.textContent='Found: '+raw;
              if(navigator.vibrate)navigator.vibrate(120);
              setTimeout(cleanup,250);
              return;
            }
          }
        }
      }catch(e){}
      raf=requestAnimationFrame(loop);
    };
    loop();
  }catch(err){
    if(stream)stream.getTracks().forEach(t=>t.stop());
    document.getElementById('receiptBarcodeScanner')?.remove();
    alert('Could not start barcode scanner. Please allow camera access, or enter the receipt number manually.\n\n'+(err?.message||''));
  }
}
document.getElementById('scanPurInvoice').onclick=scanPurchaseReceiptCode;

document.getElementById('purNewVendor').onclick=()=>document.getElementById('vendorDialog').showModal();
document.getElementById('cancelVendor').onclick=()=>document.getElementById('vendorDialog').close();
document.getElementById('saveVendor').onclick=()=>{
  const name=document.getElementById('newVendorName').value.trim(),abn=document.getElementById('newVendorABN').value.trim();
  if(!name){alert('Enter vendor name.');return}
  let s=S.suppliers.find(x=>String(x.name||'').toLowerCase()===name.toLowerCase());
  if(!s){s={id:'phone-vendor-'+uid(),name,abn};S.suppliers.push(s)}else if(abn)s.abn=abn;
  renderPurchaseVendorOptions();document.getElementById('purSupplier').value=s.id||s.name;document.getElementById('purABN').value=s.abn||'';
  document.getElementById('newVendorName').value='';document.getElementById('newVendorABN').value='';document.getElementById('vendorDialog').close();save()
};
document.getElementById('openPurchaseItemDialog').onclick=()=>{document.getElementById('purItemType').value='Ingredient';document.getElementById('purFreeItemName').value='';updatePurchaseItemTypeUI();renderPurchaseIngredientOptions();document.getElementById('purIngredient').value='';document.getElementById('purAmount').value='';document.getElementById('purPackSize').value='';document.getElementById('purPacks').value='1';document.getElementById('purUpdatePrice').checked=true;updatePurchaseTotalQty();document.getElementById('purchaseItemDialog').showModal()};
document.getElementById('cancelPurchaseItem').onclick=()=>document.getElementById('purchaseItemDialog').close();
document.getElementById('purItemType').addEventListener('change',()=>{updatePurchaseItemTypeUI();document.getElementById('purIngredient').value='';document.getElementById('purAmount').value='';document.getElementById('purPackSize').value='';updatePurchaseTotalQty();});
function updatePurchaseTotalQty(){
  const packs=Number(document.getElementById('purPacks').value||0),size=Number(document.getElementById('purPackSize').value||0),unit=document.getElementById('purUnit').value;
  const total=packs*size;document.getElementById('purTotalQty').textContent=(Number.isFinite(total)?Math.round(total*100)/100:0)+' '+unit
}
['purPacks','purPackSize','purUnit'].forEach(id=>document.getElementById(id).addEventListener('input',updatePurchaseTotalQty));
function previousPurchasePack(type,item){
  const key=type==='Packaging'?'packaging_id':'ingredient_id';
  const rows=[...(S.purchases||[])].sort((a,b)=>[b.date,b.time,b.created].map(x=>x||'').join(' ').localeCompare([a.date,a.time,a.created].map(x=>x||'').join(' ')));
  const lines=[...purchaseDraftItems].reverse().concat(rows.flatMap(p=>[...(p.items||[])].reverse()));
  for(const line of lines){
    if(String(line[key]||'')!==String(item.id))continue;
    const packs=Number(line.packs||1),size=Number(line.pack_size||0)||Number(line.qty||0)/packs,amount=Number(line.amount);
    if(packs>0&&size>0&&Number.isFinite(amount)&&amount>=0)return {size,unit:line.unit,price:amount/packs};
  }
  return type==='Packaging'?{size:1,unit:'pcs',price:Number(item.total_cost||0)}:{size:Number(item.buy_qty||0),unit:item.buy_unit||'g',price:Number(item.buy_price||0)};
}
function fillPreviousPurchasePrice(){
  const type=document.getElementById('purItemType').value,id=document.getElementById('purIngredient').value;
  const item=(type==='Packaging'?S.packaging||[]:S.ingredients||[]).find(i=>String(i.id)===id);
  const size=document.getElementById('purPackSize'),amount=document.getElementById('purAmount');
  if(!item){size.value='';amount.value='';updatePurchaseTotalQty();return}
  const previous=previousPurchasePack(type,item);
  size.value=previous.size||'';
  document.getElementById('purUnit').value=previous.unit||(type==='Packaging'?'pcs':'g');
  amount.value=(previous.price*Number(document.getElementById('purPacks').value||1)).toFixed(2);
  document.getElementById('purUpdatePrice').checked=true;
  updatePurchaseTotalQty();
}
document.getElementById('purIngredient').addEventListener('change',fillPreviousPurchasePrice);


document.getElementById('purNewIngredient').onclick=()=>{
  const type=document.getElementById('purItemType').value;
  if(type==='Packaging'){
    const name=prompt('New packaging name');if(!name||!name.trim())return;
    const proposed=name.trim();
    let pack=(S.packaging||[]).find(x=>String(x.name||'').toLowerCase()===proposed.toLowerCase());
    if(!pack){pack={id:'phone-pack-'+uid(),name:proposed,total_cost:0,box_price:0,board_price:0,new_packaging:true};S.packaging.push(pack);}
    renderPurchaseCatalogOptions();document.getElementById('purIngredient').value=pack.id;fillPreviousPurchasePrice();save();return;
  }
  const name=prompt('New ingredient name');if(!name||!name.trim())return;
  const proposed=name.trim();
  const exact=S.ingredients.find(i=>String(i.name||'').toLowerCase()===proposed.toLowerCase());
  const finishWithIngredient=(ing)=>{renderPurchaseCatalogOptions();document.getElementById('purIngredient').value=ing.id;fillPreviousPurchasePrice();save();};
  if(exact){finishWithIngredient(exact);return}
  const matches=similarIngredients(proposed);
  const createNew=()=>{const sizeRaw=prompt('Default pack size (optional). Example: 180');if(sizeRaw===null)return;const size=sizeRaw.trim()===''?0:Number(sizeRaw);if(!Number.isFinite(size)||size<0){alert('Enter a valid pack size.');return}const unit=prompt('Unit: g, kg, ml, L or pcs','g')||'g';if(!['g','kg','ml','L','pcs'].includes(unit)){alert('Use g, kg, ml, L or pcs.');return}const ing={id:'phone-ing-'+uid(),name:proposed,buy_qty:size,buy_unit:unit,buy_price:0,stock_qty:0,stock_unit:unit,new_ingredient:true};S.ingredients.push(ing);finishWithIngredient(ing);};
  if(!matches.length){createNew();return}
  const purchaseDialog=document.getElementById('purchaseItemDialog');
  if(purchaseDialog?.open)purchaseDialog.close();
  const restorePurchaseDialog=()=>{if(purchaseDialog&&!purchaseDialog.open)purchaseDialog.showModal();};
  const dlg=seasonalModal('Possible Existing Ingredient','<div class="small" style="margin-bottom:10px">You entered <b>'+escapeHtml(proposed)+'</b>. Choose an existing ingredient if it is the same item. Otherwise create a new one.</div><label>Possible match<select id="dupIngChoice">'+matches.map(x=>'<option value="'+escapeHtml(x.ing.id)+'">'+escapeHtml(x.ing.name)+' — '+escapeHtml(ingredientUsageLabel(x.ing.id))+'</option>').join('')+'</select></label><div class="action-row"><button id="dupUse">Use Existing</button><button id="dupCreate" class="secondary">Create New</button><button id="dupCancel" class="secondary">Cancel</button></div>');
  dlg.card.querySelector('#dupCancel').onclick=()=>{dlg.wrap.remove();restorePurchaseDialog();};
  dlg.card.querySelector('#dupCreate').onclick=()=>{dlg.wrap.remove();createNew();restorePurchaseDialog();};
  dlg.card.querySelector('#dupUse').onclick=()=>{const ing=S.ingredients.find(i=>String(i.id)===String(dlg.card.querySelector('#dupIngChoice').value));if(!ing)return;dlg.wrap.remove();if(confirm('Use "'+ing.name+'" as the same ingredient?\n\nPress OK to rename it to:\n'+proposed+'\n\nPress Cancel to keep its current name.'))ing.name=proposed;finishWithIngredient(ing);restorePurchaseDialog();};
};

document.getElementById('purAddItem').onclick=()=>{
  const type=document.getElementById('purItemType').value;
  let item=null,name='',newIngredient=false,newPackaging=false;
  if(type==='Ingredient'){
    item=S.ingredients.find(i=>i.id===document.getElementById('purIngredient').value);if(!item){alert('Choose an ingredient.');return}
    name=item.name;newIngredient=!!item.new_ingredient;
  }else if(type==='Packaging'){
    item=(S.packaging||[]).find(i=>i.id===document.getElementById('purIngredient').value);if(!item){alert('Choose packaging.');return}
    name=item.name;newPackaging=!!item.new_packaging;
  }else{
    name=document.getElementById('purFreeItemName').value.trim();if(!name){alert('Enter the item name.');return}
  }
  const packs=Number(document.getElementById('purPacks').value||0),packSize=Number(document.getElementById('purPackSize').value||0),qty=packs*packSize,amount=Number(document.getElementById('purAmount').value||0);
  if(!(packs>0)||!(packSize>0)||amount<0){alert('Enter valid quantity, size and amount.');return}
  const line={id:uid(),item_type:type,item_name:name,ingredient:name,packs,pack_size:packSize,qty,unit:document.getElementById('purUnit').value,amount,update_price:(type==='Ingredient'||type==='Packaging')?document.getElementById('purUpdatePrice').checked:false,price_update_policy:'same_or_higher_only',new_ingredient:newIngredient,new_packaging:newPackaging};
  if(type==='Ingredient')line.ingredient_id=item.id;
  if(type==='Packaging')line.packaging_id=item.id;
  purchaseDraftItems.push(line);
  document.getElementById('purchaseItemDialog').close();document.getElementById('purPacks').value='1';document.getElementById('purPackSize').value='';document.getElementById('purAmount').value='';document.getElementById('purFreeItemName').value='';updatePurchaseTotalQty();renderPurchaseDraft();
};
async function fileToSyncAttachment(file){
  if(!file)return null;
  if(file.type.startsWith('image/'))return await new Promise((resolve,reject)=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{try{const max=1400,scale=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);const data=c.toDataURL('image/jpeg',0.72);URL.revokeObjectURL(url);resolve({name:(file.name||'receipt').replace(/\.[^.]+$/,'')+'.jpg',type:'image/jpeg',data_url:data})}catch(e){reject(e)}};img.onerror=reject;img.src=url});
  if(file.size>2500000)throw new Error('This PDF is over 2.5 MB. Please attach it from the laptop instead.');
  return await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve({name:file.name||'receipt.pdf',type:file.type||'application/pdf',data_url:r.result});r.onerror=reject;r.readAsDataURL(file)})
}
document.getElementById('purAttachment').addEventListener('change',async e=>{
  purchaseDraftAttachments=[];const file=e.target.files?.[0];if(!file)return;
  try{const a=await fileToSyncAttachment(file);if(a)purchaseDraftAttachments=[a];document.getElementById('purAttachmentInfo').textContent='Attached: '+file.name+'. It will transfer on Sync Now.'}
  catch(err){alert(err.message);e.target.value=''}
});
document.getElementById('savePurchaseBtn').onclick=()=>{
  const vendor=selectedVendor(),supplier=vendor?.name||'',invoice=document.getElementById('purInvoice').value.trim(),date=document.getElementById('purDate').value||todayIso(),time=document.getElementById('purTime').value||'',total=Number(document.getElementById('purTotal').value||0),gst=Number(document.getElementById('purGST').value||0);
  if(!supplier||!invoice){alert('Vendor and receipt/invoice number are required.');return}
  if(!purchaseDraftItems.length){alert('Add at least one purchased item.');return}
  const paidSel=document.getElementById('purPaidWith'),opt=paidSel.options[paidSel.selectedIndex],paidWith=opt?.dataset?.name||opt?.textContent||'Cash',paidType=opt?.dataset?.type||'';
  const existing=editingPurchaseId?findPhonePurchase(editingPurchaseId):null;
  const p={...(existing||{}),phone_sync_id:existing?purchaseKey(existing):uid(),supplier,supplier_abn:document.getElementById('purABN').value.trim(),invoice_no:invoice,date,time,gst_paid:gst,total_amount:total,paid_with:paidWith,paid_with_id:paidSel.value,paid_with_type:paidType,items:purchaseDraftItems.map(x=>({...x})),attachments:purchaseDraftAttachments.length?purchaseDraftAttachments.map(x=>({...x})):(existing?.attachments||[]),created:existing?.created||nowIso(),modified_at:nowIso()};
  if(existing){const i=S.purchases.findIndex(x=>purchaseKey(x)===purchaseKey(existing));if(i>=0)S.purchases[i]=p}else S.purchases.unshift({...p,attachment_count:p.attachments.length});
  markPurchase(p);save();alert(existing?'Purchase updated on phone. Sync to update laptop and Finance.':'Purchase saved on phone. Sync to update laptop and Finance.');resetPurchaseForm();go('purchases')
};
function editPhonePurchase(id){
  const p=findPhonePurchase(id);if(!p)return;editingPurchaseId=purchaseKey(p);
  renderPurchaseVendorOptions();renderPurchasePaymentOptions();
  let vendor=S.suppliers.find(s=>String(s.name||'').toLowerCase()===String(p.supplier||'').toLowerCase());
  if(!vendor){vendor={id:'phone-vendor-'+uid(),name:p.supplier||'Vendor',abn:p.supplier_abn||''};S.suppliers.push(vendor);renderPurchaseVendorOptions()}
  document.getElementById('purSupplier').value=vendor.id||vendor.name;document.getElementById('purABN').value=p.supplier_abn||vendor.abn||'';
  document.getElementById('purInvoice').value=p.invoice_no||'';document.getElementById('purDate').value=p.date||todayIso();document.getElementById('purTime').value=p.time||'';
  document.getElementById('purGST').value=Number(p.gst_paid||0);document.getElementById('purTotal').value=Number(p.total_amount||0);
  const payOpt=[...document.getElementById('purPaidWith').options].find(o=>(o.dataset.name||o.textContent)===p.paid_with||o.value===p.paid_with_id);if(payOpt)document.getElementById('purPaidWith').value=payOpt.value;
  purchaseDraftItems=(p.items||[]).map(x=>({...x}));purchaseDraftAttachments=[];renderPurchaseDraft();
  document.getElementById('purchaseFormTitle').textContent='Edit Purchase';document.getElementById('savePurchaseBtn').textContent='Update Purchase';document.getElementById('cancelPurchaseEditBtn').hidden=false;go('newPurchase')
}
document.getElementById('editPurchaseBtn').onclick=()=>editPhonePurchase(selectedPurchaseId);
document.getElementById('cancelPurchaseEditBtn').onclick=()=>{resetPurchaseForm();go('purchases')};
document.getElementById('deletePurchaseBtn').onclick=()=>{
  const p=findPhonePurchase(selectedPurchaseId);if(!p)return;
  if(!confirm('Delete purchase '+(p.invoice_no||'')+' from '+(p.supplier||'vendor')+'? It will be deleted from the laptop and Finance after sync.'))return;
  const id=purchaseKey(p);S.purchases=S.purchases.filter(x=>purchaseKey(x)!==id);markPurchase({...p,phone_sync_id:id,_deleted:true,modified_at:nowIso()});save();go('purchases')
};

function dashboardRows85(kind,now=new Date()){
 const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const tomorrow=new Date(now);tomorrow.setDate(now.getDate()+1);const week=new Date(now);week.setDate(now.getDate()+7);
 const t=day(now),n=day(tomorrow),w=day(week);
 const active=(S.orders||[]).filter(o=>!o._deleted&&!o.local_reconciled_archive&&['confirmed','in progress','preparing','ready','ready for pickup','ready for delivery'].includes(String(o.workflow_status||o.status||'').toLowerCase()));
 const due=o=>String(o.date||o.delivery_date||'').slice(0,10);
 let rows=active.filter(o=>kind==='today'?due(o)===t:kind==='tomorrow'?due(o)===n:kind==='week'?due(o)>=t&&due(o)<=w:kind==='next'?due(o)>=t:kind==='pending'?Number(o.price||0)-Number(o.deposit||0)>0.01:true);
 rows.sort((a,b)=>due(a).localeCompare(due(b)));if(kind==='next'&&rows.length)rows=rows.filter(o=>due(o)===due(rows[0]));return rows;
}
function renderHome(){
 const root=document.getElementById('homeSummary');root.innerHTML='';
 const quotes=(S.orders||[]).filter(o=>!o._deleted&&!o.local_reconciled_archive&&String(o.workflow_status||o.status||'').toLowerCase()==='quotation').length;
 const changes=Object.keys(S.changes.orders).length+Object.keys(S.changes.customers).length+Object.keys(S.changes.purchases||{}).length+(S.seasonalDirty?1:0);
 for(const [kind,label] of [['active','Active orders'],['today','Due today'],['tomorrow','Due tomorrow'],['week','Due next 7 days'],['next','Next delivery / pickup'],['pending','Pending payment orders']]){
  const rows=dashboardRows85(kind),details=document.createElement('details');details.className='list-item';
  const head=document.createElement('summary');head.textContent=label+' — '+rows.length;details.appendChild(head);
  if(!rows.length){const p=document.createElement('p');p.textContent='No matching orders';details.appendChild(p);}
  for(const o of rows){const p=document.createElement('p');p.style.whiteSpace='pre-line';p.textContent=[o.customer+' | '+(o.order_reference||o.order_no||''),o.item+' × '+(o.quantity||1),String(o.date||o.delivery_date||'')+' '+(o.delivery_time||o.pickup_time||o.time||'')+' • '+(o.delivery_needed?'Delivery':'Pickup'), 'Total '+money(Number(o.price||0))+' • Paid '+money(Number(o.deposit||0))+' • Due '+money(Math.max(0,Number(o.price||0)-Number(o.deposit||0)))].join('\n');details.appendChild(p);}
  root.appendChild(details);
 }
 for(const [label,value] of [['Quotes',quotes],['Recipes',S.recipes.length],['Changes waiting for laptop',changes]]){const d=document.createElement('div');d.className='list-item';d.textContent=label+' — '+value;root.appendChild(d);}
}
function syncQueueRows(){
  const rows=[];
  for(const [id,o] of Object.entries(S.changes.orders||{}))rows.push({group:'Orders',id,title:[o.order_reference||o.order_no||o.quote_no||id,o.customer].filter(Boolean).join(' — '),detail:[o._deleted?'Deletion pending':o.workflow_status||o.status||'Order update',o.item,o.modified_at||o.sync_modified_at].filter(Boolean).join(' • ')});
  for(const [id,c] of Object.entries(S.changes.customers||{}))rows.push({group:'Customers',id,title:c.business_name||c.name||id,detail:c.modified_at||'Customer update'});
  for(const [id,p] of Object.entries(S.changes.purchases||{}))rows.push({group:'Purchases',id,title:[p.supplier,p.invoice_no].filter(Boolean).join(' — ')||id,detail:[p._deleted?'Deletion pending':money(p.total_amount||0),p.modified_at||p.date].filter(Boolean).join(' • ')});
  if(S.seasonalDirty)rows.push({group:'Seasonal menus',id:'seasonal',title:'Seasonal menu changes',detail:(S.seasonal_menus||[]).map(m=>m.name).filter(Boolean).join(', ')});
  return rows;
}
function openCustomerRecoveryReview(){
  const norm=x=>String(x||'').trim().replace(/\s+/g,' ').toLowerCase();
  const {wrap,card}=seasonalModal('Review pending customers','<p class="small">Use the laptop record only after comparing details. The original phone change is saved in a recovery copy. No laptop customer is deleted.</p><div id="customerReviewRows"></div><button id="customerReviewClose" class="secondary" style="width:100%">Close</button>');
  const list=card.querySelector('#customerReviewRows');
  for(const [id,c] of Object.entries(S.changes.customers||{})){
    const remote=(S.customerReviewCopies||[]).filter(r=>[r.phone_sync_id,r.id].includes(id)||norm(r.name)===norm(c.name)&&norm(c.name));
    const d=document.createElement('div');d.className='card';const h=document.createElement('b');h.textContent=c.name||c.business_name||id;d.appendChild(h);
    const describe=r=>['name','business_name','phone','email','address','social','note','abn','contact_person','billing_address','delivery_address','po_reference','customer_type','flagged'].map(k=>k+': '+String(r[k]??'')).join('\n');
    const p=document.createElement('p');p.style.whiteSpace='pre-wrap';p.textContent='PHONE\n'+describe(c);d.appendChild(p);
    if(!remote.length){const msg=document.createElement('p');msg.textContent='No matching laptop customer in the last snapshot. Sync again; do not discard this change.';d.appendChild(msg);}
    for(const r of remote){
      const target=r.phone_sync_id||r.id;if(!target)continue;
      const p=document.createElement('p');p.style.whiteSpace='pre-wrap';p.textContent='LAPTOP\n'+describe(r);d.appendChild(p);
      const btn=document.createElement('button');btn.textContent='Use this laptop customer';d.appendChild(btn);
      btn.onclick=()=>{
        if(!confirm('Keep the selected laptop customer details? The pending phone copy will be archived, not sent. No laptop records will be deleted.'))return;
        if(S.changes.customers[id]?.customer_change_id!==c.customer_change_id){alert('This customer changed. Reopen review.');return;}
        try{
          backupOrders('before customer conflict resolution');
          const before=JSON.stringify(S);
          const archiveKey='sugar_customer_review_'+Date.now()+'_'+uid();
          storageWrite(archiveKey,JSON.stringify({phone:c,laptop:r,resolved_at:nowIso()}));
          try{
            delete S.changes.customers[id];
            S.customers=(S.customers||[]).filter(x=>![id,target].includes(x.phone_sync_id||x.id));
            S.customers.push(JSON.parse(JSON.stringify(r)));
            S.customerSyncConflicts=(S.customerSyncConflicts||[]).filter(x=>x.id!==id);
            storageWrite(KEY,JSON.stringify(S));
          }catch(e){S=JSON.parse(before);throw e;}
          wrap.remove();renderAll();openCustomerRecoveryReview();
        }catch(e){alert('Recovery not completed: '+e.message);}
      };
    }
    list.appendChild(d);
  }
  if(!list.children.length)list.textContent='No customer changes waiting.';
  card.querySelector('#customerReviewClose').onclick=()=>wrap.remove();
}
function showPendingSyncQueue(){
  const rows=syncQueueRows();
  const {wrap,card}=seasonalModal('Waiting to sync — '+rows.length,'<p class="small">Changes remain here until the laptop acknowledges them.</p><div id="pendingSyncRows"></div><button id="pendingSyncNow" style="width:100%;margin:12px 0">Sync Now</button><button id="pendingSyncClose" class="secondary" style="width:100%">Close</button>');
  const list=card.querySelector('#pendingSyncRows');
  if(!rows.length)list.textContent='No changes waiting.';
  for(const group of ['Orders','Customers','Purchases','Seasonal menus']){
    const items=rows.filter(r=>r.group===group);if(!items.length)continue;
    const h=document.createElement('h3');h.textContent=group+' ('+items.length+')';list.appendChild(h);
    for(const item of items){const d=document.createElement('div');d.className='card';d.style.marginBottom='8px';const title=document.createElement('b');title.textContent=item.title;const detail=document.createElement('p');detail.className='small';detail.textContent=item.detail||'Waiting for laptop acknowledgement';d.append(title,detail);list.appendChild(d);}
  }
  const conflicts=[...(S.orderSyncConflicts||[]),...(S.customerSyncConflicts||[]),...(S.purchaseSyncConflicts||[]),...(S.seasonalSyncConflict?[S.seasonalSyncConflict]:[])];
  for(const c of conflicts){const p=document.createElement('p');p.style.color='#a01644';p.textContent='Needs review: '+(typeof c==='string'?c:[c.reference||c.id||'',c.reason||c.message||'Conflict'].filter(Boolean).join(' — '));list.appendChild(p);}
  const customerReview=document.createElement('button');customerReview.className='secondary';customerReview.style.cssText='width:100%;margin-bottom:8px';customerReview.textContent='Review customer conflicts';customerReview.onclick=()=>{wrap.remove();openCustomerRecoveryReview();};if(Object.keys(S.changes.customers||{}).length)card.querySelector('#pendingSyncNow').before(customerReview);
  const orderReview=document.createElement('button');orderReview.className='secondary';orderReview.style.cssText='width:100%;margin-bottom:8px';orderReview.textContent='Review order conflicts';orderReview.onclick=()=>{wrap.remove();reviewOrderBtn.click();};if(Object.keys(S.changes.orders||{}).length)card.querySelector('#pendingSyncNow').before(orderReview);
  card.querySelector('#pendingSyncClose').onclick=()=>wrap.remove();
  card.querySelector('#pendingSyncNow').onclick=()=>{wrap.remove();document.getElementById('syncNow').click();};
}
var autoSyncTimer,autoSyncBusy=false,autoSyncReady=false;
function scheduleOrderAutoSync(){
  if(!autoSyncReady||!S.autoOrderSync||autoSyncBusy||!S.lan?.token||!S.lan?.server||!Object.keys(S.changes.orders||{}).length)return;
  clearTimeout(autoSyncTimer);
  autoSyncTimer=setTimeout(()=>{
    if(!S.autoOrderSync||autoSyncBusy||!Object.keys(S.changes.orders||{}).length||document.visibilityState!=='visible'||navigator.onLine===false)return;
    if(S.orderCart?.active||document.querySelector('.seasonal-modal-stack,#quoteOverlay,#posReceiptOverlay')||!['home','orders','orderDetail','sync'].includes(activePageId()))return;
    const fingerprint=JSON.stringify(Object.values(S.changes.orders||{}).map(o=>o.sync_change_id||'').sort());
    if(sessionStorage.getItem('sugar_auto_sync_last_attempt')===fingerprint)return;
    sessionStorage.setItem('sugar_auto_sync_last_attempt',fingerprint);
    document.getElementById('syncNow').click();
  },1000);
}
function renderSync(){const changes=Object.keys(S.changes.orders).length+Object.keys(S.changes.customers).length+Object.keys(S.changes.purchases||{}).length+(S.seasonalDirty?1:0);const paired=!!(S.lan&&S.lan.token&&S.lan.server);document.getElementById('wifiNotPaired').hidden=paired;document.getElementById('wifiPaired').hidden=!paired;if(paired){document.getElementById('pairedLaptop').textContent='Paired laptop: '+S.lan.server;document.getElementById('pairedServer').value=S.lan.server}else{document.getElementById('lanServer').value=S.lan?.server||'';document.getElementById('lanDeviceName').value=S.lan?.device_name||''}
  document.getElementById('syncStatus').innerHTML=`<p><b>Last successful sync:</b> ${S.last_sync}</p><p><b>Business ABN synced:</b> ${S.business?.abn||'Not received from laptop yet'}</p><p><b>Changes waiting for laptop:</b> ${changes}</p><p><b>Phone history:</b> All orders — including historical orders</p><p><b>Connection:</b> ${paired?'Paired — no code needed':'Not paired yet'}</p>`;const waiting=Object.values(S.changes.orders||{});const status=document.getElementById('syncStatus');if(waiting.length){const p=document.createElement('p');p.textContent='Orders waiting: '+waiting.map(o=>[o.order_reference||o.order_no||o.phone_sync_id,o.customer||'',o.workflow_status||o.status||''].join(' — ')).join('; ');status.appendChild(p);}const unresolved=(S.orderSyncConflicts||[]).length;
  const advancedReview=document.getElementById('syncConflictNotice');
  if(advancedReview){advancedReview.hidden=!unresolved;advancedReview.textContent=unresolved+' order change(s) need attention. Both copies are saved. Open Advanced settings only if needed.';}
  const badge=document.getElementById('syncBadge');badge.textContent=changes?`${changes} waiting`:(paired?'Paired':'Offline ready');badge.style.cursor='pointer';badge.setAttribute('role','button');badge.tabIndex=0;badge.onclick=showPendingSyncQueue;badge.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showPendingSyncQueue();}};}

const SEASONAL_SIZES={
  'Cupcakes':['4 pcs','6 pcs','12 pcs'],
  'Cupcake Bouquet':['7 pcs','12 pcs','19 pcs'],
  'Donuts':['4 pcs','6 pcs','8 pcs','10 pcs','12 pcs','15 pcs','24 pcs'],
  'Donut Tower':['Mini Tower','Regular Tower'],
  'Cakesicles':['4 pcs','6 pcs','12 pcs','24 pcs'],
  'Cake Pops':['6 pcs','12 pcs','24 pcs'],
  'Brownies':['4 pcs','6 pcs','9 pcs','12 pcs']
};
function seasonalMenuById(id){return (S.seasonal_menus||[]).find(x=>String(x.id)===String(id))||null}
function seasonalProductById(menu,id){return (menu?.products||[]).find(x=>String(x.id)===String(id))||null}
function phoneBaseUnit(q,u){
  q=Number(q||0);u=String(u||'');
  if(u==='kg')return [q*1000,'g'];
  if(u==='L')return [q*1000,'ml'];
  return [q,u];
}
function seasonalIngredientCost(line){
  const ing=(S.ingredients||[]).find(x=>String(x.id)===String(line?.ingredient_id));
  if(!ing)return 0;
  const [bq,bu]=phoneBaseUnit(ing.buy_qty,ing.buy_unit||'g');
  const [uq,uu]=phoneBaseUnit(line.qty,line.unit||ing.buy_unit||'g');
  if(!bq||bu!==uu)return 0;
  return Number(ing.buy_price||0)/bq*uq;
}
function seasonalPackQty(label){
  const m=String(label||'').match(/(\d+)/);
  return m?Number(m[1]):0;
}
function seasonalDonutUnitCost(kind){
  const want=String(kind||'').toLowerCase().startsWith('ring')?'ring':'bomboloni';
  let max=0;
  Object.entries(S.donut_world||{}).forEach(([key,cfg])=>{
    cfg=cfg||{};
    const k=String(cfg.kind||String(key).split('|')[0]||'').trim().toLowerCase();
    if(k!==want)return;
    const dough=(S.recipes||[]).find(r=>String(r.id)===String(cfg.dough_recipe_id)) || (S.recipes||[]).find(r=>String(r.name||'').trim().toLowerCase()===String(cfg.dough_recipe||'').trim().toLowerCase());
    const fill=(S.recipes||[]).find(r=>String(r.id)===String(cfg.filling_recipe_id)) || (S.recipes||[]).find(r=>String(r.name||'').trim().toLowerCase()===String(cfg.filling_recipe||'').trim().toLowerCase());
    const dc=dough?Number(dough.base_cost||0)*(Number(cfg.dough_g_per_piece||0)/Math.max(1,Number(dough.base_weight_g||500))):0;
    const fc=fill?Number(fill.base_cost||0)*(Number(cfg.filling_g_per_piece||0)/Math.max(1,Number(fill.base_weight_g||500))):0;
    max=Math.max(max,dc+fc);
  });
  return max;
}
function seasonalVariantCost(v){
  const donutType=String(v?.donut_box_type||'').trim();
  const towerSize=String(v?.tower_size||'').trim();
  const autoTower=!!towerSize||!!v?.auto_tower_cost;
  const autoDonut=!!donutType||!!v?.auto_donut_cost;
  let recipe=0;
  if(autoTower){
    const mode=String(towerSize).toLowerCase();
    const regularUnit=seasonalDonutUnitCost('ring');
    const miniUnit=regularUnit*0.68;
    if(mode.startsWith('mixed')){
      const regularQty=Math.max(0,Number(v?.regular_donut_count||0));
      const miniQty=Math.max(0,Number(v?.mini_donut_count||0));
      recipe=(regularUnit*regularQty)+(miniUnit*miniQty);
    }else{
      const qty=Math.max(0,Number(v?.donut_count||0));
      recipe=(mode.startsWith('mini')?miniUnit:regularUnit)*qty;
    }
  }else if(autoDonut){
    const kind=donutType.toLowerCase().startsWith('ring')?'ring':'bomboloni';
    recipe=seasonalDonutUnitCost(kind)*seasonalPackQty(v?.size_label);
  }else{
    const r=(S.recipes||[]).find(x=>String(x.id)===String(v?.base_recipe_id));
    const grams=Math.max(0,Number(v?.recipe_amount_g||0));
    recipe=r&&grams>0?Number(r.base_cost||0)*(grams/Math.max(1,Number(r.base_weight_g||500))):0;
  }
  const extras=(v?.extra_ingredients||[]).reduce((sum,x)=>sum+seasonalIngredientCost(x),0);
  const pack=(v?.packaging||[]).reduce((sum,x)=>{
    const p=(S.packaging||[]).find(y=>String(y.id)===String(x.packaging_id));
    return sum+(p?packUnit92(p)*1.05*Math.max(0,Number(x.quantity||1)):0);
  },0);
  const other=Math.max(0,Number(v?.other_cost||0));
  const total=recipe+extras+pack+other;
  return {recipe,extras,pack,other,total,suggested:total>0?Math.ceil(total*2.0):0};
}
function seasonalModal(title,body){
  const parent=document.querySelector('.seasonal-modal-stack:last-of-type');
  const wrap=document.createElement('div');wrap.className='seasonal-modal-stack';
  wrap.style.cssText='position:fixed;inset:0;z-index:30000;background:rgba(35,22,28,.68);padding:14px;overflow:auto';
  const card=document.createElement('div');card.style.cssText='background:#fff;border-radius:22px;padding:18px;max-width:560px;width:100%;margin:24px auto;box-sizing:border-box;overflow-wrap:anywhere';
  card.innerHTML='<div style="font-size:24px;font-weight:900;margin-bottom:14px">'+escapeHtml(title)+'</div>'+body;
  card.querySelectorAll('label').forEach(el=>{el.style.display='block';el.style.marginBottom='12px';});card.querySelectorAll('input,select,textarea').forEach(el=>{el.style.width='100%';el.style.maxWidth='100%';el.style.boxSizing='border-box';el.style.display='block';});
  wrap.appendChild(card);document.body.appendChild(wrap);return {wrap,card};
}
function seasonalMarkChanged(){S.seasonalDirty=true;S.seasonalChangeId=uid();storageWrite(KEY,JSON.stringify(S));renderSeasonalMenus()}
function renderSeasonalMenus(){
  const list=document.getElementById('seasonalMenusList');if(!list)return;
  list.innerHTML='';
  const rows=[...(S.seasonal_menus||[])].sort((a,b)=>String(a.start_date||'').localeCompare(String(b.start_date||'')));
  rows.forEach(m=>{
    const d=document.createElement('div');d.className='list-item';
    const products=(m.products||[]);
    const variantCount=products.reduce((n,p)=>n+(p.variants||[]).length,0);
    let productHtml='';
    products.forEach(p=>{
      const variants=(p.variants||[]).map(v=>{
        const c=seasonalVariantCost(v),price=Number(v.menu_price||0);
        return '<div class="small" style="padding:6px 0;border-top:1px solid #f5d5e2"><b>'+escapeHtml(v.size_label||'')+'</b> • Cost '+money(c.total)+' • Suggested '+money(c.suggested)+' • Menu '+(price?money(price):'—')+'</div>';
      }).join('');
      productHtml+='<div class="card" style="margin:10px 0;padding:12px"><div class="list-top"><b>'+escapeHtml(p.name||'Seasonal Product')+'</b><span class="status">'+escapeHtml(p.type||'')+'</span></div>'+variants+'<button class="secondary seasonal-edit-product" data-menu="'+escapeHtml(m.id)+'" data-product="'+escapeHtml(p.id)+'" type="button">Edit Product</button></div>';
    });
    d.innerHTML='<div class="list-top"><b>'+escapeHtml(m.name||'Seasonal Menu')+'</b><span class="status">'+escapeHtml(m.status||'Draft')+'</span></div>'+
      '<div class="small">'+escapeHtml((m.start_date||'')+' → '+(m.end_date||''))+' • '+products.length+' product'+(products.length===1?'':'s')+' • '+variantCount+' size'+(variantCount===1?'':'s')+'</div>'+
      (m.notes?'<div class="small">'+escapeHtml(m.notes)+'</div>':'')+
      '<div class="action-row" style="margin-top:10px"><button class="secondary seasonal-edit-menu" data-id="'+escapeHtml(m.id)+'">Edit Menu</button><button class="seasonal-add-product" data-id="'+escapeHtml(m.id)+'">+ Product</button><button class="secondary seasonal-duplicate-menu" data-id="'+escapeHtml(m.id)+'">Duplicate</button></div>'+
      productHtml;
    list.appendChild(d);
  });
  if(!rows.length)list.innerHTML='<div class="card muted">No seasonal menus yet. Create Christmas, Valentine’s Day, New Year or any other limited menu.</div>';
  list.querySelectorAll('.seasonal-edit-menu').forEach(b=>b.onclick=()=>openSeasonalMenuForm(b.dataset.id));
  list.querySelectorAll('.seasonal-add-product').forEach(b=>b.onclick=()=>openSeasonalProductForm(b.dataset.id,''));
  list.querySelectorAll('.seasonal-edit-product').forEach(b=>b.onclick=()=>openSeasonalProductForm(b.dataset.menu,b.dataset.product));
  list.querySelectorAll('.seasonal-duplicate-menu').forEach(b=>b.onclick=()=>duplicateSeasonalMenu(b.dataset.id));
}

function openSeasonalCartPicker(){
  syncOrderCartCustomerFromUI();
  const cust=orderCartCustomer();if(!cust){alert('Choose the customer first.');return}
  const menus=(S.seasonal_menus||[]).filter(m=>!['archived','ended'].includes(String(m.status||'').toLowerCase()));
  if(!menus.length){alert('Create a seasonal menu first.');return}
  const {wrap,card}=seasonalModal('Add Seasonal Item to New Order',
    '<div class="form mobile-stack">'+
      '<label>Seasonal Menu<select id="scMenu">'+menus.map(m=>'<option value="'+escapeHtml(m.id)+'">'+escapeHtml(m.name||'Seasonal Menu')+'</option>').join('')+'</select></label>'+
      '<label>Seasonal Item<select id="scItem"></select></label>'+
      '<label>Quantity<input id="scQty" type="number" min="1" step="1" value="1"></label>'+
    '</div>'+
    '<div id="scSummary" class="price-card" style="margin-top:14px"></div>'+
    '<div class="action-row mobile-actions"><button id="scAdd">Add Seasonal Item to Order</button><button id="scCancel" class="secondary">Cancel</button></div>'
  );
  const itemMap=new Map();
  const refreshItems=()=>{
    itemMap.clear();
    const menu=seasonalMenuById(card.querySelector('#scMenu').value),sel=card.querySelector('#scItem');sel.innerHTML='';
    (menu?.products||[]).forEach(p=>(p.variants||[]).forEach(v=>{
      const key=p.id+'|'+v.id,c=seasonalVariantCost(v),price=Number(v.menu_price||0);
      itemMap.set(key,{menu,p,v,c,price});
      const o=document.createElement('option');o.value=key;o.textContent=p.name+' — '+v.size_label;sel.appendChild(o);
    }));
    refreshSummary();
  };
  const refreshSummary=()=>{
    const x=itemMap.get(card.querySelector('#scItem').value),q=Math.max(1,Number(card.querySelector('#scQty').value||1)),box=card.querySelector('#scSummary');
    if(!x){box.innerHTML='<div class="small">No seasonal item available in this menu.</div>';return}
    box.innerHTML='<div><span>Product cost (excl. packaging)</span><b>'+money((x.c.total-x.c.pack)*q)+'</b></div><div><span>Packaging (+5%)</span><b>'+money(x.c.pack*q)+'</b></div><div><span>Total cost</span><b>'+money(x.c.total*q)+'</b></div><div><span>Customer Price</span><b>'+money(x.price*q)+'</b></div><div><span>Profit</span><b>'+money((x.price-x.c.total)*q)+'</b></div>';
  };
  card.querySelector('#scMenu').onchange=refreshItems;card.querySelector('#scItem').onchange=refreshSummary;card.querySelector('#scQty').oninput=refreshSummary;
  card.querySelector('#scCancel').onclick=()=>wrap.remove();
  card.querySelector('#scAdd').onclick=()=>{
    const x=itemMap.get(card.querySelector('#scItem').value),q=Math.max(1,Math.round(Number(card.querySelector('#scQty').value||1)));
    if(!x){alert('Choose a seasonal item.');return}
    if(!(x.price>0)){alert('Set the final menu price for this seasonal size first.');return}
    const latest=seasonalVariantCost(x.v);x.c=latest;x.price=Number(x.v.menu_price||0);const cost=latest.total*q,price=x.price*q,label=x.p.name+' - '+x.v.size_label;
    const item={product_type:'Seasonal',item:label,quantity:q,target_weight_g:0,base_cost:cost,cost,packaging_type:'Seasonal',packaging_cost:Number(x.c.pack||0)*q,packaging_items:(x.v.packaging||[]).map(r=>{const p=S.packaging.find(p=>String(p.id)===String(r.packaging_id));return p?{id:p.id,name:p.name,quantity:Number(r.quantity||1)*q,unit_cost:packUnit92(p)}:null;}).filter(Boolean),customisation:0,delivery_needed:false,delivery_charge:0,deposit:0,price,note:'',seasonal_menu_name:x.menu.name,seasonal_product_name:x.p.name,seasonal_size:x.v.size_label,items:[{id:uid(),item:label,item_type:'Seasonal',quantity:q,price,base_cost:cost,cost,packaging_cost:Number(x.c.pack||0)*q,seasonal_menu_name:x.menu.name,seasonal_product_name:x.p.name,seasonal_size:x.v.size_label}]};
    autoCartPack92(item);S.orderCart.items.push(item);storageWrite(KEY,JSON.stringify(S));wrap.remove();renderOrderCart();go('orderCart');
  };
  refreshItems();
}
function openSeasonalOrder(){
  const menus=(S.seasonal_menus||[]).filter(m=>!['archived','ended'].includes(String(m.status||'').toLowerCase()));if(!menus.length){alert('Create a seasonal menu first.');return}
  const custs=[...(S.customers||[])].sort((x,y)=>String(x.business_name||x.name||'').localeCompare(String(y.business_name||y.name||'')));
  const dlg=seasonalModal('Create Seasonal Order','<label>Customer<select id="soCustomer"><option value="">Choose customer</option>'+custs.map(c=>'<option value="'+escapeHtml(customerKey(c))+'">'+escapeHtml(c.business_name||c.name||'Customer')+'</option>').join('')+'</select></label><label>Seasonal Menu<select id="soMenu">'+menus.map(m=>'<option value="'+escapeHtml(m.id)+'">'+escapeHtml(m.name)+'</option>').join('')+'</select></label><label>Seasonal Item<select id="soItem"></select></label><label>Quantity<input id="soQty" type="number" min="1" step="1" value="1"></label><button id="soAdd" class="secondary wide">+ Add Item</button><div id="soCart" class="card"></div><div id="soTotals" class="price-card"></div><div class="action-row"><button id="soSave">Save Quotation</button><button id="soCancel" class="secondary">Cancel</button></div>');
  const wrap=dlg.wrap,card=dlg.card,cartItems=[];
  if(S.orderCart?.active){const cc=orderCartCustomer();if(cc)card.querySelector('#soCustomer').value=customerKey(cc);}
  const refreshItems=()=>{const menu=seasonalMenuById(card.querySelector('#soMenu').value),sel=card.querySelector('#soItem');sel.innerHTML='';(menu?.products||[]).forEach(p=>(p.variants||[]).forEach(v=>{const c=seasonalVariantCost(v),price=Number(v.menu_price||0),o=document.createElement('option');o.value=p.id+'|'+v.id;o.textContent=p.name+' — '+v.size_label+' — '+money(price)+' (cost '+money(c.total)+')';sel.appendChild(o)}))};
  const refreshCart=()=>{const box=card.querySelector('#soCart');box.innerHTML='<b>Order Items</b>';let cost=0,price=0;cartItems.forEach((x,i)=>{cost+=x.cost*x.qty;price+=x.price*x.qty;const d=document.createElement('div');d.className='receipt-line';d.innerHTML='<span>'+escapeHtml(x.label)+' × '+x.qty+'</span><b>'+money(x.price*x.qty)+'</b><button class="remove-mini" type="button">×</button>';d.querySelector('button').onclick=()=>{cartItems.splice(i,1);refreshCart()};box.appendChild(d)});card.querySelector('#soTotals').innerHTML='<div><span>Total Cost</span><b>'+money(cost)+'</b></div><div><span>Customer Total</span><b>'+money(price)+'</b></div><div><span>Profit</span><b>'+money(price-cost)+'</b></div>'};
  card.querySelector('#soMenu').onchange=refreshItems;refreshItems();refreshCart();card.querySelector('#soCancel').onclick=()=>wrap.remove();
  card.querySelector('#soAdd').onclick=()=>{const menu=seasonalMenuById(card.querySelector('#soMenu').value),val=card.querySelector('#soItem').value;if(!menu||!val)return;const parts=val.split('|'),p=seasonalProductById(menu,parts[0]),v=(p?.variants||[]).find(x=>String(x.id)===String(parts[1]));if(!p||!v)return;const qty=Math.max(1,Math.round(Number(card.querySelector('#soQty').value||1))),c=seasonalVariantCost(v),price=Number(v.menu_price||0);if(price<=0){alert('Set the final menu price for this seasonal size first.');return}cartItems.push({menu,p,v,qty,cost:c.total,packaging:c.pack,price,label:p.name+' - '+v.size_label});refreshCart()};
  card.querySelector('#soSave').onclick=()=>{const ck=card.querySelector('#soCustomer').value,cust=(S.customers||[]).find(c=>customerKey(c)===ck);if(!cust){alert('Choose a customer.');return}if(!cartItems.length){alert('Add at least one seasonal item.');return}const totalCost=cartItems.reduce((n,x)=>n+x.cost*x.qty,0),totalPrice=cartItems.reduce((n,x)=>n+x.price*x.qty,0),orderNo=nextSequentialRef('order_no','ORD-',1001);const items=cartItems.map(x=>({id:uid(),item:x.label,item_type:'Seasonal',quantity:x.qty,price:Number((x.price*x.qty).toFixed(2)),base_cost:Number((x.cost*x.qty).toFixed(2)),cost:Number((x.cost*x.qty).toFixed(2)),packaging_cost:Number((x.packaging*x.qty).toFixed(2)),seasonal_menu_name:x.menu.name,seasonal_product_name:x.p.name,seasonal_size:x.v.size_label}));const o={...customerSnapshot(cust),phone_sync_id:uid(),order_no:orderNo,quote_no:orderNo,quote_created_date:todayIso(),customer:cust.name||cust.contact_person||cust.business_name||'',item:items.map(x=>x.item).slice(0,3).join(' + '),items,quantity:items.reduce((n,x)=>n+Number(x.quantity||0),0),target_weight_g:0,product_type:'Seasonal',date:todayIso(),base_cost:totalCost,cost:totalCost,packaging_type:'Seasonal / Multiple',packaging_cost:items.reduce((n,x)=>n+Number(x.packaging_cost||0),0),customisation:0,delivery_needed:false,delivery_charge:0,price:totalPrice,deposit:0,status:'Quotation',minimum_deposit_required:minimumConfirmDeposit(totalPrice,totalCost),workflow_status:'',note:'Seasonal quotation',created:todayIso(),modified_at:nowIso()};if(S.orderCart?.active){wrap.remove();addBuiltOrderToCart(o,'Seasonal');return}S.orders.unshift(o);markOrder(o);storageWrite(KEY,JSON.stringify(S));save();wrap.remove();alert('Seasonal quotation saved as '+orderNo+'.');go('orders')};
}
document.getElementById('createSeasonalOrderBtn').onclick=openSeasonalOrder;
function openSeasonalMenuForm(id=''){
  const m=seasonalMenuById(id);
  const {wrap,card}=seasonalModal(m?'Edit Seasonal Menu':'Create Seasonal Menu',
    '<label>Menu Name<input id="smName" value="'+escapeHtml(m?.name||'')+'" placeholder="Christmas 2026"></label>'+
    '<div class="two"><label>Start Date<input id="smStart" type="date" value="'+escapeHtml(m?.start_date||todayIso())+'"></label><label>End Date<input id="smEnd" type="date" value="'+escapeHtml(m?.end_date||todayIso())+'"></label></div>'+
    '<label>Status<select id="smStatus"><option>Draft</option><option>Active</option><option>Ended</option><option>Archived</option></select></label>'+
    '<label>Description / Notes<textarea id="smNotes" rows="3">'+escapeHtml(m?.notes||'')+'</textarea></label>'+
    '<div class="action-row"><button id="smSave">Save Menu</button><button id="smCancel" class="secondary">Cancel</button>'+(m?'<button id="smDelete" class="danger">Delete</button>':'')+'</div>');
  card.querySelector('#smStatus').value=m?.status||'Draft';
  card.querySelector('#smCancel').onclick=()=>wrap.remove();
  card.querySelector('#smSave').onclick=()=>{
    const name=card.querySelector('#smName').value.trim();if(!name){alert('Enter a menu name.');return}
    const target=m||{id:uid(),products:[]};
    Object.assign(target,{name,start_date:card.querySelector('#smStart').value,end_date:card.querySelector('#smEnd').value,status:card.querySelector('#smStatus').value,notes:card.querySelector('#smNotes').value.trim(),updated:nowIso()});
    if(!m)S.seasonal_menus.push(target);
    wrap.remove();seasonalMarkChanged();
  };
  if(m)card.querySelector('#smDelete').onclick=()=>{if(confirm('Delete '+m.name+'? Saved recipes and ingredients are not deleted.')){S.seasonal_menus=S.seasonal_menus.filter(x=>x!==m);wrap.remove();seasonalMarkChanged()}};
}
function duplicateSeasonalMenu(id){
  const m=seasonalMenuById(id);if(!m)return;
  const name=prompt('Name for copied menu',m.name+' Copy');if(!name)return;
  const c=JSON.parse(JSON.stringify(m));c.id=uid();c.name=name.trim();c.status='Draft';c.products=(c.products||[]).map(p=>({...p,id:uid(),variants:(p.variants||[]).map(v=>({...v,id:uid()}))}));
  S.seasonal_menus.push(c);seasonalMarkChanged();
}
function openSeasonalProductForm(menuId,productId=''){
  const menu=seasonalMenuById(menuId);if(!menu)return;
  const p=seasonalProductById(menu,productId);
  const draft=p?JSON.parse(JSON.stringify(p)):{id:uid(),name:'',type:'Cupcakes',variants:[]};
  if(draft.type==='Regular Donut Tower'||draft.type==='Mini Donut Tower')draft.type='Donut Tower';
  const {wrap,card}=seasonalModal(p?'Edit Seasonal Product':'Add Seasonal Product',
    '<label>Product Name<input id="spName" value="'+escapeHtml(draft.name||'')+'" placeholder="Christmas Floral Cupcakes"></label>'+
    '<label>Product Type<select id="spType">'+Object.keys(SEASONAL_SIZES).map(x=>'<option>'+escapeHtml(x)+'</option>').join('')+'</select></label>'+
    '<div class="small">Add each pack size once. Every size can use different recipe grams, extras, packaging and final price.</div>'+
    '<div id="spVariants"></div>'+
    '<button id="spAddSize" class="secondary wide">+ Add Size</button>'+
    '<div class="action-row"><button id="spSave">Save Product</button><button id="spCancel" class="secondary">Cancel</button>'+(p?'<button id="spDelete" class="danger">Remove</button>':'')+'</div>');
  card.querySelector('#spType').value=draft.type||'Cupcakes';
  const render=()=>{
    const box=card.querySelector('#spVariants');box.innerHTML='';
    (draft.variants||[]).forEach(v=>{
      const c=seasonalVariantCost(v),r=(S.recipes||[]).find(x=>String(x.id)===String(v.base_recipe_id));
      const row=document.createElement('div');row.className='card';row.style.margin='10px 0';
      const autoLabel=(v.tower_size||v.auto_tower_cost)
        ? (String(v.tower_size||'').toLowerCase().startsWith('mixed')
            ? ('Mixed: Ring × '+Number(v.regular_donut_count||0)+' + Mini 68% × '+Number(v.mini_donut_count||0))
            : (String(v.tower_size||'').toLowerCase().startsWith('mini')
              ? ('Mini 68% of max Ring × '+Number(v.donut_count||0))
              : ('Auto max Ring × '+Number(v.donut_count||0))))
        : (v.donut_box_type?('Auto max '+(String(v.donut_box_type).toLowerCase().startsWith('ring')?'Ring':'Bomboloni')+' × '+seasonalPackQty(v.size_label)):(escapeHtml(r?.name||'No recipe')+' • '+Number(v.recipe_amount_g||0)+' g'));
      row.innerHTML='<div class="list-top"><b>'+escapeHtml(v.size_label||'Size')+'</b><span class="status">'+money(c.total)+' cost</span></div>'+
        '<div class="small">'+autoLabel+' • '+(v.extra_ingredients||[]).length+' extra ingredient(s) • '+(v.packaging||[]).length+' packaging item(s)</div>'+
        '<div class="small"><b>Suggested '+money(c.suggested)+'</b> • Menu '+(Number(v.menu_price||0)?money(v.menu_price):'—')+'</div>'+
        '<button class="secondary edit-seasonal-size" data-id="'+escapeHtml(v.id)+'">Edit Size</button>';
      box.appendChild(row);
    });
    const saveExistingSize=()=>{if(p){p.variants=JSON.parse(JSON.stringify(draft.variants));seasonalMarkChanged();}render();};
    box.querySelectorAll('.edit-seasonal-size').forEach(b=>b.onclick=()=>openSeasonalVariantForm(draft,b.dataset.id,saveExistingSize));
  };
  card.querySelector('#spType').onchange=e=>{draft.type=e.target.value;};
  card.querySelector('#spAddSize').onclick=()=>{draft.type=card.querySelector('#spType').value;openSeasonalVariantForm(draft,'',render)};
  card.querySelector('#spCancel').onclick=()=>wrap.remove();
  card.querySelector('#spSave').onclick=()=>{
    draft.name=card.querySelector('#spName').value.trim();draft.type=card.querySelector('#spType').value;
    if(!draft.name){alert('Enter a product name.');return}
    if(!(draft.variants||[]).length){alert('Add at least one size.');return}
    if(p)Object.assign(p,draft);else menu.products=(menu.products||[]).concat([draft]);
    wrap.remove();seasonalMarkChanged();
  };
  if(p)card.querySelector('#spDelete').onclick=()=>{if(confirm('Remove '+p.name+' from this seasonal menu?')){menu.products=(menu.products||[]).filter(x=>x!==p);wrap.remove();seasonalMarkChanged()}};
  render();
}
function openSeasonalVariantForm(product,variantId,done){
  const existing=(product.variants||[]).find(x=>String(x.id)===String(variantId));
  const isDonut=product.type==='Donuts';
  const isTower=product.type==='Donut Tower';
  const legacyMini=String(product.type||'')==='Mini Donut Tower';
  const draft=existing?JSON.parse(JSON.stringify(existing)):{id:uid(),size_label:(SEASONAL_SIZES[product.type]||[])[0]||'',base_recipe_id:'',recipe_amount_g:500,donut_box_type:isDonut?'Assorted':'',tower_size:isTower?(legacyMini?'Mini':'Regular'):'',donut_count:isTower?(legacyMini?15:22):0,manual_tower_base_cost:0,regular_donut_count:0,mini_donut_count:0,extra_ingredients:[],packaging:[],other_cost:0,menu_price:0};
  const recipeOpts=(S.recipes||[]).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name))).map(r=>'<option value="'+escapeHtml(r.id)+'">'+escapeHtml(titleItem(r.name))+'</option>').join('');
  const specialFields=isTower
    ? '<label>Tower Size<select id="svTowerSize"><option>Mini</option><option>Regular</option><option>Mixed</option></select></label><label id="svSingleCountWrap">Number of donuts<input id="svDonutCount" type="number" min="1" step="1" value="'+Number(draft.donut_count||22)+'"></label><label id="svMixedRegularWrap">Regular donuts<input id="svRegularCount" type="number" min="0" step="1" value="'+Number(draft.regular_donut_count||0)+'"></label><label id="svMixedMiniWrap">Mini donuts<input id="svMiniCount" type="number" min="0" step="1" value="'+Number(draft.mini_donut_count||0)+'"></label><label id="svMiniAutoWrap">Mini base cost (automatic 68%)<input id="svMiniAuto" readonly></label><label id="svRegularAutoWrap">Regular base cost (automatic)<input id="svAutoDonut" readonly></label>'
    : (isDonut
      ? '<label>Donut Box Type<select id="svDonutType"><option>Assorted</option><option>Bomboloni</option><option>Ring Donuts</option></select></label><label>Base Donut Cost (automatic)<input id="svAutoDonut" readonly></label>'
      : '<label>Base Recipe<select id="svRecipe"><option value="">Choose recipe</option>'+recipeOpts+'</select></label><label>Recipe amount used (g)<input id="svGrams" type="number" min="1" step="1" value="'+Number(draft.recipe_amount_g||500)+'"></label>');
  const {wrap,card}=seasonalModal('Seasonal Size Costing',
    (isTower?'':'<label>Pack Size<select id="svSize">'+(SEASONAL_SIZES[product.type]||[]).map(x=>'<option>'+escapeHtml(x)+'</option>').join('')+ (isDonut?'<option value="custom">Custom quantity</option>':'')+'</select></label>')+
    (isDonut?'<label id="svCustomWrap" style="display:none">Custom quantity (pcs)<input id="svCustomQty" type="number" min="1" step="1" value="12"></label>':'')+
    specialFields+
    '<label>Other decoration / seasonal cost ($)<input id="svOther" type="number" min="0" step="0.10" value="'+Number(draft.other_cost||0)+'"></label>'+
    '<label>Final Menu Price ($)<input id="svPrice" type="number" min="0" step="0.50" value="'+Number(draft.menu_price||0)+'"></label>'+
    '<div class="card"><div class="list-top"><b>Extra Ingredients</b><button id="svAddIngredient" type="button" class="secondary">+ Add</button></div><div id="svIngredients"></div></div>'+
    '<div class="card"><div class="list-top"><b>Packaging</b><button id="svAddPack" type="button" class="secondary">+ Add</button></div><div class="small">You can add more than one packaging item.</div><div id="svPackaging"></div></div>'+
    '<div class="price-card" id="svSummary"></div>'+
    '<div class="action-row"><button id="svSave">Save Size</button><button id="svCancel" class="secondary">Cancel</button>'+(existing?'<button id="svDelete" class="danger">Remove Size</button>':'')+'</div>');
  if(!isTower){const sel=card.querySelector('#svSize');if(isDonut&&/^\d+ pcs$/.test(draft.size_label)&&!SEASONAL_SIZES.Donuts.includes(draft.size_label)){card.querySelector('#svCustomQty').value=seasonalPackQty(draft.size_label);sel.value='custom';}else{if(draft.size_label&&![...sel.options].some(o=>o.value===draft.size_label)){const opt=document.createElement('option');opt.value=draft.size_label;opt.textContent=draft.size_label;sel.appendChild(opt);}sel.value=draft.size_label||sel.options[0]?.value||'';}}
  if(isTower){
    card.querySelector('#svTowerSize').value=draft.tower_size||'Regular';
    card.querySelector('#svDonutCount').value=Number(draft.donut_count||22);
  }else if(isDonut)card.querySelector('#svDonutType').value=draft.donut_box_type||'Assorted';
  else card.querySelector('#svRecipe').value=draft.base_recipe_id||'';
  const syncDraft=()=>{
    if(isTower){
      draft.tower_size=card.querySelector('#svTowerSize').value;
      const mode=String(draft.tower_size||'').toLowerCase();
      if(mode.startsWith('mixed')){
        draft.regular_donut_count=Math.max(0,Math.round(Number(card.querySelector('#svRegularCount').value||0)));
        draft.mini_donut_count=Math.max(0,Math.round(Number(card.querySelector('#svMiniCount').value||0)));
        draft.donut_count=draft.regular_donut_count+draft.mini_donut_count;
        draft.size_label='Mixed Tower — Regular '+draft.regular_donut_count+' + Mini '+draft.mini_donut_count+' ('+draft.donut_count+' pcs)';
      }else{
        draft.donut_count=Math.max(1,Math.round(Number(card.querySelector('#svDonutCount').value||0)));
        draft.regular_donut_count=mode.startsWith('regular')?draft.donut_count:0;
        draft.mini_donut_count=mode.startsWith('mini')?draft.donut_count:0;
        draft.size_label=draft.tower_size+' Tower — '+draft.donut_count+' pcs';
      }
      draft.auto_tower_cost=true;draft.base_recipe_id='';draft.recipe_amount_g=0;draft.donut_box_type='';draft.auto_donut_cost=false;
    }else{
      draft.size_label=card.querySelector('#svSize').value;
      if(isDonut){
        const custom=draft.size_label==='custom';card.querySelector('#svCustomWrap').style.display=custom?'block':'none';
        if(custom){const q=Number(card.querySelector('#svCustomQty').value);draft.size_label=Number.isSafeInteger(q)&&q>0?q+' pcs':'';}
        draft.donut_box_type=card.querySelector('#svDonutType').value;
        draft.auto_donut_cost=true;draft.base_recipe_id='';draft.recipe_amount_g=0;draft.tower_size='';draft.auto_tower_cost=false;
      }else{
        draft.base_recipe_id=card.querySelector('#svRecipe').value;draft.recipe_amount_g=Number(card.querySelector('#svGrams').value||0);draft.donut_box_type='';draft.auto_donut_cost=false;draft.tower_size='';draft.auto_tower_cost=false;
      }
    }
    draft.other_cost=Number(card.querySelector('#svOther').value||0);draft.menu_price=Number(card.querySelector('#svPrice').value||0);
  };
  const renderParts=()=>{
    syncDraft();
    const ib=card.querySelector('#svIngredients');ib.innerHTML='';
    (draft.extra_ingredients||[]).forEach((x,i)=>{
      const ing=(S.ingredients||[]).find(y=>String(y.id)===String(x.ingredient_id));
      const r=document.createElement('div');r.className='receipt-line';r.innerHTML='<span>'+escapeHtml(ing?.name||'Ingredient')+'<div class="item-sub">'+Number(x.qty||0)+' '+escapeHtml(x.unit||'')+'</div></span><b>'+money(seasonalIngredientCost(x))+'</b><button class="remove-mini" data-i="'+i+'" type="button">×</button>';ib.appendChild(r);
    });
    ib.querySelectorAll('button').forEach(b=>b.onclick=()=>{draft.extra_ingredients.splice(Number(b.dataset.i),1);renderParts()});
    const pb=card.querySelector('#svPackaging');pb.innerHTML='';
    (draft.packaging||[]).forEach((x,i)=>{
      const p=(S.packaging||[]).find(y=>String(y.id)===String(x.packaging_id));const cost=p?packUnit92(p)*1.05*Number(x.quantity||1):0;
      const r=document.createElement('div');r.className='receipt-line';r.innerHTML='<span>'+escapeHtml(p?.name||'Packaging')+'<div class="item-sub">Qty '+Number(x.quantity||1)+' • raw '+money(p?packUnit92(p):0)+' × 1.05</div></span><b>'+money(cost)+'</b><button class="remove-mini" data-i="'+i+'" type="button">×</button>';pb.appendChild(r);
    });
    pb.querySelectorAll('button').forEach(b=>b.onclick=()=>{draft.packaging.splice(Number(b.dataset.i),1);renderParts()});
    const c=seasonalVariantCost(draft);
    if(isTower){
      const mode=String(draft.tower_size||'').toLowerCase();
      const isMini=mode.startsWith('mini'),isMixed=mode.startsWith('mixed');
      const unit=seasonalDonutUnitCost('ring');
      const miniWrap=card.querySelector('#svMiniAutoWrap'),regularWrap=card.querySelector('#svRegularAutoWrap'),singleWrap=card.querySelector('#svSingleCountWrap'),regWrap=card.querySelector('#svMixedRegularWrap'),miniCountWrap=card.querySelector('#svMixedMiniWrap');
      const miniUnit=unit*0.68;
      if(singleWrap)singleWrap.style.display=isMixed?'none':'block';
      if(regWrap)regWrap.style.display=isMixed?'block':'none';
      if(miniCountWrap)miniCountWrap.style.display=isMixed?'block':'none';
      if(miniWrap)miniWrap.style.display=(isMini||isMixed)?'block':'none';
      if(regularWrap)regularWrap.style.display=isMini?'none':'block';
      if(isMixed){
        const rq=Math.max(0,Number(draft.regular_donut_count||0)),mq=Math.max(0,Number(draft.mini_donut_count||0));
        card.querySelector('#svAutoDonut').value=money(unit)+' × '+rq+' = '+money(unit*rq);
        card.querySelector('#svMiniAuto').value=money(miniUnit)+' × '+mq+' = '+money(miniUnit*mq);
      }else if(isMini){
        const qty=Math.max(0,Number(draft.donut_count||0));
        card.querySelector('#svMiniAuto').value=money(miniUnit)+' each × '+qty+' = '+money(miniUnit*qty);
      }else{
        const qty=Math.max(0,Number(draft.donut_count||0));
        card.querySelector('#svAutoDonut').value=money(unit)+' each × '+qty+' = '+money(unit*qty);
      }
    }else if(isDonut){
      const kind=String(draft.donut_box_type||'').toLowerCase().startsWith('ring')?'ring':'bomboloni';
      const unit=seasonalDonutUnitCost(kind),qty=seasonalPackQty(draft.size_label);
      card.querySelector('#svAutoDonut').value=money(unit)+' each × '+qty+' = '+money(unit*qty);
    }
    card.querySelector('#svSummary').innerHTML='<div><span>'+(isTower?'Base Ring Donut Cost':(isDonut?'Base Donut Cost':'Recipe Cost'))+'</span><b>'+money(c.recipe)+'</b></div><div><span>Extra Ingredients</span><b>'+money(c.extras)+'</b></div><div><span>Packaging</span><b>'+money(c.pack)+'</b></div><div><span>Other Cost</span><b>'+money(c.other)+'</b></div><div><span>Total Cost</span><b>'+money(c.total)+'</b></div><div><span>Minimum / Suggested (100%)</span><b>'+money(c.suggested)+'</b></div>';
  };
  (isTower?['svTowerSize','svDonutCount','svRegularCount','svMiniCount','svOther','svPrice']:(isDonut?['svSize','svCustomQty','svDonutType','svOther','svPrice']:['svSize','svRecipe','svGrams','svOther','svPrice'])).forEach(id=>card.querySelector('#'+id).addEventListener('input',renderParts));
  card.querySelector('#svAddIngredient').onclick=()=>{
    const names=(S.ingredients||[]).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name)));
    const {wrap:w,card:c}=seasonalModal('Add Seasonal Ingredient','<label>Ingredient<select id="sei">'+names.map(x=>'<option value="'+escapeHtml(x.id)+'">'+escapeHtml(x.name)+'</option>').join('')+'</select></label><label>Quantity<input id="seq" type="number" min="0.01" step="0.01" value="1"></label><label>Unit<select id="seu"><option>g</option><option>kg</option><option>ml</option><option>L</option><option>each</option></select></label><div class="action-row"><button id="sea">Add</button><button id="sec" class="secondary">Cancel</button></div>');
    c.querySelector('#sec').onclick=()=>w.remove();c.querySelector('#sea').onclick=()=>{draft.extra_ingredients.push({ingredient_id:c.querySelector('#sei').value,qty:Number(c.querySelector('#seq').value||0),unit:c.querySelector('#seu').value});w.remove();renderParts()};
  };
  card.querySelector('#svAddPack').onclick=()=>{
    const rows=(S.packaging||[]).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name)));
    const {wrap:w,card:c}=seasonalModal('Add Packaging','<label>Packaging<select id="spi">'+rows.map(x=>'<option value="'+escapeHtml(x.id)+'">'+escapeHtml(x.name)+' — '+money(packUnit92(x))+'</option>').join('')+'</select></label><label>Quantity<input id="spq" type="number" min="0.01" step="0.01" value="1"></label><div class="action-row"><button id="spa">Add</button><button id="spc" class="secondary">Cancel</button></div>');
    c.querySelector('#spc').onclick=()=>w.remove();c.querySelector('#spa').onclick=()=>{draft.packaging.push({packaging_id:c.querySelector('#spi').value,quantity:Number(c.querySelector('#spq').value||1)});w.remove();renderParts()};
  };
  card.querySelector('#svCancel').onclick=()=>wrap.remove();
  card.querySelector('#svSave').onclick=()=>{syncDraft();if(isDonut&&!seasonalPackQty(draft.size_label)){alert('Enter a positive whole number of donuts.');return;}if(!isDonut&&!isTower&&!draft.base_recipe_id){alert('Choose a base recipe.');return}if(!isDonut&&!isTower&&draft.recipe_amount_g<=0){alert('Recipe amount must be greater than zero.');return}if(isTower&&draft.donut_count<1){alert('Enter the number of donuts for this tower.');return}if(isTower&&String(draft.tower_size||'').toLowerCase().startsWith('mixed')&&(draft.regular_donut_count<1||draft.mini_donut_count<1)){alert('Enter both Regular and Mini donut quantities for a Mixed Tower.');return}if((isDonut||(isTower&&!String(draft.tower_size||'').toLowerCase().startsWith('mini')))&&seasonalVariantCost(draft).recipe<=0){alert('No Ring/Donut World cost is available. Sync with the laptop after setting up Donut World.');return}if(existing)Object.assign(existing,draft);else product.variants=(product.variants||[]).concat([draft]);wrap.remove();done()};
  if(existing)card.querySelector('#svDelete').onclick=()=>{product.variants=(product.variants||[]).filter(x=>x!==existing);wrap.remove();done()};
  renderParts();
}
document.getElementById('addSeasonalMenuBtn').onclick=()=>openSeasonalMenuForm('');
function renderAll(){
  const _cartMode=!!S.orderCart?.active&&!S.editingOrderId;
  document.body.classList.toggle('order-cart-mode',_cartMode);
  const _depWrap=document.getElementById('cakeReviewDepositWrap');if(_depWrap)_depWrap.hidden=_cartMode;
  const _reviewDelivery=document.getElementById('reviewDeliveryCharge')?.closest('.receipt-line');if(_reviewDelivery)_reviewDelivery.hidden=_cartMode;
  setProductCartMode('cake',_cartMode);setProductCartMode('donut',_cartMode);setProductCartMode('brownie',_cartMode);

  const _inOrderCart=!!S.orderCart?.active&&!S.editingOrderId;
  const _cakeSave=document.getElementById('saveCakeQuote');if(_cakeSave)_cakeSave.textContent=_inOrderCart?'Add Cake to Order':'Save Quote';
  const _cakeConfirm=document.getElementById('confirmCakeOrder');if(_cakeConfirm)_cakeConfirm.hidden=_inOrderCart;
customerOptions(document.getElementById('cakeCustomer'));customerOptions(document.getElementById('donutCustomer'));customerOptions(document.getElementById('brownieCustomer'));recipeOptions();packagingOptions();renderAddonChoices();cakeCalc();renderDonutCustomItems();renderMixedDonutPieces();renderDonutBoxes();renderPremiumDonutMenu();donutCalc();renderBrownieCustomItems();brownieCalc();renderOrders();renderOrderCart();renderCustomers();renderRecipes();renderSeasonalMenus();renderPurchases();renderPurchaseVendorOptions();renderPurchasePaymentOptions();renderPurchaseIngredientOptions();renderHome();renderSync()}
document.getElementById('importLaptop').addEventListener('change',async e=>{
  const f=e.target.files[0];
  if(!f)return;
  try{
    const p=JSON.parse(await f.text());
    backupOrders('before file import');
    applyLaptopSnapshot(p,false);
    S.last_sync=new Date().toLocaleString();
    prune();
    save();
    alert('Laptop data imported successfully.');
    e.target.value='';
  }catch(err){alert('Could not import: '+err.message)}
});

const secureSetupHelp=document.createElement('p');
secureSetupHelp.className='small muted';
secureSetupHelp.textContent='Use trusted private Wi-Fi only. Laptop V407 does not require a certificate. Enter the HTTP address shown on the laptop. HTTP is unencrypted; avoid public networks and never forward the sync port.';
document.getElementById('pairPhone').insertAdjacentElement('beforebegin',secureSetupHelp);
document.getElementById('pairPhone').onclick=()=>{
  const server=normaliseLanServer(document.getElementById('lanServer').value);
  const code=String(document.getElementById('lanCode').value||'').trim();
  const name=String(document.getElementById('lanDeviceName').value||'Sugar Canvas Phone').trim();
  if(!server){alert('Enter the private Wi-Fi laptop address shown in Sugar Canvas Settings.');return}
  if(!/^\d{6}$/.test(code)){alert('Enter the 6-digit pairing code shown on the laptop.');return}
  S.lan=S.lan||{};
  S.lan.server=server;
  S.lan.device_name=name;
  storageWrite(KEY,JSON.stringify(S));
  const u=server+'/pair?code='+encodeURIComponent(code)+'&device_id='+encodeURIComponent(S.device_id)+'&device_name='+encodeURIComponent(name)+'&return='+encodeURIComponent(currentReturnUrl());
  location.href=u;
};

document.getElementById('saveLanAddress').onclick=()=>{
  const s=normaliseLanServer(document.getElementById('pairedServer').value);
  if(!s){alert('Enter a valid laptop address.');return}
  S.lan.server=s;
  save();
  alert('Laptop address updated. Pairing is still remembered.');
};

document.getElementById('forgetLaptop').onclick=()=>{
  if(!confirm('Forget this laptop on the phone? You will need the pairing code again.'))return;
  S.lan={server:'',token:'',device_id:'',device_name:''};
  save();
};

const retryOrdersButton=document.createElement('button');
retryOrdersButton.textContent='Resend Missing Order';
retryOrdersButton.className='secondary';
document.getElementById('syncNow').insertAdjacentElement('afterend',retryOrdersButton);
const reviewOrderBtn=document.createElement('button');reviewOrderBtn.className='secondary';reviewOrderBtn.textContent='Resolve existing sync conflicts';
retryOrdersButton.insertAdjacentElement('afterend',reviewOrderBtn);
reviewOrderBtn.onclick=()=>{
  const localRows=(S.orders||[]).filter(o=>!o.local_reconciled_archive);
  const remoteIds=new Set(S.latestLaptopOrderIds||[]);
  const remoteRows=[...localRows.filter(o=>remoteIds.has(orderKey(o))&&!S.changes.orders[orderKey(o)]),...(S.orderReviewCopies||[])];
  const normalize=x=>String(x||'').trim().toLowerCase();
  const matches=(a,b)=>normalize(a.customer)===normalize(b.customer)&&normalize(a.item)===normalize(b.item)&&String(a.date||'')===String(b.date||'')&&Math.abs(Number(a.price||0)-Number(b.price||0))<0.005;
  const pairs=[];
  for(const local of localRows){
    const lid=orderKey(local);if(!lid)continue;
    for(const remote of remoteRows){
      const rid=orderKey(remote);if(!rid)continue;
      if(lid===rid&&!S.changes.orders[lid])continue;
      if(lid!==rid&&(remoteIds.has(lid)||!matches(local,remote)))continue;
      pairs.push({local,remote,lid,rid});
    }
  }
  const dlg=seasonalModal('Review order differences','<p class="small">Compare phone and laptop copies. Nothing is automatically deleted. Choose the laptop version only if they are the same order.</p><div id="reviewPairs"></div><button id="reviewClose" class="secondary">Close</button>');
  const box=dlg.card.querySelector('#reviewPairs');
  const desc=o=>[o.customer,o.item,o.date,o.order_reference||o.order_no,o.workflow_status||o.status,money(o.price),'Paid '+money(o.deposit)].map(v=>String(v||'')).join(' | ');
  if(!pairs.length)box.textContent='No matching differences in the latest laptop snapshot. Sync or export recovery data for further review.';
  pairs.forEach(({local,remote,lid,rid})=>{
    const row=document.createElement('div');row.className='card';
    const text=document.createElement('p');text.style.whiteSpace='pre-wrap';text.textContent='PHONE: '+desc(local)+'\nLAPTOP: '+desc(remote);row.appendChild(text);
    const use=document.createElement('button');use.textContent='Keep laptop version';row.appendChild(use);
    use.onclick=()=>{
      if(!confirm('Are these the same order? The phone copy will be archived in recovery, and the laptop version will be displayed. This does not change or delete any laptop order.'))return;
      try{
        backupOrders('before manual order reconciliation');
        const previous=JSON.stringify(S);
        try{
          if(lid===rid){S.orders=S.orders.map(o=>orderKey(o)===lid?JSON.parse(JSON.stringify(remote)):o);}
          else{S.orders=S.orders.map(o=>orderKey(o)===lid?{...o,local_reconciled_archive:true}:o);}
          delete S.changes.orders[lid];
          S.orderReviewCopies=(S.orderReviewCopies||[]).filter(o=>orderKey(o)!==lid);
          storageWrite(KEY,JSON.stringify(S));
        }catch(e){S=JSON.parse(previous);throw e;}
        dlg.wrap.remove();renderAll();alert('Laptop version retained; original phone copy saved for recovery.');
      }catch(e){alert('Review not applied: '+e.message);}
    };
    if(lid!==rid&&S.changes.orders[lid]){
      const distinct=document.createElement('button');distinct.className='secondary';distinct.textContent='These are separate orders';row.appendChild(distinct);
      distinct.onclick=()=>{if(!confirm('Confirm that both orders are separate purchases?'))return;try{backupOrders('before confirming separate order');local.sync_confirm_distinct=true;markOrder(local);save();dlg.wrap.remove();alert('Separate order queued. Sync again.');}catch(e){alert(e.message);}};
    }
    box.appendChild(row);
  });
  dlg.card.querySelector('#reviewClose').onclick=()=>dlg.wrap.remove();
};
const recoveryBtn=document.createElement('button');recoveryBtn.className='secondary';recoveryBtn.textContent='Export Order Recovery';
retryOrdersButton.insertAdjacentElement('afterend',recoveryBtn);
recoveryBtn.onclick=()=>{
  const copies=orderRecoveryKeys().map(k=>{try{return JSON.parse(storageRead(k));}catch(e){return null;}}).filter(Boolean);
  const blob=new Blob([JSON.stringify({schema:'sugar_canvas_order_recovery',created_at:nowIso(),orders:S.orders,pending:S.changes.orders,copies},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='sugar_canvas_order_recovery_'+todayIso()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
retryOrdersButton.onclick=()=>{
  const ref=prompt('Enter the exact reference of the order missing from the laptop (for example REF-1049).');
  if(!ref)return;
  const matches=(S.orders||[]).filter(o=>[o.order_reference,o.order_no,o.quote_no].some(x=>String(x||'').trim().toUpperCase()===ref.trim().toUpperCase()));
  if(matches.length!==1){alert(matches.length?'Multiple matching orders. Do not resend until reviewed.':'No matching order on this phone.');return;}
  const o=matches[0];if(!confirm('Resend '+ref+' for '+(o.customer||'customer')+' to laptop?'))return;
  markOrder(o);save();alert('Order queued. Press Sync Now.');
};
const syncAdvanced=document.createElement('details');syncAdvanced.className='card';
const syncAdvancedTitle=document.createElement('summary');syncAdvancedTitle.textContent='Advanced settings';syncAdvanced.appendChild(syncAdvancedTitle);
const syncPaired=document.getElementById('wifiPaired'),syncMain=document.getElementById('syncNow');
syncPaired.appendChild(syncMain);
const queueBtn=document.createElement('button');queueBtn.className='secondary';queueBtn.textContent='View waiting changes';queueBtn.onclick=showPendingSyncQueue;syncPaired.appendChild(queueBtn);
const autoLabel=document.createElement('label');autoLabel.className='checkline';const autoCheck=document.createElement('input');autoCheck.type='checkbox';autoCheck.checked=!!S.autoOrderSync;autoLabel.append(autoCheck,document.createTextNode(' Automatically sync saved order changes (opens Wi-Fi transfer)'));syncPaired.appendChild(autoLabel);autoCheck.onchange=()=>{S.autoOrderSync=autoCheck.checked;sessionStorage.removeItem('sugar_auto_sync_last_attempt');save();};
const conflictNotice=document.createElement('p');conflictNotice.id='syncConflictNotice';conflictNotice.className='small muted';conflictNotice.hidden=true;syncPaired.appendChild(conflictNotice);
syncPaired.appendChild(syncAdvanced);
const addr=document.getElementById('pairedServer');
for(const el of [document.getElementById('pairedLaptop'),addr.closest('label'),document.getElementById('saveLanAddress'),retryOrdersButton,recoveryBtn,reviewOrderBtn,document.getElementById('forgetLaptop')])if(el)syncAdvanced.appendChild(el);
document.getElementById('syncNow').onclick=async()=>{
  if(autoSyncBusy)return;autoSyncBusy=true;
  try{
    if(!(S.lan&&S.lan.token&&S.lan.server)){alert('Pair this phone first.');return}
    if(!normaliseLanServer(S.lan.server)){alert('Enter the private Wi-Fi laptop address in Sync settings.');return}
    prepareOrderQueue();backupOrders('before Wi-Fi sync');storageWrite(KEY,JSON.stringify(S));
    const payload={schema:'sugar_canvas_phone_changes',version:13,reference_range:S.referenceRange?{start:S.referenceRange.start,end:S.referenceRange.end}:undefined,reference_range_exhausted:!!S.referenceRange&&S.referenceRange.next>S.referenceRange.end,generated_at:nowIso(),device_id:S.device_id,customers:Object.values(S.changes.customers),orders:Object.values(S.changes.orders),all_orders:(S.orders||[]).filter(o=>!o.local_reconciled_archive&&!o._deleted),purchases:Object.values(S.changes.purchases),seasonal_menus:S.seasonalDirty?S.seasonal_menus:undefined,seasonal_base_revision:S.seasonalBaseRevision||null,seasonal_change_id:S.seasonalChangeId||null};
    const enc=b64urlJson(payload);
    if(enc.length>8000000){alert('Sync data is too large. Export Changes to Laptop instead. Your pending orders remain saved.');return}
    const ts=Math.floor(Date.now()/1000).toString();
    const sig=await hmacHex(S.lan.token,ts+'.'+enc);
    storageWrite(KEY,JSON.stringify(S));
    const query=new URLSearchParams({device_id:S.device_id,ts,payload:enc,sig,return:currentReturnUrl()}).toString();
    if(query.length<=24000){location.href=normaliseLanServer(S.lan.server)+'/sync?'+query;return;}
    if(!confirm('This sync is too large for the original Wi-Fi transfer. Continue using a form (your browser may warn about HTTP), or Cancel and use Export Changes to Laptop?'))return;
    const form=document.createElement('form');
    form.method='POST';form.action=S.lan.server+'/sync';form.style.display='none';
    for(const [name,value] of Object.entries({device_id:S.device_id,ts,payload:enc,sig,return:currentReturnUrl()})){
      const input=document.createElement('input');input.type='hidden';input.name=name;input.value=value;form.appendChild(input);
    }
    document.body.appendChild(form);form.submit();
  }catch(err){alert('Could not start Wi-Fi sync: '+err.message)}finally{autoSyncBusy=false;}
};

document.getElementById('exportLaptop').onclick=()=>{
  try{prepareOrderQueue();backupOrders('before file export');storageWrite(KEY,JSON.stringify(S));}catch(e){alert('Recovery storage is full or unavailable. Export Order Recovery before continuing.');return;}
  const payload={schema:'sugar_canvas_phone_changes',version:11,generated_at:nowIso(),device_id:S.device_id,customers:Object.values(S.changes.customers),orders:Object.values(S.changes.orders),all_orders:(S.orders||[]).filter(o=>!o.local_reconciled_archive&&!o._deleted),purchases:Object.values(S.changes.purchases),seasonal_menus:S.seasonalDirty?S.seasonal_menus:undefined,seasonal_base_revision:S.seasonalBaseRevision||null,seasonal_change_id:S.seasonalChangeId||null};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=`sugar_canvas_phone_changes_${todayIso()}.json`;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  alert('Changes file created. Send it to the laptop and use Sugar Canvas → Settings → Import from Phone.');
};

handleLanReturn();
window.addEventListener('hashchange',()=>{if(handleLanReturn())renderAll();});
window.addEventListener('pageshow',()=>{if(handleLanReturn())renderAll();});
syncDonutQtyOptions();
document.getElementById('cakeDate').value=todayIso();
document.getElementById('donutDate').value=todayIso();document.getElementById('brownieDate').value=todayIso();
prune();
save();
autoSyncReady=true;scheduleOrderAutoSync();
window.addEventListener('online',scheduleOrderAutoSync);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')scheduleOrderAutoSync();});
async function setupAutoUpdates(){
  if(!('serviceWorker' in navigator))return;
  const banner=document.getElementById('updateBanner');
  const bannerText=document.getElementById('updateBannerText')||banner?.querySelector('span');
  const btn=document.getElementById('updateNowBtn');
  const overlay=document.getElementById('updateOverlay');
  const spinner=document.getElementById('updateSpinner');
  const success=document.getElementById('updateSuccess');
  const title=document.getElementById('updateStatusTitle');
  const percent=document.getElementById('updatePercent');
  const bar=document.getElementById('updateProgressBar');
  const status=document.getElementById('updateStatusText');
  let reg=null,waitingWorker=null,updateBusy=false;

  function setProgress(p,msg){
    const n=Math.max(0,Math.min(100,Math.round(p)));
    if(percent)percent.textContent=n+'%';
    if(bar)bar.style.width=n+'%';
    if(status&&msg)status.textContent=msg;
  }
  function showBanner(worker){
    waitingWorker=worker||reg?.waiting||null;
    if(banner)banner.hidden=false;
    if(bannerText)bannerText.textContent='New Sugar Canvas version available.';
    if(btn){btn.disabled=false;btn.textContent='Update Now';}
  }
  function showUpdating(){
    updateBusy=true;
    if(banner)banner.hidden=true;
    if(overlay)overlay.hidden=false;
    if(spinner)spinner.hidden=false;
    if(success)success.hidden=true;
    if(title)title.textContent='Updating Sugar Canvas';
    setProgress(5,'Checking for the latest version…');
    if(btn){btn.disabled=true;btn.textContent='Updating…';}
  }
  async function showComplete(){
    setProgress(100,'Update installed successfully.');
    if(spinner)spinner.hidden=true;
    if(success)success.hidden=false;
    if(title)title.textContent='Update Complete';
    if(percent)percent.textContent='100%';
    if(banner)banner.hidden=true;
    await new Promise(r=>setTimeout(r,1300));
    if(overlay)overlay.hidden=true;
    location.reload();
  }
  async function waitForInstalled(worker){
    if(!worker)return null;
    if(worker.state==='installed')return worker;
    return await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(new Error('Update timed out.')),20000);
      const onState=()=>{
        if(worker.state==='installed'){
          clearTimeout(timeout);worker.removeEventListener('statechange',onState);resolve(worker);
        }else if(worker.state==='redundant'){
          clearTimeout(timeout);worker.removeEventListener('statechange',onState);reject(new Error('Update could not be installed.'));
        }
      };
      worker.addEventListener('statechange',onState);
    });
  }
  async function startUpdate(){
    if(updateBusy)return;
    showUpdating();
    try{
      setProgress(15,'Checking GitHub Pages…');
      await reg.update();
      let worker=reg.waiting||reg.installing;
      if(!worker){
        setProgress(30,'Looking for update files…');
        worker=await new Promise(resolve=>{
          const timeout=setTimeout(()=>resolve(reg.waiting||reg.installing||null),5000);
          const onFound=()=>{
            clearTimeout(timeout);reg.removeEventListener('updatefound',onFound);
            resolve(reg.installing||reg.waiting||null);
          };
          reg.addEventListener('updatefound',onFound);
        });
      }
      if(worker){
        setProgress(45,'Downloading update…');
        worker=await waitForInstalled(worker);
        setProgress(75,'Installing update…');
        waitingWorker=worker;
        worker.postMessage({type:'SKIP_WAITING'});
      }else{
        const r=await fetch('version.json?ts='+Date.now(),{cache:'no-store'});
        const v=r.ok?await r.json():{};
        if(String(v.version||'')===APP_VERSION){
          setProgress(90,'Already on the latest version…');
          await showComplete();
        }else{
          throw new Error('The new version is not ready yet. Try again in a few seconds.');
        }
      }
    }catch(err){
      if(overlay)overlay.hidden=true;
      updateBusy=false;
      if(btn){btn.disabled=false;btn.textContent='Update Now';}
      if(bannerText)bannerText.textContent='Update failed — tap Update Now to retry.';
      alert('Could not update Sugar Canvas: '+err.message);
    }
  }
  try{
    reg=await navigator.serviceWorker.register('sw.js');
    if(reg.waiting)showBanner(reg.waiting);
    reg.addEventListener('updatefound',()=>{
      const w=reg.installing;if(!w)return;
      w.addEventListener('statechange',()=>{
        if(w.state==='installed'&&navigator.serviceWorker.controller&&!updateBusy)showBanner(w)
      });
    });
    navigator.serviceWorker.addEventListener('controllerchange',async()=>{
      if(updateBusy){
        setProgress(92,'Activating the new version…');
        await showComplete();
      }
    });
    if(btn)btn.onclick=startUpdate;
    async function check(){
      if(updateBusy)return;
      try{
        await reg.update();
        const r=await fetch('version.json?ts='+Date.now(),{cache:'no-store'});
        if(r.ok){
          const v=await r.json();
          if(String(v.version||'')!==APP_VERSION)showBanner(reg.waiting||reg.installing);
          else if(!reg.waiting&&banner)banner.hidden=true;
        }
      }catch(e){}
    }
    check();setInterval(check,60000);
  }catch(e){}
}
setupAutoUpdates();

window.addEventListener('beforeunload',e=>{if(orderCartHasUnsavedWork()){e.preventDefault();e.returnValue='';}});
