
(function(){var c=window.CRYPTO_DASH;if(!c)return;
var s=document.createElement('section');s.className='cd-wrap';s.id='console';
s.style.setProperty('--cd-accent',c.accent);if(c.dark){s.style.setProperty('--cd-bg','#101318');s.style.setProperty('--cd-fg','#f4f6f8');s.style.setProperty('--cd-card','#171b22');}
var chips=c.chips.map(function(x,i){return '<button class="cd-chip" aria-pressed="'+(i==0)+'" data-f="'+x+'">'+x+'</button>'}).join('');
var rows=c.rows.map(function(r){return '<div class="cd-row" data-cat="'+r[3]+'" data-text="'+(r[0]+' '+r[1]).toLowerCase()+'" style="--c:'+r[4]+'"><div><b>'+r[0]+'</b><small>'+r[1]+'</small></div><div><b>'+r[2]+'</b></div></div>'}).join('');
var assets=c.assets.map(function(a){return '<div class="cd-asset" data-cat="'+a[3]+'" data-text="'+a[0].toLowerCase()+'"><b>'+a[0]+'</b><div>'+a[1]+' <span class="cd-up">'+a[2]+'</span></div><svg viewBox="0 0 100 34" preserveAspectRatio="none"><polyline points="'+a[4]+'" fill="none" stroke="#22c55e" stroke-width="2"/></svg></div>'}).join('');
s.innerHTML='<form class="cd-search" role="search"><input type="search" placeholder="'+c.placeholder+'" aria-label="Search console"><span class="cd-scope">Console <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg></span><button class="cd-go" aria-label="Search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button></form>'
+'<h2 class="cd-title">'+c.title+'</h2><p class="cd-sub">'+c.sub+'</p>'
+'<div class="cd-related"><span>Related:</span>'+chips+'</div>'
+'<div class="cd-filters"><button class="cd-fbtn cd-round" aria-label="Filters"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 8h10M18 8h2M4 16h4M12 16h8"/><circle cx="16" cy="8" r="2"/><circle cx="10" cy="16" r="2"/></svg></button>'
+c.filters.map(function(f){return '<button class="cd-fbtn" data-f="'+f+'">'+f+'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg></button>'}).join('')+'</div>'
+'<div class="cd-console"><nav class="cd-rail" aria-label="Console">'+c.rail.map(function(r,i){return '<span class="'+(i==1?'on':'')+'" title="'+r+'"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg></span>'}).join('')+'</nav>'
+'<div class="cd-main"><div class="cd-head"><h3>Overview</h3><span class="cd-mini">Sample preview</span></div><div class="cd-grid">'
+'<div><div class="cd-card"><h4>'+c.chartTitle+'</h4><div class="cd-big">'+c.big+' <span class="cd-up">'+c.delta+'</span></div><canvas class="cd-chart" width="640" height="150" aria-label="Sample bar chart"></canvas></div>'
+'<div class="cd-card" style="margin-top:18px"><h4>'+c.breakTitle+'</h4>'+rows+'</div></div>'
+'<div><div class="cd-card cd-ringwrap"><div class="cd-ring" style="--p:'+c.health+'%"><i>'+c.health+'%</i></div><b>'+c.healthLabel+'</b><small>Sample readiness, not live funds</small></div>'
+'<div class="cd-tabs"><b>Trending</b><span>Top movers</span><span>New</span></div><div class="cd-assets">'+assets+'</div></div>'
+'</div><p class="cd-note">'+c.note+'</p></div></div>';
var foot=document.querySelector('footer');(foot?foot.parentNode:document.body).insertBefore(s,foot||null);
var cv=s.querySelector('canvas'),x=cv.getContext('2d'),d=c.series,mx=Math.max.apply(null,d);
d.forEach(function(v,i){var h=v/mx*130;x.fillStyle=(i>15&&i<24)?'#f97316':'#60a5fa';x.fillRect(i*(640/d.length)+2,150-h,640/d.length-4,h);});
function apply(q,f){s.querySelectorAll('[data-text]').forEach(function(el){var ok=(!q||el.dataset.text.indexOf(q)>-1)&&(!f||f=='All'||el.dataset.cat==f);el.classList.toggle('cd-hide',!ok);});}
var cur='All';
s.querySelector('form').addEventListener('submit',function(e){e.preventDefault();apply(s.querySelector('input').value.trim().toLowerCase(),cur);});
s.querySelector('input').addEventListener('input',function(e){apply(e.target.value.trim().toLowerCase(),cur);});
s.querySelectorAll('[data-f]').forEach(function(b){b.addEventListener('click',function(){cur=b.dataset.f;s.querySelectorAll('.cd-chip').forEach(function(ch){ch.setAttribute('aria-pressed',ch.dataset.f==cur)});apply(s.querySelector('input').value.trim().toLowerCase(),cur);});});
})();
