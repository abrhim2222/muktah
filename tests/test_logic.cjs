const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../app/src/main/assets/index.html','utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const elems={};const get=id=>elems[id]??=({value:'',textContent:'',innerHTML:'',checked:false,disabled:false,classList:{toggle(){}},dataset:{}});
const ctx={document:{getElementById:get,querySelectorAll:()=>[]},window:{},navigator:{},location:{protocol:'file:'},confirm:()=>true,console,Date,setTimeout,clearTimeout};vm.createContext(ctx);vm.runInContext(script,ctx);
const run=s=>vm.runInContext(s,ctx);
function answer(v){get('answer').value=v;run('next()');}
function begin(){get('demoAgree').checked=true;get('demoAgree').onchange();get('start').onclick();}
function clear(){run('reset()');}
for(const [reason,clinic] of [['وجع في الركبة','العظام'],['حكة في الجلد','الجلدية'],['وجع في المعدة','الباطنية'],['ألم في العين','العيون'],['طنين في الأذن','الأنف والأذن والحنجرة'],['حرقان في البول','المسالك البولية'],['وجع ضرس','الأسنان'],['صداع متكرر','المخ والأعصاب'],['موعد القلب','القلب'],['متابعة جراحية','الجراحة العامة'],['متابعة حمل','النساء والولادة']]){
 let a={reason,age:'٣٥ سنة',urgent:'لا',redflags:'لا',safetyFollow:'لا',severity:'لا توجد أعراض',confirmCategory:'نعم'};
 assert.equal(run('recommendation('+JSON.stringify(a)+')?.name'),clinic,reason);
}
let base={reason:'وجع الركبة',age:'35 سنة',urgent:'لا',redflags:'لا',safetyFollow:'لا',severity:'خفيفة',confirmCategory:'نعم'};
for(const [field,value] of [['redflags','غير متأكد'],['severity','شديدة'],['reason','وجع الركبة وحكة في الجلد'],['reason','ألم في الصدر'],['age','غير معروف'],['age','شهرين'],['confirmCategory','غير متأكد']]){
 assert.equal(run('recommendation('+JSON.stringify({...base,[field]:value})+')'),null,field);
}
assert.equal(run('recommendation('+JSON.stringify({...base,reason:'كحة',age:'5 سنوات'})+')?.name'),'الأطفال');
assert.equal(run('recommendation('+JSON.stringify({...base,age:'5 سنوات'})+')'),null);
assert.equal(run('recommendation('+JSON.stringify(base)+',true)'),null);
begin(); for(const x of ['لا','لا','وجع الركبة','خفيفة','أسبوعين','35 سنة'])answer(x);
assert.equal(run('current().id'),'confirmCategory');
assert(get('view').innerHTML.includes('العظام والمفاصل'));
answer('نعم');assert.equal(run('current().id'),'clarify');assert(get('view').innerHTML.includes('الحركة أو إصابة سابقة'));
answer('ألم عند الحركة');answer('لا');
assert.equal(run('current().id'),'name');assert(get('view').innerHTML.includes('عيادة العظام'));
for(const x of ['مريض تجريبي','ذكر','000','نعم'])answer(x);
assert.equal(run('current().id'),'file');answer('لا أعرف');
for(const x of ['صنعاء','لا يوجد','لا يوجد','لا أعرف','لا يوجد','لا يوجد','لا يوجد','لا يوجد'])answer(x);
assert.equal(run('stage'),'summary');assert(get('view').innerHTML.includes('عيادة العظام'));
assert(get('view').innerHTML.includes('اقتراح آلي أولي'));
clear();begin();answer('لا');answer('لا');answer('ألم شديد في الصدر');assert.equal(run('stage'),'emergency');
clear();begin();answer('لا');answer('غير متأكد');assert.equal(run('stage'),'emergency');
clear();begin();for(const x of ['لا','لا','وجع الركبة وحكة في الجلد','خفيفة','أسبوعين','35 سنة'])answer(x);
assert.equal(run('current().id'),'mixedDetail');answer('ألم الركبة والحكة');assert.equal(run('current().id'),'safetyFollow');assert.equal(run('recommendation(answers)'),null);
clear();get('demoAgree').checked=true;run('runSample("skin")');
assert(get('view').innerHTML.includes('عيادة الجلدية'));
clear();get('demoAgree').checked=true;run('runSample("mixed")');
assert(get('view').innerHTML.includes('لم يتم تحديد عيادة تلقائياً'));
clear();get('demoAgree').checked=true;run('runSample("urgent")');assert.equal(run('stage'),'emergency');
clear();assert.equal(run('Object.keys(answers).length'),0);
const adult={...base,age:'خمسة وثلاثون عاما',ageGroup:'12 سنة فأكثر'};
assert.equal(run('recommendation('+JSON.stringify(adult)+')?.name'),'العظام');
const mixed={...base,reason:'وجع الركبة وحكة في الجلد',mixedDetail:'وجع الركبة',mixedConfirm:'نعم'};
assert.equal(run('recommendation('+JSON.stringify(mixed)+')?.name'),'العظام');
assert.equal(run('recommendation('+JSON.stringify({...mixed,mixedConfirm:'غير متأكد'})+')'),null);
assert.equal(run('recommendation('+JSON.stringify({...mixed,extra:'ألم شديد في الصدر'})+')'),null);
assert.equal(run('recommendation('+JSON.stringify({...base,reason:'مغص منذ أسبوع'})+')?.name'),'الباطنية');
clear();begin();for(const x of ['لا','لا','وجع الركبة','خفيفة','أسبوعين','خمسة وثلاثون عاما'])answer(x);
assert.equal(run('current().id'),'ageGroup');answer('12 سنة فأكثر');assert.equal(run('current().id'),'confirmCategory');
clear();begin();for(const x of ['لا','لا','وجع الركبة وحكة في الجلد','خفيفة','أسبوعين','35 سنة','وجع الركبة'])answer(x);
assert.equal(run('current().id'),'mixedConfirm');answer('نعم');assert.equal(run('current().id'),'safetyFollow');answer('لا');assert(get('view').innerHTML.includes('عيادة العظام'));
clear();
console.log('PASS: 11 clinic matches, safety exclusions, child routing, conditional questions, complete intake, emergency interruption, ambiguous complaint, samples and reset.');
