// 隊友與一台怪都等速 6 m/s 繞圈，看二號畫面顯示的速度是否平穩、落後多少
window.go_ = async (list,sec=60) => { await LD(); await boot(2); await lobby(2); F[0].contentDocument.getElementById('rgo').click(); Object.assign(CB_,{off:1}); await run(2); const G0=g(0),G1=g(1),out=[];
  G0.sys.prep=0; window.BOT=(G)=>{G.p.hp=G.p.max;G.p.inv=9;};
  const ring=(t,r)=>[Math.cos(t*6/r)*r,Math.sin(t*6/r)*r];
  for(const [qz,lag,jit,loss] of list){ Object.assign(bus,{qz,lag,jit,loss}); let px=null,n=0,fz=0,sl=0,jp=0,runN=0,mx=0,del=[],E=0,ez=0,ej=0,ex=null; G0.q_().length=0; const e=G0.en.spawn('pincer',20,0,0); e.ep=86; for(const k of [...G0.en.list]) if(k!==e){G0.co.killed(k);G0.en.remove(k);} let T0=bus.t; const st=G0.en.update; G0.en.update=()=>{};
    await run(sec+8,()=>{ const t=bus.t/1000,[x,z]=ring(t,12); G0.p.pos.x=x;G0.p.pos.z=z;G0.p.pos.y=0;G0.p.vel.set(0,0,0); const [a,b]=ring(t,20); e.pos.set(a,0,b); if(bus.t-T0<8000)return; if(G1.state!=='play'||G0.state!=='play')window.BADST=G0.state+G1.state;
      const p=[...G1.co.peers.values()][0]; if(!p)return; const q=p.pos; if(px){const v=Math.hypot(q.x-px[0],q.z-px[1])*30; n++; if(v<1){fz++;runN++;mx=Math.max(mx,runN)}else runN=0; if(v<3)sl++; if(v>14)jp++; del.push(Math.hypot(q.x-x,q.z-z)/6*1000);} px=[q.x,q.z];
      const f=G1.en.list.find(k=>k.id===e.id); if(f){ if(ex){const v=Math.hypot(f.pos.x-ex[0],f.pos.z-ex[1])*30;E++; if(v<1)ez++; if(v>14)ej++;} ex=[f.pos.x,f.pos.z]; } });
    G0.en.update=st; del.sort((a,b)=>a-b); out.push([`併送${qz} 延遲${lag} 抖${jit} 掉${loss}`,`隊友停${(fz/n*100).toFixed(1)}% 慢${(sl/n*100).toFixed(1)}% 最長停${Math.round(mx*33)}ms 跳${jp}`,`怪停${(ez/E*100).toFixed(1)}% 跳${ej} n${E}`,`落後${Math.round(del[del.length>>1])}ms`]); }
  return JSON.stringify([Q.get('v')||'new',out,window.ERR?.slice(0,2),window.BADST]); };
window.CASES=[[0,60,40,.01],[0,120,110,.03],[250,120,110,.03],[500,120,110,.03]];
