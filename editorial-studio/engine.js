(function (root) {
  "use strict";
  function normalize(s) {
    return String(s).trim().toUpperCase().replace(/Ñ/g, "\u0001")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/\u0001/g, "Ñ").replace(/[\s-]/g, "");
  }
  function shuffle(a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    return b;
  }
  function parse(text) {
    const seen = new Set(), entries = [];
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const [raw, ...rest] = line.split("|");
      const word = normalize(raw);
      if (!/^[A-ZÑ]{2,}$/.test(word)) throw Error("Palabra inválida: " + raw);
      if (seen.has(word)) throw Error("Palabra duplicada: " + word);
      seen.add(word);
      entries.push({ word, clue: rest.join("|").trim() });
    }
    if (entries.length < 2 || entries.length > 100) throw Error("Ingresá entre 2 y 100 palabras.");
    return entries;
  }
  function crossword(entries, size, attempts) {
    const inside = (r,c) => r >= 0 && c >= 0 && r < size && c < size;
    let best = null;
    function trial() {
      const grid = Array.from({length:size}, () => Array(size).fill(null));
      const placed = [];
      function valid(word,r,c,d) {
        const dr = d === 1 ? 1 : 0, dc = d === 0 ? 1 : 0;
        if (!inside(r,c) || !inside(r+dr*(word.length-1),c+dc*(word.length-1))) return 0;
        const at = (y,x) => inside(y,x) ? grid[y][x] : null;
        if (at(r-dr,c-dc) || at(r+dr*word.length,c+dc*word.length)) return 0;
        let cross = 0;
        for (let k=0;k<word.length;k++) {
          const y=r+dr*k, x=c+dc*k, cell=at(y,x);
          if (cell) {
            if (cell.letter !== word[k] || cell.dirs.includes(d)) return 0;
            cross++;
          } else if (at(y+dc,x+dr) || at(y-dc,x-dr)) return 0;
        }
        return placed.length ? cross : 1;
      }
      function put(e,r,c,d) {
        const dr=d===1?1:0, dc=d===0?1:0;
        [...e.word].forEach((letter,k) => {
          const y=r+dr*k,x=c+dc*k;
          if (!grid[y][x]) grid[y][x]={letter,dirs:[]};
          grid[y][x].dirs.push(d);
        });
        placed.push({...e,r,c,d});
      }
      const pool=shuffle(entries).sort((a,b) => (b.word.length-a.word.length)+(Math.random()-.5)*5);
      const first=pool.find(e=>e.word.length<=size);
      if (!first) return null;
      pool.splice(pool.indexOf(first),1);
      put(first, Math.floor(size/2), Math.floor((size-first.word.length)/2),0);
      let remaining=pool, changed=true;
      while (remaining.length && changed) {
        changed=false;
        const next=[];
        for (const e of remaining) {
          const candidates=[];
          for (let r=0;r<size;r++) for (let c=0;c<size;c++) {
            if (!grid[r][c]) continue;
            for (let k=0;k<e.word.length;k++) if (e.word[k]===grid[r][c].letter) {
              for (let d=0;d<2;d++) {
                const y=r-(d===1?k:0),x=c-(d===0?k:0);
                const n=valid(e.word,y,x,d);
                if (n) candidates.push({r:y,c:x,d,score:n*3+Math.random()*3});
              }
            }
          }
          candidates.sort((a,b)=>b.score-a.score);
          if (!candidates.length) {next.push(e);continue;}
          const p=candidates[0];put(e,p.r,p.c,p.d);changed=true;
        }
        remaining=next;
      }
      let number=0, minR=size,minC=size,maxR=0,maxC=0;
      const starts=new Map();
      for (let r=0;r<size;r++) for (let c=0;c<size;c++) if (grid[r][c]) {
        minR=Math.min(minR,r);minC=Math.min(minC,c);maxR=Math.max(maxR,r);maxC=Math.max(maxC,c);
      }
      placed.slice().sort((a,b)=>a.r-b.r||a.c-b.c).forEach(p=>{
        const key=p.r+","+p.c;
        if (!starts.has(key)) starts.set(key,++number);
        p.number=starts.get(key);
      });
      const compact=grid.slice(minR,maxR+1).map(row=>row.slice(minC,maxC+1).map(v=>v?v.letter:null));
      placed.forEach(p=>{p.r-=minR;p.c-=minC;});
      return {kind:"cross",grid:compact,placed,missing:remaining.map(e=>e.word)};
    }
    for (let i=0;i<attempts;i++) {
      const result=trial();
      if (result && (!best || result.placed.length>best.placed.length)) best=result;
      if (best && best.missing.length===0) break;
    }
    if (!best) throw Error("Ninguna palabra cabe en la grilla.");
    return best;
  }
  function wordSearch(entries,size,attempts) {
    const dirs=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
    let best=null;
    for (let t=0;t<attempts;t++) {
      const grid=Array.from({length:size},()=>Array(size).fill(null)), placed=[], missing=[];
      const pool=shuffle(entries).sort((a,b)=>b.word.length-a.word.length);
      for (const e of pool) {
        const options=[];
        for (let r=0;r<size;r++) for (let c=0;c<size;c++) for (const [dr,dc] of dirs) {
          const er=r+dr*(e.word.length-1),ec=c+dc*(e.word.length-1);
          if (er<0||ec<0||er>=size||ec>=size) continue;
          let ok=true;
          for (let k=0;k<e.word.length;k++) {
            const v=grid[r+dr*k][c+dc*k];
            if (v && v!==e.word[k]) {ok=false;break;}
          }
          if (ok) options.push({r,c,dr,dc});
        }
        if (!options.length) {missing.push(e.word);continue;}
        const p=options[Math.floor(Math.random()*options.length)];
        [...e.word].forEach((ch,k)=>{grid[p.r+p.dr*k][p.c+p.dc*k]=ch;});
        placed.push({...e,...p});
      }
      const alphabet="ABCDEFGHIJKLMNÑOPQRSTUVWXYZ";
      grid.forEach(row=>row.forEach((v,i)=>{if (!v) row[i]=alphabet[Math.floor(Math.random()*alphabet.length)];}));
      const result={kind:"search",grid,placed,missing};
      if (!best || placed.length>best.placed.length) best=result;
      if (!missing.length) break;
    }
    return best;
  }
  const api={normalize,parse,crossword,wordSearch};
  if (typeof module!=="undefined" && module.exports) module.exports=api;
  else root.EditorialEngine=api;
})(typeof globalThis!=="undefined"?globalThis:this);
