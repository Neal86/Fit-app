/** Read-only. Never calls a non-Stripe URL, server endpoints, or mutates Stripe/data. */
import {readFileSync,lstatSync} from 'node:fs';
import {isAbsolute,join} from 'node:path';
import {sandboxOrigin,assertTestKey} from '../server/stripe-sandbox.mjs';
import assert from 'node:assert/strict';
const fail=m=>{throw new Error(m)};
const prices=[['STRIPE_PRICE_MONTHLY',999,'month'],['STRIPE_PRICE_YEARLY',5999,'year'],['STRIPE_PRICE_FAMILY',8999,'year']];
const events=['checkout.session.completed','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','charge.refunded','invoice.payment_failed'];
function validate(e,markerReader=path=>{if(!lstatSync(path).isFile())fail('marker not a regular file');return readFileSync(path,'utf8');}){
 if(e.FIT_STRIPE_SANDBOX!=='1')fail('sandbox mode required');
 const origin=sandboxOrigin(e.APP_URL);assertTestKey(e.STRIPE_SECRET_KEY);
 if(e.STRIPE_API_BASE)fail('custom API base forbidden');
 if(!e.DATA_DIR||!isAbsolute(e.DATA_DIR))fail('isolated absolute data directory required');
 if(markerReader(join(e.DATA_DIR,'.okifit-stripe-sandbox'))!==origin+'\n')fail('staging marker mismatch');
 for(const [key] of prices)if(!/^price_[A-Za-z0-9]+$/.test(e[key]||''))fail(key+' missing');
 if(new Set(prices.map(([k])=>e[k])).size!==3)fail('distinct price IDs required');
 for(const [k,pattern] of [['STRIPE_WEBHOOK_SECRET',/^whsec_[A-Za-z0-9]+$/],['STRIPE_PORTAL_CONFIGURATION',/^bpc_[A-Za-z0-9]+$/],['STRIPE_SANDBOX_WEBHOOK_ENDPOINT_ID',/^we_[A-Za-z0-9]+$/]])if(!pattern.test(e[k]||''))fail(k+' missing');
 for(const k of ['AI_API_KEY','SMTP_URL','MAIL_CENTER_TOKEN','MAIL_CENTER_URL','CRM_EVENTS_URL','CRM_EVENT_SECRET','CRM_MODE','REVENUECAT_SECRET_KEY','REVENUECAT_WEBHOOK_SECRET','REVENUECAT_IOS_PUBLIC_KEY','REVENUECAT_ANDROID_PUBLIC_KEY','STUDIO_METRICS_TOKEN','STUDIO_CONNECTORS_JSON','PRO_EMAILS','ADMIN_EMAILS'])if(e[k])fail(k+' must be unset');
 return origin;
}
async function inspect(e,origin,get){
 for(const [key,amount,interval] of prices){
  const p=await get('/prices/'+e[key]);
  if(p.livemode!==false||p.active!==true||p.currency!=='usd'||p.unit_amount!==amount||p.recurring?.interval!==interval||p.recurring?.interval_count!==1)fail(key+' unexpected price or mode');
 }
 const portal=await get('/billing_portal/configurations/'+e.STRIPE_PORTAL_CONFIGURATION);
 if(portal.livemode!==false||portal.active!==true||portal.features?.subscription_cancel?.enabled!==true||portal.features?.subscription_cancel?.mode!=='at_period_end')fail('test portal cancellation configuration mismatch');
 const hook=await get('/webhook_endpoints/'+e.STRIPE_SANDBOX_WEBHOOK_ENDPOINT_ID);
 if(hook.livemode!==false||hook.status!=='enabled'||hook.url!==origin+'/api/stripe/webhook'||!events.every(v=>hook.enabled_events?.includes(v)||hook.enabled_events?.includes('*')))fail('test webhook endpoint mismatch');
 return {prices:'3/3 test prices match',portal:'test active, end-of-period cancel',webhook:'test enabled + URL + core events',note:'read-only object verification; independently confirm signing secret, volume mount, refund/failure coverage and account separation'};
}
async function main(){
 if(process.argv.includes('--self-test')){
  const e={FIT_STRIPE_SANDBOX:'1',APP_URL:'https://okifit-stage.okimonkey.com',STRIPE_SECRET_KEY:'sk_test_fake',DATA_DIR:process.platform==='win32'?'C:\\qa':'/tmp/qa',STRIPE_PRICE_MONTHLY:'price_m',STRIPE_PRICE_YEARLY:'price_y',STRIPE_PRICE_FAMILY:'price_f',STRIPE_WEBHOOK_SECRET:'whsec_fake',STRIPE_PORTAL_CONFIGURATION:'bpc_fake',STRIPE_SANDBOX_WEBHOOK_ENDPOINT_ID:'we_fake'};
  const marker=()=>e.APP_URL+'\n';assert.equal(validate(e,marker),e.APP_URL);
  for(const x of [{FIT_STRIPE_SANDBOX:'0'},{APP_URL:'https://okifit.okimonkey.com'},{APP_URL:'http://okifit-stage.okimonkey.com'},{STRIPE_SECRET_KEY:'sk_live_fake'},{STRIPE_API_BASE:'http://localhost'},{SMTP_URL:'abc'},{STRIPE_PRICE_FAMILY:'price_y'},{STRIPE_SANDBOX_WEBHOOK_ENDPOINT_ID:''},{REVENUECAT_IOS_PUBLIC_KEY:'fixture'},{STUDIO_CONNECTORS_JSON:'fixture'},{ADMIN_EMAILS:'fixture'},{CRM_EVENTS_URL:'https://example.invalid/mail-center/events/fit'},{CRM_EVENT_SECRET:'fixture'},{CRM_MODE:'live'}])assert.throws(()=>validate({...e,...x},marker));
  assert.throws(()=>validate(e,()=> 'wrong'));
  const get=async path=>{if(path.startsWith('/prices/')){const [k,a,i]=prices.find(([k])=>path.endsWith(e[k]));return{livemode:false,active:true,currency:'usd',unit_amount:a,recurring:{interval:i,interval_count:1}}}if(path.startsWith('/billing_portal'))return{livemode:false,active:true,features:{subscription_cancel:{enabled:true,mode:'at_period_end'}}};return{livemode:false,status:'enabled',url:e.APP_URL+'/api/stripe/webhook',enabled_events:events}};
  await inspect(e,e.APP_URL,get);await assert.rejects(()=>inspect(e,e.APP_URL,async p=>({...await get(p),livemode:true})));
  await assert.rejects(()=>inspect(e,e.APP_URL,async p=>p.startsWith('/prices/')?{...await get(p),unit_amount:1}:get(p)));
  await assert.rejects(()=>inspect(e,e.APP_URL,async p=>p.startsWith('/webhook_endpoints/')?{...await get(p),url:'https://okifit.okimonkey.com/api/stripe/webhook'}:get(p)));
  console.log('Stripe read-only preflight self-test 20/20 (mock objects, zero Stripe requests)');return;
 }
 const e=process.env, origin=validate(e);
 if(!process.argv.includes('--check-api')){console.log('Local isolation configuration passed; no API called.');return;}
 const get=async path=>{
  const r=await fetch('https://api.stripe.com/v1'+path,{method:'GET',redirect:'error',headers:{Authorization:'Bearer '+e.STRIPE_SECRET_KEY},signal:AbortSignal.timeout(15000)});
  if(!r.ok)fail('Stripe read-only API request failed: HTTP '+r.status);
  return r.json();
 };
 console.log(JSON.stringify(await inspect(e,origin,get),null,2));
}
main().catch(err=>{console.error('BLOCKED:',err.message.replace(/(?:sk|rk)_(?:test|live)_[A-Za-z0-9]+/g,'[redacted]'));process.exitCode=2;});
