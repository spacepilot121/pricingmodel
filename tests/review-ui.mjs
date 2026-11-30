// Exercise the built app in isolated Chrome with mocked providers, never the user's credentials.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
const require=createRequire(new URL('../client/package.json',import.meta.url));
const {chromium}=require('playwright');
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173'],{cwd:fileURLToPath(new URL('../client/',import.meta.url)),stdio:'ignore'});
let browser;
try{
  for(let i=0;i<40;i++){try{if((await fetch('http://127.0.0.1:4173/pricingmodel/docs/')).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1360,height:1000}});const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('BROWSER_ERROR:'+e.message);});
  await page.addInitScript(()=>{if(!localStorage.getItem('ui-seeded')){localStorage.setItem('brandSafety_openAiKey','test-gpt-key');localStorage.setItem('brandSafety_googleKey','test-google-key');localStorage.setItem('brandSafety_googleCx','test-cx');localStorage.setItem('brand_safety_api_keys',JSON.stringify({youtubeApiKey:'test-youtube-key',openAiApiKey:'old-key',openAiModel:'gpt-4o-mini'}));localStorage.setItem('ui-seeded','yes');}});
  let yt=0,gpt=0,health=0,other=0,searches=0;
  await page.route('https://www.googleapis.com/**',route=>{
    const u=new URL(route.request().url());
    if(u.pathname.includes('/customsearch/')){
      assert.equal(u.searchParams.get('key'),'test-google-key');
      if(u.searchParams.get('q')==='YouTube'){health++;return route.fulfill({json:{items:[{link:'https://example.com'}]}});}
      searches++;
      if(u.searchParams.get('q').includes('Search Failure Creator'))return route.fulfill({status:503,json:{error:{message:'Search service unavailable'}}});
      const serious=u.searchParams.get('q').includes('Serious Test Creator');const youth=u.searchParams.get('q').includes('Young Fan Test Creator');
      return route.fulfill({json:{searchInformation:{totalResults:'1'},items:[{title:serious?'Police report criminal charges':youth?'Reported allegations concerning younger fans':'Entertainment commentary',link:serious?'https://example.com/charges':youth?'https://example.com/young-fans':'https://example.com/style',snippet:serious?'Police say the creator was arrested and charged with fraud. The case is ongoing.':youth?'The creator has faced allegations of predatory behaviour towards young fans.':'Clickbait thumbnails and reaction faces are entertainment style, not serious misconduct.'}]}});
    }
    assert.equal(u.searchParams.get('key'),'test-youtube-key');
    if(u.searchParams.get('id')==='UCBR8-60-B28hp2BmDPdntcQ'){health++;return route.fulfill({json:{items:[{id:'UCBR8-60-B28hp2BmDPdntcQ'}]}});}
    yt++;let json;
    if(u.pathname.endsWith('/channels')){
      const handle=u.searchParams.get('forHandle');const two=handle==='@BrowserTwo';const invalid=handle==='@InvalidRef';const serious=handle==='@SeriousCase';const ambiguous=handle==='@Namesake';const failed=handle==='@SearchFailure';const youth=handle==='@YoungFans';
      const id=two?'UC2222222222222222222222':invalid?'UC3333333333333333333333':serious?'UC4444444444444444444444':ambiguous?'UC5555555555555555555555':failed?'UC6666666666666666666666':youth?'UC7777777777777777777777':'UC1234567890123456789012';
      json={items:[{id,snippet:{title:two?'Second Creator':invalid?'Invalid Reference Creator':serious?'Serious Test Creator':ambiguous?'Common Name Creator':failed?'Search Failure Creator':youth?'Young Fan Test Creator':'Browser Test Creator',description:'Creator channel'},contentDetails:{relatedPlaylists:{uploads:id}}}]};
    }else json={items:[{snippet:{title:'Camera review',description:'I tested a camera outdoors.',resourceId:{videoId:'abcdefghijk'},videoOwnerChannelId:u.searchParams.get('playlistId'),publishedAt:'2026-11-01'}}]};
    return route.fulfill({json});
  });
  await page.route('https://api.openai.com/**',route=>{
    if(route.request().headers().authorization!=='Bearer test-gpt-key')return route.fulfill({status:401,json:{error:{message:'Invalid API key'}}});
    if(route.request().method()==='GET'){health++;return route.fulfill({json:{id:'gpt-4o-mini'}});}
    gpt++;const body=route.request().postDataJSON();assert.equal(body.max_completion_tokens,1800);
    const prompt=JSON.parse(body.messages[1].content);assert(prompt.sources.every(s=>Array.isArray(s.passages)));assert.equal(prompt.searches.completed,3);assert(!prompt.sources.some(s=>s.kind==='video metadata'));
    const evidence={sourceId:prompt.channel.title==='Invalid Reference Creator'?'missing-source':'search0',passageId:0};
    const serious=prompt.channel.title==='Serious Test Creator';const youth=prompt.channel.title==='Young Fan Test Creator';
    const finding=youth?{area:'reputation',concern:'review',status:'allegation',riskCategory:'seriousPublicControversy',evidenceBasis:'credible reporting',subjectRole:'creator implicated',caseStatus:'current or unresolved',topic:'Conduct towards younger fans',explanation:'The creator has been mentioned in discussions about predatory influencers and allegations concerning young fans.',evidence:[evidence]}:serious?{area:'reputation',concern:'significant',status:'reported finding',riskCategory:'criminalProceedings',evidenceBasis:'credible reporting',subjectRole:'creator implicated',caseStatus:'current or unresolved',topic:'Criminal charges',explanation:'Police reported an arrest and criminal charges.',evidence:[evidence]}:{area:'content',concern:'significant',status:'content observation',riskCategory:'styleOrEntertainment',evidenceBasis:'opinion or commentary',subjectRole:'creator implicated',caseStatus:'not applicable',topic:'Presentation style',explanation:'The creator uses exaggerated presentation.',evidence:[evidence]};
    return route.fulfill({json:{usage:{prompt_tokens:750,completion_tokens:140},choices:[{finish_reason:'stop',message:{content:JSON.stringify({identityAssessment:(prompt.channel.title==='Common Name Creator'||youth)?'ambiguous':'clear',summary:'Public reputation search assessed.',findings:[finding]})}}]}});
  });
  await page.route('**/*influencers.club/**',route=>{other++;return route.abort();});
  const base='http://127.0.0.1:4173/pricingmodel/docs/';
  await page.goto(base+'#/settings');
  await page.getByRole('button',{name:'Download pricing backup',exact:true}).waitFor();
  assert.equal(await page.getByLabel('YouTube API key',{exact:true}).inputValue(),'test-youtube-key');
  assert.equal(await page.getByLabel('OpenAI API key',{exact:true}).inputValue(),'test-gpt-key');
  await page.getByRole('button',{name:'Save settings',exact:true}).click();
  await page.getByRole('link',{name:'Calculator',exact:true}).click();
  const frame=page.frameLocator('iframe');await frame.locator('#campaign-app').waitFor();await frame.getByText('Pricing backups',{exact:true}).waitFor({state:'hidden'});
  await page.getByRole('link',{name:'Brand Safety',exact:true}).click();
  await page.getByRole('link',{name:'GPT: connected',exact:true}).waitFor();
  await page.getByRole('link',{name:'YouTube: connected',exact:true}).waitFor();
  assert.equal(await page.getByText(/Uses the keys already saved/).count(),0);assert.equal(await page.getByText('Campaign context',{exact:true}).count(),0);assert.equal(await page.getByText('Include public reputation search',{exact:true}).count(),0);
  console.log('REVIEW_DESKTOP_IMAGE:'+ (await page.screenshot({type:'jpeg',quality:65,fullPage:true})).toString('base64'));
  await page.setViewportSize({width:390,height:900});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('REVIEW_MOBILE_IMAGE:'+ (await page.screenshot({type:'jpeg',quality:65,fullPage:true})).toString('base64'));
  await page.setViewportSize({width:1360,height:1000});
  await page.getByLabel('YouTube channels',{exact:true}).fill('@BrowserTest\nhttps://www.youtube.com/@browsertest\n@BrowserTwo\nnot-a-channel');
  await page.getByRole('button',{name:'Run review',exact:true}).click();
  await page.getByText('2 of 3 ready',{exact:true}).waitFor();
  assert.equal(await page.getByRole('region',{name:'Creator evidence details',exact:true}).count(),0);
  assert.equal(await page.locator('.review-summary-row').count(),3);
  assert.equal(await page.locator('.review-summary-row').first().locator('.review-quick-status').innerText(),'No concerns found');
  assert((await page.locator('.review-summary-row').first().locator('.review-summary-reason').innerText()).includes('3 completed public searches'));
  const downloadEvent=page.waitForEvent('download');
  await page.getByRole('button',{name:'Download report',exact:true}).first().click();
  const file=await downloadEvent;assert(file.suggestedFilename().endsWith('.html'));
  const downloaded=fs.readFileSync(await file.path(),'utf8');assert(downloaded.includes('Browser Test Creator'));assert(downloaded.includes('Entertainment commentary Clickbait thumbnails and reaction faces are entertainment style, not serious misconduct.'));assert(!downloaded.includes('test-gpt-key'));assert(downloaded.includes('Human decision'));
  await page.locator('.review-batch').scrollIntoViewIfNeeded();
  console.log('SUMMARY_DESKTOP_IMAGE:'+(await page.screenshot({type:'jpeg',quality:65})).toString('base64'));
  await page.setViewportSize({width:390,height:900});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('.review-batch').scrollIntoViewIfNeeded();console.log('SUMMARY_MOBILE_IMAGE:'+(await page.screenshot({type:'jpeg',quality:65})).toString('base64'));
  await page.setViewportSize({width:1360,height:1000});
  await page.getByRole('button',{name:'View details',exact:true}).first().click();
  await page.getByRole('heading',{name:'Browser Test Creator',exact:true}).waitFor();
  assert.equal(yt,2);assert.equal(searches,6);assert.equal(gpt,2);assert.equal(health,3);assert.equal(other,0);
  assert.equal(await page.locator('.review-citation blockquote').innerText(),'Entertainment commentary Clickbait thumbnails and reaction faces are entertainment style, not serious misconduct.');
  assert.equal(await page.getByText('Content suitability',{exact:true}).count(),0);assert.equal(await page.getByText('Commercial suitability',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Run review',exact:true}).click();
  await page.getByText('2 of 3 ready',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Run review',exact:true}).waitFor();
  assert.equal(yt,2);assert.equal(searches,6);assert.equal(gpt,2);
  assert.equal(await page.getByRole('region',{name:'Creator evidence details',exact:true}).count(),0);
  await page.getByRole('button',{name:'View details',exact:true}).first().click();
  await page.getByLabel('Reviewer',{exact:true}).fill('Test Reviewer');
  await page.getByLabel('Decision',{exact:true}).selectOption({label:'Escalate for further review'});
  assert(await page.getByRole('button',{name:'Save human decision',exact:true}).isDisabled());
  await page.getByLabel('I confirmed the channel identity, reviewed relevant original sources and checked content outside the automated text sample where needed.',{exact:true}).check();
  await page.getByRole('button',{name:'Save human decision',exact:true}).click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('precisify_review_reports_v1'))[0].reviewer),'Test Reviewer');
  await page.getByLabel('YouTube channels',{exact:true}).fill('@InvalidRef');
  await page.getByRole('button',{name:'Run review',exact:true}).click();await page.getByText('1 of 1 ready',{exact:true}).waitFor();
  assert.equal(await page.locator('.review-summary-row').first().locator('.review-quick-status').innerText(),'Check incomplete');
  await page.getByRole('button',{name:'View details',exact:true}).first().click();await page.getByRole('heading',{name:'Invalid Reference Creator',exact:true}).waitFor();
  assert.equal(await page.getByRole('alert').count(),0);assert.equal(await page.getByText('Insufficient evidence',{exact:true}).count(),1);
  await page.getByLabel('YouTube channels',{exact:true}).fill('@SeriousCase');
  await page.getByRole('button',{name:'Run review',exact:true}).click();await page.getByText('1 of 1 ready',{exact:true}).waitFor();
  assert.equal(await page.locator('.review-summary-row').first().locator('.review-quick-status').innerText(),'High concern');
  await page.getByLabel('YouTube channels',{exact:true}).fill('@YoungFans');
  await page.getByRole('button',{name:'Run review',exact:true}).click();await page.getByText('1 of 1 ready',{exact:true}).waitFor();
  assert.equal(await page.locator('.review-summary-row').first().locator('.review-quick-status').innerText(),'High concern');
  const safeguardingReason=await page.locator('.review-summary-row').first().locator('.review-summary-reason').innerText();
  assert(safeguardingReason.includes('identity check'));assert(safeguardingReason.includes('predatory conduct'));assert(!safeguardingReason.includes('mentioned in discussions'));assert(!safeguardingReason.includes('minors'));
  await page.getByLabel('YouTube channels',{exact:true}).fill('@Namesake');
  await page.getByRole('button',{name:'Run review',exact:true}).click();await page.getByText('1 of 1 ready',{exact:true}).waitFor();
  assert.equal(await page.locator('.review-summary-row').first().locator('.review-quick-status').innerText(),'Needs review');
  const previousGpt=gpt;await page.getByLabel('YouTube channels',{exact:true}).fill('@SearchFailure');
  await page.getByRole('button',{name:'Run review',exact:true}).click();await page.getByText(/The public reputation searches failed/).first().waitFor();
  assert.equal(gpt,previousGpt);assert.equal(await page.locator('.review-summary-row').first().locator('.review-quick-status').innerText(),'Check failed');
  await page.evaluate(()=>localStorage.setItem('brandSafety_openAiKey','bad-key'));
  await page.reload();await page.getByRole('link',{name:'GPT: error',exact:true}).waitFor();
  assert.equal(await page.getByRole('link',{name:'GPT: connected',exact:true}).count(),0);
  await page.evaluate(()=>localStorage.setItem('brandSafety_openAiKey','test-gpt-key'));
  await page.getByRole('link',{name:'Settings',exact:true}).first().click();
  await page.getByRole('button',{name:'Download pricing backup',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Download pricing backup',exact:true}).count(),1);
  assert.equal(await page.evaluate(()=>localStorage.getItem('brandSafety_openAiKey')),'test-gpt-key');
  assert.deepEqual(errors,[]);
  console.log('PASS Built UI: layout, mobile overflow, live connection states, pasted batches, deterministic citations, partial evidence, caching and sign off');
}finally{await browser?.close();server.kill();}
