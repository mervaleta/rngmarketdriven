'use strict';
(()=>{
 const root=document.getElementById('project-content');
 if(!root)return;
 const id=new URLSearchParams(location.search).get('p')||'';
 const project=typeof PROJECT_DATA==='object'&&/^[a-z0-9-]{1,80}$/.test(id)&&Object.hasOwn(PROJECT_DATA,id)?PROJECT_DATA[id]:null;
 const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
 const panel=()=>node('section',undefined,'panel');
 const makeLink=(label,href,primary)=>{const a=node('a',label,'button'+(primary?' primary':''));a.href=href;a.rel='noreferrer';return a;};
 root.replaceChildren();
 if(!project){const el=panel();el.append(node('h1','Ficha no encontrada'),makeLink('Ver todos los proyectos','../',true));root.append(el);return;}
 document.title=project.name+' · Seguimiento';
 const top=panel();top.append(node('p',project.area,'muted'),node('h1',project.name),node('p',project.description));
 const meta=node('div',undefined,'meta');
 [['Estado',project.status],['Prioridad',project.priority||'Sin asignar'],['Hito',project.date?project.date.split('-').reverse().join('/'):'Por definir']].forEach(([label,value])=>{const block=node('div');block.append(node('span',label),node('strong',value));meta.append(block);});
 top.append(meta);
 if(project.links.length){const links=node('div',undefined,'links');project.links.forEach((url,i)=>{if(url.startsWith('https://'))links.append(makeLink(project.id==='libro-humor-mercados'?(i===0?'Regalo empresarial':'Tienda del libro'):project.id==='tickerdex-glosario'?(i===0?'Tickerdex':'Glosario'):'Abrir proyecto',url,i===0));});top.append(links);}
 root.append(top);
 const grid=node('div',undefined,'grid'), next=panel(), completed=panel();
 function list(lines,done){const ul=node('ul',undefined,'task-list'+(done?' completed':''));lines.forEach(text=>{const li=node('li');li.append(node('span',done?'✓':'○','task-marker'),node('span',text));ul.append(li);});return ul;}
 next.append(node('h2','Próximos pasos'),node('p','Acciones propuestas, pendientes de priorizar.','muted'),list(project.tasks,false));
 completed.append(node('h2','Avances confirmados'));
 if(project.completed.length)completed.append(list(project.completed,true));else completed.append(node('p','Todavía no hay un avance registrado en esta ficha.','muted'));
 if(project.id==='libro-humor-mercados'){completed.append(node('h2','Seguimiento comercial'),node('p','Compradores empresariales anteriores y nuevos prospectos: registrar sólo avances generales. Los nombres, datos de contacto y condiciones comerciales quedan fuera de esta página abierta.','muted'));}
 grid.append(next,completed);root.append(grid);
})();
