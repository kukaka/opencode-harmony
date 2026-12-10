// Named loopback fixture only. No model prompts, uploads or source attachment mutations.
import assert from 'node:assert/strict';
import {find,wait,tap,input,menu,back,pause,shot,cmd,reveal,layout} from './native-driver.mjs';
const endpoint='http://127.0.0.1:4216',mode=process.argv[2]||'preview';
const state=async()=>await(await fetch(endpoint+'/__test/state')).json();
async function root(){for(let i=0;i<5;i++){if(find('native-back')||find('more-functions-page'))await back();else break;}await wait('chat-input');}
if(mode==='preview'){
 await root();await fetch(endpoint+'/__test/preview-history',{method:'POST'});await menu('项目与会话');if(!find('session-ses_fixture')){await tap(await reveal('Harmony Fixture'));await pause(900);}await tap(await reveal('session-ses_fixture'));await wait('chat-input');
 await tap(await reveal('attachment-open-preview_user-file-0'));await wait('attachment-preview-image');await tap(await reveal('attachment-zoom-in'));assert.equal(find('attachment-zoom-level').text,'150%');await tap('attachment-zoom-reset');assert.equal(find('attachment-zoom-level').text,'100%');await shot('attachment-image-zoom-native');await back();
 await tap(await reveal('attachment-open-preview_user-file-1'));await wait('attachment-pdf-preview');
 const end=Date.now()+15000;while(!find('attachment-pdf-page')&&!find('attachment-pdf-error')&&Date.now()<end)await pause(300);
 if(find('attachment-pdf-page')){assert.equal(find('attachment-pdf-page').text,'1 / 2');await shot('attachment-pdf-page-one-native');await tap(await reveal('attachment-pdf-next'));await wait('2 / 2');await tap('attachment-pdf-previous');await wait('1 / 2');console.log('PASS native PDF two-page rendering');}
 else{assert.equal(process.env.ALLOW_UNSUPPORTED_PDF,'1','Native PDF support required unless this emulator limitation is explicitly accepted');assert.match(find('attachment-pdf-error')?.text||'',/此设备暂不支持/);assert.equal(find('attachment-save').enabled,'true');console.log('SKIP PDF rendering: emulator lacks PDF service; explicit fallback and save availability passed');await shot('attachment-pdf-unsupported-native');}await back();
 assert.equal((await state()).receipts.length,0);console.log('PASS native image zoom/reset and PDF support handling; no model submission');
}else if(mode==='composer'){
 await root();const baseline=find('chat-input').text||'';assert.equal(baseline.split('NATIVE_PREVIEW_KEEP_DRAFT').join(''),'','Only use a synthetic fixture draft');if(!baseline)await input('chat-input','NATIVE_PREVIEW_KEEP_DRAFT');const draftText=find('chat-input').text;
 const controls=()=>layout().filter(n=>n.visible!=='false'&&n.id?.startsWith('attachment-open-att_'));
 assert.equal(controls().length,0,'Only use an empty fixture composer');
 for(const name of ['ocp24.png','ocp24.pdf']){
  await tap('attachment-add');await tap('attachment-files');await pause(500);
  if(!find(name)){if(!find('我的手机')&&!find('Download'))await tap('浏览');if(!find('Download'))await tap('我的手机');await tap('Download');}
  await tap(name);await pause(500);if(find('完成'))await tap('完成');const deadline=Date.now()+20000;while(find('attachment-add')?.enabled!=='true'&&Date.now()<deadline)await pause(400);assert.equal(find('attachment-add')?.enabled,'true');await pause(700);
 }
 const cards=controls();assert.equal(cards.length,2);await tap(cards[0]);await wait('attachment-preview-image');assert.ok(find('发送前预览'));await tap(await reveal('attachment-next'));await wait('attachment-pdf-preview');
 await tap(await reveal('attachment-preview-remove'));await wait('attachment-preview-image');await back();assert.equal(find('chat-input').text,draftText);assert.equal(controls().length,1);await tap(controls()[0]);await tap(await reveal('attachment-preview-remove'));await wait('chat-input');assert.equal(controls().length,0);assert.equal(find('chat-input').text,draftText);await input('chat-input','');await pause(1500);assert.equal((await state()).receipts.length,0);console.log('PASS native system picker: image/PDF draft preview, next attachment, removal of only selected attachment, unchanged text and no send');
}
