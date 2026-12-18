import {notes,roles} from './catalog.js'
import {icon as I} from './icons.js'
import {read} from './reader.js'
// The scanned notes stay in the public Vercel build, outside this repository.
const source=n=>'https://above-human-notes-8dc2.vercel.app/pdf/'+n.id+'.pdf'
const $=s=>document.querySelector(s),all=Object.values(notes)
const st=JSON.parse(localStorage.getItem('above-v1')||'null')||{role:0,done:{},saved:{},page:{},dark:false}
const save=()=>localStorage.setItem('above-v1',JSON.stringify(st))
let tab='paths',fold=new Set(),filter='All',libraryRole=-1
const tabs={paths:['route','Learning paths'],library:['library','Library'],saved:['bookmark','Bookmarks']}
const btn=(a,label,icon,active=false)=>`<button class="icon ${active?'active':''}" title="${label}" aria-label="${label}" data-action="${a}">${I(icon)}</button>`
const role=()=>roles[st.role],ids=r=>r.steps.flatMap(s=>s.ids),total=a=>a.reduce((n,i)=>n+notes[i].pages,0),done=a=>a.filter(i=>st.done[i]).length
function nav(){
 document.body.classList.toggle('dark',st.dark)
 $('nav').innerHTML=Object.entries(tabs).map(([key,[icon,title]])=>`<button data-action="nav:${key}" class="${key==tab?'here':''}">${I(icon,18)}${title}</button>`).join('')
 $('.tools').innerHTML=`<button class="search" aria-label="Search notes" data-action="find">${I('search',17)} <span>Search notes</span><kbd>⌘ K</kbd></button>`+btn('theme',st.dark?'Light mode':'Dark mode',st.dark?'sun':'moon')
}
function row(n){
 const i=n.id
 return `<div class="row"><button class="open" data-action="open:${i}"><span class="pdf">${I('file-text',26)}<b>PDF</b></span><span><strong>${n.title}</strong><small>${tab==="paths"?"":n.about+" · "}${n.pages} pages${st.page[i]?' · Last read p. '+st.page[i]:''}</small></span></button>
 ${btn('save:'+i,st.saved[i]?'Remove bookmark':'Bookmark '+n.title,'bookmark',st.saved[i])}
 <button aria-label="${st.done[i]?'Mark incomplete':'Mark complete'}: ${n.title}" title="${st.done[i]?'Mark incomplete':'Mark complete'}" class="icon complete ${st.done[i]?'checked':''}" data-action="done:${i}"><span>${st.done[i]?I('check',14):''}</span></button></div>`
}
function side(){
 const offset=$('.roles')?.scrollLeft||0
 const a=ids(role()),d=done(a),p=Math.round(100*d/a.length)
 $('aside').innerHTML=`<h3>Career paths</h3><div class="roles">${roles.map((r,i)=>`<button data-action="role:${i}" class="${st.role===i?'chosen':''}">${I(r.icon,20)}${r.name}${st.role==i?I('chevron-right',16):''}</button>`).join('')}</div>
 <section class="progress"><div>Path progress <b>${p}%</b></div><progress max="${a.length}" value="${d}"></progress><small>${d} of ${a.length} PDFs completed</small></section>`
 const rail=$('.roles'),active=$('.chosen')
 rail.scrollLeft=offset
 if(active.getBoundingClientRect().left<rail.getBoundingClientRect().left||active.getBoundingClientRect().right>rail.getBoundingClientRect().right)rail.scrollLeft=active.offsetLeft-rail.clientWidth/2+active.offsetWidth/2
}
function path(){
 const r=role(),a=ids(r),first=a.find(i=>!st.done[i]),resume=a.includes(st.last)&&!st.done[st.last]?st.last:first
 $('main').innerHTML=`<section class="hero"><div class="eyebrow">${I('route',16)} Learning path</div><h1>${r.name}</h1>
 <div class="meta">${I('layers',17)} ${r.steps.length} stages <i></i> ${I('file-text',17)} ${a.length} PDFs <i></i> ${I('book-open',17)} ${total(a)} pages</div>
 <button class="primary" data-action="open:${resume||a[0]}">${I('play',16)} ${!first?'Review path':st.page[resume]||done(a)?'Continue learning':'Start learning'}</button></section>
 <div class="compact-progress">${done(a)} of ${a.length} PDFs completed<progress value="${done(a)}" max="${a.length}"></progress></div><div class="bar"><h2>Study roadmap</h2><button data-action="foldall">${fold.size?'Expand all':'Collapse all'}${I('chevron-down',16)}</button></div>
 ${r.steps.map((s,j)=>`<section class="stage ${fold.has(j)?'fold':''}"><button aria-expanded="${!fold.has(j)}" class="stageTitle" data-action="fold:${j}"><span class="num">${done(s.ids)===s.ids.length?I('check'):j+1}</span><strong>${s.label}</strong><small>${done(s.ids)}/${s.ids.length} completed</small>${I('chevron-down',18)}</button>
 ${fold.has(j)?'':`<div class="group">${s.ids.map(i=>row(notes[i])).join('')}<div class="goal">${I('target',17)}<span><b>Checkpoint</b> ${s.goal}</span></div></div>`}</section>`).join('')}`
}
function library(){
 const list=all.filter(n=>(tab==='library'||st.saved[n.id])&&(libraryRole<0||ids(roles[libraryRole]).includes(n.id))&&(filter==='All'||(filter==='Completed'?st.done[n.id]:filter==='Unread'?!st.done[n.id]&&!st.page[n.id]:st.page[n.id]&&!st.done[n.id]))).sort((a,b)=>a.title.localeCompare(b.title))
 $('main').innerHTML=`<h1>${tabs[tab][1]}</h1><p>${list.length} PDFs · ${total(list.map(n=>n.id))} pages</p><div class="filters"><select id="byrole" aria-label="Filter by career"><option value="-1">All paths</option>${roles.map((r,i)=>`<option value="${i}" ${libraryRole===i?'selected':''}>${r.name}</option>`).join('')}</select><select aria-label="Reading status" id="byprogress">${['All','Unread','Reading','Completed'].map(v=>`<option ${filter==v?'selected':''} value="${v}">${v==='All'?'All statuses':v}</option>`).join('')}</select></div>
 <div class="group">${list.map(row).join('')||'<p class="blank">'+(tab==='saved'&&!Object.values(st.saved).some(Boolean)?'Use the bookmark icon on any PDF to save it here.':'No notes match these filters.')+'</p>'}</div>`
 $('#byrole').onchange=e=>{libraryRole=+e.target.value;library()}
 $('#byprogress').onchange=e=>{filter=e.target.value;library()}
}
function render(){nav();$('.shell').classList.toggle('single',tab!=='paths');if(tab==='paths'){side();path()}else library();save()}
function go(t){tab=t;filter='All';libraryRole=-1;render();window.scrollTo(0,0)}
function find(){
 const dialog=$('#search')
 $('.find').innerHTML=I('search')+'<input type=search aria-label="Search notes" placeholder="Search PDFs, topics or roles…">'+btn('close','Close search','x')
 const input=$('.find input')
 input.oninput=()=>{let q=input.value.toLowerCase().trim()
 $('#results').innerHTML=all.filter(n=>[n.name,n.title,n.about,...roles.filter(r=>ids(r).includes(n.id)).map(r=>r.name)].join(' ').toLowerCase().includes(q)).map(n=>`<button data-action="open:${n.id}"><strong>${n.title}</strong><small>${n.about}</small></button>`).join('')||'<p class="blank">No matching notes</p>'}
 input.oninput();dialog.showModal();input.focus()
}
let busy=false
async function open(i){
 if(busy)return
 busy=true
 $('#search').close()
 try{
 const file=await source(notes[i])
 if(!file)return
 await read(notes[i],file,st,save,()=>{render();busy=false})
 }catch(e){console.error(e);alert('Could not load this PDF. Please try reopening it.')}
 finally{if(!$('#reader').open)busy=false}
}
document.addEventListener('click',e=>{
 let b=e.target.closest('[data-action]')
 if(!b)return
 let [k,id]=b.dataset.action.split(':'),i=Number(id)
 switch(k){
 case 'nav':return go(id)
 case 'role':st.role=i;fold.clear();go('paths');return
 case 'theme':st.dark=!st.dark;nav();save();return
 case 'foldall':fold=fold.size?new Set():new Set(role().steps.map((s,j)=>j));break
 case 'fold':fold.has(i)?fold.delete(i):fold.add(i);break
 case 'open':return open(i)
 case 'save':st.saved[i]=!st.saved[i];break
 case 'done':st.done[i]=!st.done[i];break
 case 'find':return find()
 case 'close':return b.closest('dialog').close()
 }
 render()
 let same=document.querySelector('[data-action="'+b.dataset.action+'"]');same?.focus({preventScroll:true})
})
$('.brand').onclick=e=>{e.preventDefault();go('paths')}
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!$('dialog[open]')){e.preventDefault();find()}})
for(let d of [$('#search')])d.onclick=e=>{if(e.target===d&&e.clientX<d.getBoundingClientRect().left||e.target===d&&e.clientX>d.getBoundingClientRect().right)d.close()}

render()
