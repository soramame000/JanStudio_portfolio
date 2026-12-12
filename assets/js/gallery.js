(() => {
  const $ = (s, el=document) => el.querySelector(s);
  const menu=$('.menu-toggle'),nav=$('#gallery-nav');
  const closeMenu=()=>{nav?.classList.remove('is-open');menu?.setAttribute('aria-expanded','false');};
  menu?.addEventListener('click',()=>{const open=nav.classList.toggle('is-open');menu.setAttribute('aria-expanded',String(open));});
  nav?.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav?.classList.contains('is-open')){closeMenu();menu.focus();}});
  document.querySelectorAll('[data-visual]').forEach(b=>b.addEventListener('click',()=>{
    document.querySelectorAll('[data-visual]').forEach(x=>{x.classList.toggle('is-active',x===b);x.setAttribute('aria-pressed',String(x===b));});
    document.querySelectorAll('[data-view]').forEach(v=>{v.hidden=v.dataset.view!==b.dataset.visual;});
  }));
  for(const type of ['contextmenu','dragstart']) document.addEventListener(type,e=>{if(e.target instanceof Element&&e.target.closest('img,.art-frame,.room-art'))e.preventDefault();});
  const money=n=>'¥'+Number(n).toLocaleString('ja-JP');
  // Translated pages define JAN_STUDIO_MESSAGES to map messages returned by the server.
  const say=m=>{const M=window.JAN_STUDIO_MESSAGES;return M&&m?(M.map[m]||M.fallback):m;};
  async function api(url,options={}){const r=await fetch(url,{...options,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json',...options.headers}});const data=await r.json();if(!r.ok){const error=new Error(say(data.message)||'ただいま受付の準備中です。時間をおいてご確認ください。');error.status=r.status;throw error;}return data;}
  const panel=$('[data-acquisition]');
  if(panel){
    const button=$('[data-acquire]',panel),status=$('[data-acquire-status]',panel),consent=$('[name=terms]',panel);let state,requestId=crypto.randomUUID(),busy=false;
    function apply(s){state=s;button.hidden=!s.ready;button.disabled=!s.ready||busy;const mail=$('[data-acquisition-mail]',panel);mail?.classList.toggle('primary',!s.ready);mail?.classList.toggle('secondary',s.ready);const label=$('[data-edition-state]',panel);label.textContent=s.ready?(s.next?`Edition of ${s.limit} — #${s.next}/${s.limit} Available`:s.collected===s.limit?'Collected':'All editions under consideration'):'Preparing for acquisition';
      if(s.next&&s.amount){const price=$('[data-current-price]',panel);price.firstChild.textContent=money(s.amount);$('small',price).textContent=`Edition #${s.next}/${s.limit} / 税込`;}
      $('[data-terms-consent]',panel).hidden=!s.ready||!s.next;
      button.disabled=!s.ready||!s.next||busy;button.innerHTML=s.ready&&s.next?`Acquire this Edition <span>${money(s.amount)}</span>`:'Acquire this Edition <span>'+ (s.collected===s.limit?'Collected':'準備中')+'</span>';
      document.querySelectorAll('[data-edition-number]').forEach(el=>{const n=Number(el.dataset.editionNumber);el.classList.toggle('is-collected',s.numbers?.collected?.includes(n));el.classList.toggle('is-reserved',s.numbers?.reserved?.includes(n));el.classList.toggle('is-next',s.next===n);});
      document.querySelectorAll('[data-tier-from]').forEach(el=>el.classList.toggle('is-current',s.next>=Number(el.dataset.tierFrom)&&s.next<=Number(el.dataset.tierTo)));
      if(s.ready)status.textContent=s.next?'選択した用紙サイズと、制作・配送条件をご確認ください。':'エディションの状況を確認しています。';
    }
    async function refresh(){try{apply(await api('/api/editions/'+encodeURIComponent(panel.dataset.acquisition)));}catch{button.disabled=true;}}
    refresh();
    function syncSize(){const selected=$('[name=size]:checked',panel);$('[data-size-summary]',panel).textContent=`${selected.dataset.sizeLabel} / 用紙 ${selected.dataset.paperSize}`;const choice=$('[data-viewing-form] [name=size]');if(choice){choice.value=selected.value;choice.dispatchEvent(new Event('change',{bubbles:true}));}}
    panel.addEventListener('change',e=>{if(e.target.name==='size'){requestId=crypto.randomUUID();consent.checked=false;syncSize();}});
    syncSize();
    button.addEventListener('click',async()=>{
      if(!state?.ready||!state.next||busy)return;
      if(!consent.checked){status.textContent='制作・配送・返品・支払条件を確認して、確認欄を選択してください。';consent.focus();return;}
      busy=true;button.disabled=true;status.textContent='このエディションのお手続きを準備しています…';
      try{const data=await api('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({work:panel.dataset.acquisition,size:$('[name=size]:checked',panel).value,requestId,expectedAmount:state.amount,expectedNumber:state.next,consent:true})});const u=new URL(data.url);if(u.protocol!=='https:'||u.hostname!=='checkout.stripe.com')throw new Error('決済画面を確認できませんでした。');location.assign(u.href);}catch(e){busy=false;if(e.status===409){consent.checked=false;await refresh();}status.textContent=e.message;status.classList.add('is-error');button.disabled=!state?.ready||!state?.next;}
    });
  }
  const form=$('[data-viewing-form]');
  if(form){
    let busy=false,submitted=false;
    const work=new URLSearchParams(location.search).get('work');if(work&&[...form.elements.work.options].some(o=>o.value===work))form.elements.work.value=work;
    function syncCorrespondence(){const option=form.elements.work.selectedOptions[0],title=option.value==='undecided'?'':option.textContent.replace('（準備中）',''),section=form.closest('[data-viewing-section]'),link=$('[data-correspondence-mail]',section),label=$('[data-correspondence-title]',section);if(!link)return;const url=new URL(link.href);url.searchParams.set('subject',title?title+'｜エディションのご相談':'JAN STUDIO｜作品のご相談');url.searchParams.set('body',(url.searchParams.get('body')||'').replace(/【ご検討中の作品】[^\n]*/,'【ご検討中の作品】'+(title||'検討中')).replace(/【ご検討サイズ】[^\n]*/,'【ご検討サイズ】'+form.elements.size.selectedOptions[0].textContent).replace(/【ご希望】[^\n]*/,'【ご希望】'+form.elements.purpose.selectedOptions[0].textContent+' / '+form.elements.usage.selectedOptions[0].textContent));link.href=url.href;label.textContent='Private Viewing'+(title?' — '+title:'');}
    syncCorrespondence();form.addEventListener('change',syncCorrespondence);
    api('/api/status',{signal:AbortSignal.timeout(15000)}).then(s=>{if(s.viewing){form.hidden=false;$('fieldset',form).disabled=false;$('[data-viewing-readiness]').textContent='オンラインでご相談を送信できます。写真の添付は任意です。';$('[data-correspondence-mail]',form.closest('[data-viewing-section]'))?.classList.replace('primary','secondary');}else{$('[data-viewing-readiness]').textContent='オンライン相談は準備中です。メールでご相談を承ります。';}}).catch(()=>{$('[data-viewing-readiness]').textContent='オンライン受付の接続を確認できませんでした。ページを再読み込みするか、メールでご相談ください。';});
    async function wallPreview(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20_000_000)throw new Error('壁面写真は20MB以下のJPEG・PNG・WebPを選んでください。');const b=await createImageBitmap(file,{imageOrientation:'from-image'});const scale=Math.min(1,1600/Math.max(b.width,b.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(b.width*scale));c.height=Math.max(1,Math.round(b.height*scale));c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();return await new Promise((resolve,reject)=>c.toBlob(v=>v?resolve(v):reject(new Error('写真を変換できませんでした。')),'image/webp',.84));}
    form.addEventListener('submit',async e=>{e.preventDefault();if(busy||submitted||!form.reportValidity())return;const status=$('[data-viewing-status]',form),button=$('button[type=submit]',form);busy=true;button.disabled=true;form.setAttribute('aria-busy','true');status.classList.remove('is-error');status.textContent='送信しています…';
      try{const data=new FormData(form),file=form.elements.wall.files[0];data.delete('wall');if(file)data.append('wall',await wallPreview(file),'wall-preview.webp');const result=await api('/api/private-viewing',{method:'POST',body:data});submitted=true;status.textContent=`${say(result.message)} 受付番号：${result.reference}。エディションの予約・確保は行われていません。`;$('fieldset',form).hidden=true;form.reset();status.focus();}catch(error){status.textContent=error.message+' 入力内容はそのまま残っています。';status.classList.add('is-error');}finally{busy=false;button.disabled=submitted;form.removeAttribute('aria-busy');}
    });
  }
  document.querySelectorAll('[data-copy-email]').forEach(button=>button.addEventListener('click',async()=>{const status=$('[data-copy-status]',button.closest('.correspondence-card'));try{await navigator.clipboard.writeText(button.dataset.copyEmail);status.textContent='メールアドレスをコピーしました。';}catch{status.textContent='メールアドレスを選択してコピーしてください：'+button.dataset.copyEmail;}}));
  const collector=$('[data-collector-status]');
  if(collector){const id=new URLSearchParams(location.search).get('session_id');history.replaceState(null,'',location.pathname);if(!id||!/^cs_(?:test_|live_)?[A-Za-z0-9]{10,240}$/.test(id)){collector.textContent='このページは、エディションのお手続き完了後にご案内します。';}else api('/api/collector?session_id='+encodeURIComponent(id)).then(s=>{collector.textContent=s.paid?'このエディションを迎えていただき、ありがとうございます。入金を確認しました。':'お手続きの入金確認をお待ちしています。';const detail=$('[data-collector-detail]');detail.textContent=`${s.title} / Edition #${s.number}/${s.limit} / ${s.size} / ${money(s.amount)}`;if(s.paid)$('.collector-timeline li').classList.add('is-complete');}).catch(e=>{collector.textContent=e.message;});}
  document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));document.querySelectorAll('[data-genre]').forEach(p=>p.hidden=b.dataset.filter!=='all'&&!p.dataset.genre.split(' ').includes(b.dataset.filter));}));
  const dialog=$('.lightbox');if(dialog){document.querySelectorAll('[data-lightbox]').forEach(b=>b.addEventListener('click',()=>{const img=$('img',b),large=$('img',dialog);large.src=img.src;large.alt=img.alt;dialog.showModal();}));$('[data-close-lightbox]').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});}
})();
