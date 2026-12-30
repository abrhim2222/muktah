const fs=require('fs'),vm=require('vm'),assert=require('assert');
const script=fs.readFileSync(__dirname+'/../app/src/main/assets/index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const elems={};const get=id=>elems[id]??=({value:'',textContent:'',innerHTML:'',checked:false,disabled:false,classList:{toggle(){}},dataset:{}});
let utterance,rec,lastVoice;
class U{constructor(text){this.text=text;}}
class Rec{constructor(){rec=this;}start(){this.started=true;}abort(){this.aborted=true;}}
const arabic={lang:'ar-SA',name:'Arabic'};
const synth={getVoices:()=>[{lang:'en-US'},arabic], speak:u=>{utterance=u;lastVoice=u.voice;},cancel:()=>{}};
const ctx={document:{getElementById:get,querySelectorAll:()=>[]},window:{speechSynthesis:synth,SpeechSynthesisUtterance:U,SpeechRecognition:Rec},navigator:{},location:{protocol:'file:'},confirm:()=>true,console,Date,setTimeout,clearTimeout};
vm.createContext(ctx);vm.runInContext(script,ctx);const run=s=>vm.runInContext(s,ctx);
get('demoAgree').checked=true;get('voiceAgree').checked=true;get('continuous').checked=true;get('start').onclick();
assert.equal(lastVoice,arabic);assert.equal(rec,undefined);utterance.onend();assert(rec.started);assert.equal(rec.lang,'ar-YE');
rec.onresult({results:[[{transcript:'لا'}]]});assert.equal(run('current().id'),'urgent');assert(utterance.text.includes('قل تأكيد'));utterance.onend();
rec.onresult({results:[[{transcript:'تأكيد'}]]});assert.equal(run('current().id'),'redflags');utterance.onend();rec.onerror({error:'not-allowed'});
assert.equal(run('listening'),false);assert(get('notice').textContent.includes('الميكروفون'));
run('reset()');synth.getVoices=()=>[{lang:'en-US'}];get('testSound').onclick();assert(get('notice').textContent.includes('لا يوجد صوت عربي'));assert.equal(run('listening'),false);
console.log('PASS: Arabic voice selection, automatic browser mic turn, confirmation, denied permission, missing Arabic voice.');
