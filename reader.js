import {scans} from './scans.js'
import {icon as I} from './icons.js'
import {makeLayout,pageAt,visible,remap} from './layout.mjs'
export async function read(note,file,st,save,finish){
 const d=document.querySelector('#reader'),q=s=>d.querySelector(s),id=note.id
 let layout,scale=1,fit=true,disposed=false,resize,observer,frame,current=-1
 const btn=(k,icon,title)=>`<button id="${k}" class="icon" aria-label="${title}" title="${title}">${I(icon)}</button>`
 d.innerHTML=`<div class="toolbar"><div>${btn('back','x','Close reader')}${btn('toggle','panel-left','Page thumbnails')}<strong>${note.title}</strong></div>
 <div class="center">${btn('prev','chevron-left','Previous page')}<input id="num" type="number" title="PDF page number. Handwritten labels may differ." aria-label="Page number" min="1" max="${note.pages}" value="${st.page[id]||1}"> / ${note.pages}${btn('next','chevron-right','Next page')}<i></i>${btn('out','minus','Zoom out')}<span id="pct">100%</span>${btn('in','plus','Zoom in')}${btn('fit','scan','Fit to width')}</div>
 <div>${btn('mark','bookmark','Bookmark PDF')}${btn('done','circle-check','Mark complete')}<a class="icon" href="${file}" target="_blank" rel="noopener noreferrer" aria-label="Open original PDF in a new tab" title="Open PDF in a new tab"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 4h6v6m0-6L10 14M10 5H4v15h15v-6"/></svg></a></div></div>
 <div class="workspace ${innerWidth<800?'closed':''}"><div class="thumbs"></div><div tabindex="0" class="scroll"><div class="paperstack"><p class="blank">Opening PDF…</p></div></div></div>`
 const sc=q('.scroll'),stack=q('.paperstack'),sidebar=q('.thumbs'),input=q('#num'),renders=new Map()
 const click=(k,fn)=>q('#'+k).onclick=fn
 d.onclose=()=>{disposed=true;cancelAnimationFrame(frame);resize?.disconnect();observer?.disconnect();for(const el of renders.values())el.cancel?.();d.innerHTML='';finish()}
 d.showModal()
 click('back',()=>d.close())
 function badges(){
 for(let [name,field,t] of [['mark','saved',['Bookmark PDF','Remove bookmark']],['done','done',['Mark complete','Mark incomplete']]]){
 let el=q('#'+name),active=!!st[field][id]
 el.classList.toggle('on',active);el.title=t[+active];el.setAttribute('aria-label',el.title)
 el.onclick=()=>{st[field][id]=!active;save();badges()}
 }}
 badges()
 try{
 if(scans[id]?.length!==note.pages)throw Error('Missing page index')
 const sizes=note.sizes.map(([width,height])=>({width,height})),wide=Math.max(...sizes.map(s=>s.width))
 stack.innerHTML=''
 let firstPaint=false
 const cache=new Map()
 // Each PDF page contains one JPEG. Fetch its exact stream and restore the
 // original PDF margins. Some JPEG streams also have PDF Flate compression.
 async function pageBlob(i,signal){
   if(cache.has(i))return cache.get(i)
   const [start,length,,,,,flate]=scans[id][i]
   const res=await fetch(file,{headers:{Range:`bytes=${start}-${start+length-1}`},signal,priority:i===current?'high':'low'})
   if(res.status!==206){
     await res.body?.cancel()
     throw Error('Partial download unavailable')
   }
   const data=await res.arrayBuffer()
   if(data.byteLength!==length)throw Error('Unexpected scan size')
   const bytes=flate?await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer():data
   const blob=new Blob([bytes],{type:'image/jpeg'})
   if(signal.aborted)throw signal.reason
   if(cache.size>=6)cache.delete(cache.keys().next().value)
   cache.set(i,blob)
   return blob
 }
 async function paint(container,i){
   const ctrl=new AbortController()
   const label=document.createElement('span')
   label.style.cssText='display:block;padding:28px;color:#52637a;font-size:14px'
   label.textContent='Loading page '+(i+1)+'…'
   container.replaceChildren(label)
   container.cancel=()=>ctrl.abort()
   const [, ,w,h,x,y]=scans[id][i],size=sizes[i]
   const img=new Image()
   img.alt=note.title+', page '+(i+1)
   Object.assign(img.style,{position:'absolute',left:100*x/size.width+'%',bottom:100*y/size.height+'%',width:100*w/size.width+'%',height:100*h/size.height+'%'})
   let src
   try{
     const blob=await pageBlob(i,ctrl.signal)
     if(ctrl.signal.aborted)return
     img.src=src=URL.createObjectURL(blob)
     await img.decode()
     if(disposed||ctrl.signal.aborted||!container.isConnected)return
     container.replaceChildren(img)
     if(!firstPaint){
       firstPaint=true
       for(const b of sidebar.children)observer.observe(b)
       requestAnimationFrame(update)
     }
   }catch(err){
     if(disposed||ctrl.signal.aborted)return
     const retry=document.createElement('button')
     retry.textContent='Retry page '+(i+1)
     retry.className='primary'
     retry.onclick=()=>{container.replaceChildren();paint(container,i)}
     container.replaceChildren(retry)
   }finally{if(src)URL.revokeObjectURL(src)}
 }
 function update(){
 if(!layout||disposed)return
 let y=sc.scrollTop-16,h=sc.clientHeight
 const index=sc.scrollTop>0 && sc.scrollHeight-sc.scrollTop-h<2 ? note.pages-1 : pageAt(layout,y+Math.min(h*.42,layout.pages[0].height*.5))
 if(index!==current){
 current=index;st.page[id]=index+1;st.last=id;save()
 if(document.activeElement!==input)input.value=index+1
 q('#prev').disabled=index===0;q('#next').disabled=index===note.pages-1
 sidebar.querySelector('.selected')?.classList.remove('selected')
 let t=sidebar.children[index];t.classList.add('selected')
 if(t.offsetTop<sidebar.scrollTop||t.offsetTop+t.offsetHeight>sidebar.scrollTop+sidebar.clientHeight)sidebar.scrollTop=t.offsetTop-sidebar.clientHeight/2+t.offsetHeight/2
 }
 let show=visible(layout,y,h,firstPaint?1:0)
 for(let [i,el] of renders)if(!show.includes(i)){el.cancel?.();el.remove();renders.delete(i)}
 for(let i of show.sort((a,b)=>Math.abs(a-index)-Math.abs(b-index))){
 if(renders.has(i))continue
 let p=layout.pages[i],el=document.createElement('div')
 el.className='sheet';el.style.textAlign='center';el.setAttribute('aria-label','Page '+(i+1))
 Object.assign(el.style,{width:p.width+'px',height:p.height+'px',top:p.top+'px'})
 renders.set(i,el);stack.append(el);paint(el,i)
 }
 }
 function jump(i,smooth=false){
 i=Math.max(0,Math.min(note.pages-1,i))
 input.value=i+1
 sc.scrollTo({top:layout.pages[i].top,behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'})
 update()
 }
 function zoom(next){
 const old=layout,y=sc.scrollTop,atEnd=current===note.pages-1
 scale=Math.max(.15,Math.min(next,4))
 for(const el of renders.values()){el.cancel?.();el.remove()}renders.clear()
 layout=makeLayout(sizes,scale)
 stack.style.height=layout.height+'px';stack.style.width=wide*scale+'px'
 q('#pct').textContent=Math.round(scale*100)+'%'
 q('#out').disabled=scale<=.15;q('#in').disabled=scale>=4
 sc.scrollTop=atEnd?Math.max(layout.pages[current].top,remap(old,layout,y)):old?remap(old,layout,y):0
 if(old)update()
 }
 function fitted(){return Math.min((sc.clientWidth-32)/wide,1.52)}
 function change(f){fit=false;zoom(scale*f)}
 click('out',()=>change(.8));click('in',()=>change(1.25))
 click('fit',()=>{fit=true;zoom((sc.clientWidth-32)/wide)})
 click('toggle',()=>{q('.workspace').classList.toggle('closed')})
 click('prev',()=>jump(current-1,true));click('next',()=>jump(current+1,true))
 input.onfocus=()=>input.select()
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur()}}
 input.onblur=()=>{const i=Math.round(+input.value||current+1)-1;if(i!==current)jump(i);else input.value=current+1}
 d.onkeydown=e=>{
 if(e.target===input)return
 if(['ArrowLeft','ArrowRight','PageUp','PageDown','Home','End'].includes(e.key)){
 e.preventDefault();jump(e.key==='Home'?0:e.key==='End'?note.pages-1:current+(['ArrowLeft','PageUp'].includes(e.key)?-1:1))
 }}
 sidebar.innerHTML=sizes.map((s,i)=>`<button aria-label="Go to page ${i+1}" data-index="${i}"><span style="aspect-ratio:${s.width}/${s.height}"></span>${i+1}</button>`).join('')
 observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){
 observer.unobserve(e.target)
 const img=new Image()
 img.alt='';img.decoding='async';img.fetchPriority='low'
 img.style.cssText='width:100%;height:100%;object-fit:contain'
 img.src=new URL('../thumbs/'+id+'/'+(+e.target.dataset.index+1)+'.jpg',file).href
 e.target.firstChild.append(img)
 }},{root:sidebar,rootMargin:'100px'})
 for(let b of sidebar.children){b.onclick=()=>{jump(+b.dataset.index);if(innerWidth<800)q('.workspace').classList.add('closed')}}
 const start=st.page[id]||1
 zoom(fitted());jump(start-1)
 sc.onscroll=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(update)}
 resize=new ResizeObserver(()=>{if(disposed)return;if(fit&&Math.abs(scale-fitted())>.005)zoom(fitted());else update()})
 resize.observe(sc);sc.focus()
 }catch(e){if(!disposed){console.error(e);stack.innerHTML='<p class="blank">Could not open this PDF. Open the original PDF or reopen the reader.</p>'}}
}
