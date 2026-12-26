// 逐格量：CPU、GPU（readPixels 等它畫完）、新編譯的材質、新上傳的貼圖／模型
window.spk = async (opt={}) => {
  const f=F[0],w=f.contentWindow,G=g(0); f.style.cssText='position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:9'; await new Promise(r=>setTimeout(r,200));
  G.cfg.gfx=opt.gfx??1; G.pr=opt.pr??1.25; w.dispatchEvent(new Event('resize')); window.DRAW=1;
  const g1=g(1); if(g1&&!g1.nd_){g1.nd_=1;g1.renderer.render=()=>{};}
  const gl=G.renderer.getContext(),px=new Uint8Array(4),info=G.renderer.info;
  const S=window.SPK={fr:[],bad:[],cpu:[]}; const nm=()=>new Set(info.programs.map(p=>p.id));
  let pn=nm(),tx=info.memory.textures,ge=info.memory.geometries; const st0=G.step;
  G.step=dt=>{ const t0=performance.now(); st0(dt); const t1=performance.now(); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); const t2=performance.now();
    const n=nm(),nw=info.programs.filter(p=>!pn.has(p.id)).map(p=>p.name+':'+p.cacheKey.length),tot=t2-t0; S.fr.push(tot); S.cpu.push(t1-t0);
    if(tot>25||nw.length) S.bad.push({t:+(bus.t/1000).toFixed(1),ms:tot|0,cpu:(t1-t0)|0,w:G.wave,s:G.state,n:G.en.list.length,ty:[...new Set(G.en.list.map(e=>e.type))].join(),prog:nw,dt:info.memory.textures-tx,dg:info.memory.geometries-ge});
    pn=n;tx=info.memory.textures;ge=info.memory.geometries; };
  return [w.innerWidth,w.innerHeight,G.renderer.domElement.width,info.programs.length];
};
window.spr=()=>{const s=[...SPK.fr].sort((a,b)=>a-b),c=[...SPK.cpu].sort((a,b)=>a-b),q=(a,p)=>+a[a.length*p|0]?.toFixed(1);return {n:s.length,p50:q(s,.5),p95:q(s,.95),p99:q(s,.99),max:s.at(-1)|0,cpu50:q(c,.5),cpu99:q(c,.99),over25:s.filter(x=>x>25).length,bad:SPK.bad.slice(0,45),st:g(0).info().state+g(0).wave,t:bus.t/1000|0,err:window.ERR?.slice(0,3)};};
