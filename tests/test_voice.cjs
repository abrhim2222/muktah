const fs=require('fs'),vm=require('vm'),assert=require('assert');
const script=fs.readFileSync(__dirname+'/../app/src/main/assets/index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const elems={};const get=id=>elems[id]??=({value:'',textContent:'',innerHTML:'',checked:false,disabled:false,classList:{toggle(){}},dataset:{}});
const log=[];
const bridge={speak:(text,token)=>log.push({op:'speak',text,token}),listen:token=>log.push({op:'listen',token}),stopListen:()=>{},stopSpeak:()=>{}};
const ctx={document:{getElementById:get,querySelectorAll:()=>[]},window:{MukhtarNative:bridge},navigator:{},location:{protocol:'file:'},confirm:()=>true,console,Date,setTimeout,clearTimeout};
vm.createContext(ctx);vm.runInContext(script,ctx);
const run=s=>vm.runInContext(s,ctx), last=()=>log[log.length-1];
function begin(){get('demoAgree').checked=true;get('voiceAgree').checked=true;get('continuous').checked=true;get('readBack').checked=true;get('start').onclick();}
function speechDone(){assert.equal(last().op,'speak');ctx.window.nativeSpeechDone(last().token);}
function heard(t){assert.equal(last().op,'listen');ctx.window.nativeVoiceResult(last().token,t);}
get('testSound').onclick();assert(last().text.includes('مستشفى المختار'));speechDone();
assert.equal(run('stage'),'welcome');assert.equal(log.filter(e=>e.op==='listen').length,0);
begin();assert.equal(last().op,'speak');assert(last().text.includes('مساعدة طبية فورية'));assert.equal(run('listening'),false);
speechDone();assert.equal(last().op,'listen');assert.equal(run('listening'),true);
heard('لا');assert.equal(last().op,'speak');assert(last().text.includes('قل تأكيد'));assert.equal(run('current().id'),'urgent');
speechDone();assert.equal(run('voicePhase'),'confirm');heard('تأكيد');
assert.equal(run('current().id'),'redflags');assert.equal(last().op,'speak');
speechDone();heard('لا');speechDone();heard('إعادة');assert.equal(run('current().id'),'redflags');assert.equal(last().op,'speak');
speechDone();heard('لا');speechDone();heard('تأكيد');assert.equal(run('current().id'),'reason');
speechDone();heard('ألم في الركبة');assert(last().text.includes('ألم في الركبة'));speechDone();heard('تأكيد');assert.equal(run('current().id'),'severity');
const old=last().token;run('reset()');ctx.window.nativeSpeechDone(old);assert.equal(run('stage'),'welcome');assert.equal(run('listening'),false);
begin();speechDone();heard('نعم');assert.equal(run('stage'),'emergency');assert(last().text.includes('طلب مساعدة الطاقم'));
run('reset()');begin();const token=last().token;ctx.window.nativeSpeechError(token,'الصوت العربي غير متاح');assert.equal(run('listening'),false);assert(get('notice').textContent.includes('غير متاح'));
run('reset()');get('voiceAgree').checked=false;get('continuous').checked=true;get('start').onclick();speechDone();assert.equal(run('listening'),false);run('reset()');
console.log('PASS: native bridge speech callback, auto listen, readback, voice confirm/retry, stale callback, emergency stop, failure and consent.');
