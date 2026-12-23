(function () {
  "use strict";
  const $=id=>document.getElementById(id);
  const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const engine=EditorialEngine;
  let result=null, settings=null, pages=[];
  const measure=document.createElement("canvas").getContext("2d");
  function wrap(text,width,size,bold=false) {
    measure.font=(bold?"bold ":"")+size+"px Georgia, serif";
    const lines=[];let line="";
    for (const word of String(text).split(/\s+/)) {
      if (line && measure.measureText(line+" "+word).width>width) {lines.push(line);line="";}
      if (measure.measureText(word).width>width) {
        for (const ch of word) {
          if (line && measure.measureText(line+ch).width>width) {lines.push(line);line="";}
          line+=ch;
        }
      } else line+=(line?" ":"")+word;
    }
    if (line) lines.push(line);
    return lines.length?lines:[""];
  }
  function render(solution) {
    const {w,h,m,title}=settings, usable=w-2*m, all=[];
    let parts=[], y=0;
    function txt(x,base,value,size,extra="") {
      parts.push('<text x="'+x+'" y="'+base+'" font-family="Georgia, serif" font-size="'+size+'" fill="#000" '+extra+'>'+esc(value)+'</text>');
    }
    function begin(first) {
      parts=[];y=m;
      for (const line of wrap(title,usable,first?6:4.3,true)) {
        y+=first?7.3:5.5;txt(m,y,line,first?6:4.3,'font-weight="bold"');
      }
      y+=5;
      txt(m,y,solution?"Solución":"Juego para el lector",3.2);
      y+=6;
    }
    function finish() {
      const n=all.length+1;
      txt(w-m,h-m/2,String(n),3,'text-anchor="end"');
      all.push('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'mm" height="'+h+'mm" viewBox="0 0 '+w+' '+h+'"><rect width="'+w+'" height="'+h+'" fill="white"/>'+parts.join("")+'</svg>');
    }
    function room(height) {
      if (y+height>h-m-4) {finish();begin(false);}
    }
    function heading(s) {
      room(13);y+=4.5;txt(m,y,s,4.2,'font-weight="bold"');y+=3;
    }
    function paragraph(s) {
      const lines=wrap(s,usable,3.45);
      for (const line of lines) {room(4.6);y+=4.6;txt(m,y,line,3.45);}
      y+=1.3;
    }
    begin(true);
    const grid=result.grid, rows=grid.length, cols=grid[0].length;
    const cell=Math.min(usable/cols,(h-2*m)*.45/rows,12);
    const x0=(w-cell*cols)/2, y0=y+2;
    const starts=new Map(result.placed.map(p=>[p.r+","+p.c,p.number]));
    const highlights=new Set();
    if (solution && result.kind==="search") {
      result.placed.forEach(p=>{for(let k=0;k<p.word.length;k++) highlights.add((p.r+p.dr*k)+","+(p.c+p.dc*k));});
    }
    for(let r=0;r<rows;r++) for(let c=0;c<cols;c++) {
      const x=x0+c*cell, top=y0+r*cell, letter=grid[r][c];
      const black=result.kind==="cross" && !letter;
      const fill=black?"#000":highlights.has(r+","+c)?"#c7c7c7":"#fff";
      parts.push('<rect x="'+x+'" y="'+top+'" width="'+cell+'" height="'+cell+'" fill="'+fill+'" stroke="#000" stroke-width=".22"/>');
      if (result.kind==="cross" && letter && starts.has(r+","+c)) {
        txt(x+cell*.08,top+cell*.29,starts.get(r+","+c),cell*.25);
      }
      if (letter && (solution || result.kind==="search")) {
        const offset=result.kind==="cross"?.14:0;
        txt(x+cell/2,top+cell*(.72+offset),letter,cell*(result.kind==="cross"?.50:.62),'text-anchor="middle"');
      }
    }
    y=y0+rows*cell+4;
    if (result.kind==="cross") {
      for(let d=0;d<2;d++) {
        heading(d===0?"Horizontales":"Verticales");
        result.placed.filter(p=>p.d===d).sort((a,b)=>a.number-b.number)
          .forEach(p=>paragraph(p.number+". "+p.clue+(solution?" ["+p.word+"]":"")));
      }
    } else {
      heading("Palabras a encontrar");
      paragraph(result.placed.map(p=>p.word).sort().join(" · "));
    }
    finish();return all;
  }
  function refresh() {
    if (!result) return;
    pages=render($("version").value==="solution");
    $("preview").replaceChildren();
    pages.forEach((svg,i)=>{
      const box=document.createElement("div");box.className="sheet";box.innerHTML=svg;
      const label=document.createElement("p");label.textContent="Página "+(i+1);box.prepend(label);
      for(const format of ["svg","png"]) {
        const b=document.createElement("button");b.className="secondary";b.textContent=format.toUpperCase();
        b.onclick=()=>downloadPage(i,format);box.append(b);
      }
      $("preview").append(box);
    });
    const style=$("pageStyle")||document.createElement("style");
    style.id="pageStyle";style.textContent="@page { size: "+settings.w+"mm "+settings.h+"mm; margin: 0; }";
    if (!style.parentNode) document.head.append(style);
    $("printout").innerHTML=pages.map(s=>'<div class="print-page">'+s+'</div>').join("");
    for(const id of ["pdf","svg","png"]) $(id).disabled=false;
  }
  function saveBlob(blob,name) {
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  function filename(i,ext) {
    const slug=settings.title.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/gi,"-").replace(/^-|-$/g,"")||"juego";
    return slug+"-"+$("version").value+"-"+(i+1)+"."+ext;
  }
  async function downloadPage(i,format) {
    const blob=new Blob([pages[i]],{type:"image/svg+xml;charset=utf-8"});
    if(format==="svg") {saveBlob(blob,filename(i,"svg"));return;}
    const url=URL.createObjectURL(blob);
    try {
      const image=new Image();image.src=url;await image.decode();
      const dpi=Number($("dpi").value),canvas=document.createElement("canvas");
      canvas.width=Math.round(settings.w/25.4*dpi);canvas.height=Math.round(settings.h/25.4*dpi);
      const ctx=canvas.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const output=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
      if (!output) throw Error("No se pudo crear el PNG.");
      // Canvas exports pixel dimensions. Some editors default to 96 ppi on import.
      saveBlob(output,filename(i,"png"));
    } catch(e) {$("status").textContent=e.message;}
    finally {URL.revokeObjectURL(url);}
  }
  $("generate").onclick=()=>{
    try {
      const entries=engine.parse($("words").value);
      const [w,h]=$("page").value.split(",").map(Number),m=Number($("margin").value);
      if(!Number.isFinite(m)||m<8||m>35) throw Error("El margen debe estar entre 8 y 35 mm.");
      const kind=$("kind").value,size=Number($("size").value),tries=Number($("tries").value);
      if(kind==="cross" && entries.some(e=>!e.clue)) throw Error("Cada palabra del crucigrama necesita una pista.");
      $("generate").disabled=true;$("status").textContent="Generando diseño…";
      setTimeout(()=>{
        try {
          const candidate=kind==="cross"?engine.crossword(entries,size,tries):engine.wordSearch(entries,size,tries);
          if(candidate.missing.length) {
            $("status").textContent="No entraron todas las palabras. Probá una grilla mayor o ajustá el banco. Sin ubicar: "+candidate.missing.join(", ");
            return;
          }
          result=candidate;settings={w,h,m,title:$("title").value.trim()||"Pasatiempo"};
          $("status").textContent="Diseño completo · "+result.placed.length+" palabras. Revisá la vista antes de exportar.";
          refresh();
        } catch(e) {$("status").textContent=e.message;}
        finally {$("generate").disabled=false;}
      },30);
    } catch(e) {$("status").textContent=e.message;}
  };
  $("version").onchange=refresh;
  $("pdf").onclick=()=>window.print();
  $("svg").onclick=()=>pages.forEach((_,i)=>downloadPage(i,"svg"));
  $("png").onclick=async()=>{for(let i=0;i<pages.length;i++) await downloadPage(i,"png");};
  $("savebank").onclick=()=>saveBlob(new Blob([$("words").value],{type:"text/plain;charset=utf-8"}),"banco-palabras.txt");
  $("import").onchange=async event=>{
    const file=event.target.files[0];if(!file) return;
    try {
      const text=(await file.text()).replace(/^\uFEFF/,"");
      const lines=text.split(/\r?\n/).filter(x=>x.trim());
      const mapped=lines.map(l=>{
        const fields=l.match(/"(?:[^"]|"")*"|[^;\t]+/g)||[];
        return fields.map(v=>v.trim().replace(/^"|"$/g,"").replace(/""/g,'"'));
      });
      if(mapped.length && /^(palabra|word)$/i.test(mapped[0][0])) mapped.shift();
      if(mapped.some(v=>v.length<2)) throw Error("Usá dos columnas separadas por punto y coma o tabulación.");
      const bank=mapped.map(v=>v[0]+" | "+v.slice(1).join("; ")).join("\n");
      engine.parse(bank);$("words").value=bank;$("status").textContent="Banco importado. Generá un nuevo diseño.";
    } catch(e) {$("status").textContent=e.message;}
    event.target.value="";
  };
})();
