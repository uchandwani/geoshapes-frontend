// triangleTheoremsEngineFactory.js — touch-safe, finger-friendly

export function triangleTheoremsEngineFactory(cfg = {}) {
  let canvasEl, ctx, onChangeCb;
  let dragging = null;
  let pendingTriangleType = null;
  const mode = cfg?.mode || "midsegment";

  const state = {
    A: { x: 280, y: 120 },
    C: { x: 220, y: 410 },
    F: { x: 620, y: 410 },
    tB: 0.42,
  };

  const sub = (a,b)=>({x:a.x-b.x,y:a.y-b.y});
  const add = (a,b)=>({x:a.x+b.x,y:a.y+b.y});
  const scale=(v,s)=>({x:v.x*s,y:v.y*s});
  const length=(v)=>Math.hypot(v.x,v.y);
  const normalize=(v)=>{const L=length(v)||1; return {x:v.x/L,y:v.y/L};};
  const dot=(a,b)=>a.x*b.x+a.y*b.y;
  const cross=(a,b)=>a.x*b.y-a.y*b.x;

  function lerp(A,B,t){return add(A,scale(sub(B,A),t));}
  function angleAt(P,Q,R){const u=normalize(sub(Q,P)), v=normalize(sub(R,P));
    const d=Math.min(1,Math.max(-1,dot(u,v))); return Math.abs((Math.acos(d)*180)/Math.PI); }
  function lineLineIntersection(P,r,Q,s){const rxs=cross(r,s); if(Math.abs(rxs)<1e-6) return null;
    const t=cross(sub(Q,P),s)/rxs; return add(P,scale(r,t));}

  const getDPR = () => (canvasEl?.clientWidth ? canvasEl.width / canvasEl.clientWidth : 1) || 1;

  function getPointerPos(evt){
    const rect = canvasEl.getBoundingClientRect();
    const dpr = getDPR();
    const p = evt.touches?.[0] ?? evt; // mouse or touch
    return { x:(p.clientX-rect.left)*dpr, y:(p.clientY-rect.top)*dpr };
  }

  let geom = null;
  function computeGeom(){
    const {A,C,F,tB} = state;
    const midAC=lerp(A,C,0.5), midAF=lerp(A,F,0.5), midCF=lerp(C,F,0.5);
    const B_on_AC=lerp(A,C,tB);
    const vCF=sub(F,C);
    const D_on_AF=lineLineIntersection(B_on_AC,vCF,A,sub(F,A)) ?? lerp(A,F,0.5);
    const AC=length(sub(C,A)), AF=length(sub(F,A));
    const tBis=AC/(AC+AF);
    const E_on_CF=lerp(C,F,tBis);
    const angleA=angleAt(A,C,F), angleC=angleAt(C,A,F), angleF=angleAt(F,A,C);
    return {
      A,C,F, midAC, midAF, midCF, B_on_AC, D_on_AF, E_on_CF,
      len:{ AB:length(sub(B_on_AC,A)), BC:length(sub(C,B_on_AC)),
            AD:length(sub(D_on_AF,A)), DF:length(sub(F,D_on_AF)),
            BD:length(sub(D_on_AF,B_on_AC)), CF:length(sub(F,C)),
            CE:length(sub(E_on_CF,C)), EF:length(sub(F,E_on_CF)), AC, AF },
      ang:{ ABD:angleAt(B_on_AC,A,D_on_AF), ADB:angleAt(D_on_AF,A,B_on_AC),
            ACF:angleAt(C,A,F), AFC:angleAt(F,A,C),
            CAE:angleAt(A,C,E_on_CF), FAE:angleAt(A,F,E_on_CF),
            A:angleA, C:angleC, F:angleF },
    };
  }

  function init({ canvasEl: cEl, onChange }){
    canvasEl = cEl;
    ctx = canvasEl.getContext("2d");
    onChangeCb = onChange;

    // ★ IMPORTANT: let touch events reach us instead of scrolling/zooming
    canvasEl.style.touchAction = "none";
    canvasEl.style.userSelect  = "none";
    canvasEl.addEventListener("contextmenu", (e)=>e.preventDefault());

    // Mouse
    canvasEl.addEventListener("mousedown", onPointerDown);
    canvasEl.addEventListener("mousemove", onPointerMove);
    window.addEventListener("mouseup", onPointerUp);
    // Touch (non-passive so we can preventDefault)
    canvasEl.addEventListener("touchstart", onPointerDown, { passive:false });
    canvasEl.addEventListener("touchmove",  onPointerMove, { passive:false });
    window.addEventListener("touchend", onPointerUp);
    window.addEventListener("touchcancel", onPointerUp);

    if (pendingTriangleType){ _applyTrianglePreset(pendingTriangleType); pendingTriangleType=null; }
    else if (cfg.initialType){ _applyTrianglePreset(cfg.initialType); }

    render();
  }

  function destroy(){
    canvasEl?.removeEventListener("contextmenu", (e)=>e.preventDefault());
    canvasEl?.removeEventListener("mousedown", onPointerDown);
    canvasEl?.removeEventListener("mousemove", onPointerMove);
    window.removeEventListener("mouseup", onPointerUp);
    canvasEl?.removeEventListener("touchstart", onPointerDown);
    canvasEl?.removeEventListener("touchmove", onPointerMove);
    window.removeEventListener("touchend", onPointerUp);
    window.removeEventListener("touchcancel", onPointerUp);
    document.body.classList.remove("draglock");
  }

  function setState(next){ Object.assign(state,next||{}); render(); }
  function updateFromInputs(){}

  function setVertices(v){
    if(!v) return;
    if(v.A) state.A={x:v.A[0],y:v.A[1]};
    if(v.C) state.C={x:v.C[0],y:v.C[1]};
    if(v.F) state.F={x:v.F[0],y:v.F[1]};
    render();
  }

  const TRI_PRESETS = {
    acute:  [[0.38,0.18],[0.18,0.85],[0.82,0.76]],
    right:  [[0.26,0.24],[0.22,0.85],[0.82,0.85]],
    obtuse: [[0.18,0.20],[0.28,0.85],[0.85,0.70]],
  };
  function _applyTrianglePreset(type){
    const preset = TRI_PRESETS[type] || TRI_PRESETS.acute;
    const w = canvasEl?.width || 800;
    const h = canvasEl?.height || 500;
    const [A,C,F] = preset.map(([nx,ny])=>[nx*w, ny*h]);
    setVertices({A,C,F});
  }
  function setTriangleType(type){ if(!canvasEl){ pendingTriangleType=type; return; } _applyTrianglePreset(type); }
  function setFigure(fig){ if(!fig) return; const t=String(fig).replace(/^triangle[:/-]/i,"").toLowerCase();
    if(t==="acute"||t==="right"||t==="obtuse") setTriangleType(t); }

  function getMeasured(){ return geom ? { len:geom.len, ang:geom.ang } : null; }

  // interaction
  const baseHitR = 22;
  const hitRadius = () => baseHitR * getDPR();
  const hit = (pt,P)=>Math.hypot(pt.x-P.x, pt.y-P.y) <= hitRadius();

  
  function clamp01(x){ return Math.max(0, Math.min(1,x)); }

  function onPointerDown(evt) {
  const p = getPointerPos(evt);
  if (!geom) return;

  if (hit(p, geom.A)) dragging = "A";
  else if (hit(p, geom.C)) dragging = "C";
  else if (hit(p, geom.F)) dragging = "F";
  else if (mode === "basic-prop" && hit(p, geom.B_on_AC)) dragging = "B";

  if (dragging) {
    // NEW: lock page scroll during drag (pairs with CSS: body.draglock { touch-action:none; overflow:hidden; })
    document.body.classList.add("draglock");
    evt.preventDefault();           // stop page from scrolling on touch
  }
}

  function onPointerMove(evt) {
  if (!dragging || !geom) return;
  const p = getPointerPos(evt);

  if (dragging === "A") state.A = p;
  else if (dragging === "C") state.C = p;
  else if (dragging === "F") state.F = p;
  else if (dragging === "B") {
    const ACv = sub(state.C, state.A);
    const t = dot(sub(p, state.A), ACv) / (dot(ACv, ACv) || 1);
    state.tB = Math.max(0, Math.min(1, t));
  }

  render();
  evt.preventDefault(); // keep blocking scroll while moving
}

  function onPointerUp()
    {
    dragging=null;
    document.body.classList.remove("draglock");
    }


  function render(){
    if(!ctx) return;
    const w=canvasEl.width, h=canvasEl.height;
    ctx.clearRect(0,0,w,h);
    ctx.lineWidth=2; ctx.lineJoin="round"; ctx.lineCap="round";
    geom = computeGeom();

    // triangle
    stroke("#1976D2", p=>{ p.moveTo(geom.A.x,geom.A.y); p.lineTo(geom.C.x,geom.C.y); p.lineTo(geom.F.x,geom.F.y); p.closePath(); });

    // construction
    if(mode==="midsegment"){
      const B=geom.midAC, D=geom.midAF;
      stroke("#D32F2F", p=>{ p.moveTo(B.x,B.y); p.lineTo(D.x,D.y); });
      drawDot(B,"B"); drawDot(D,"D"); drawDot(geom.midCF,"E");
    } else if (mode==="basic-prop"){
      const B=geom.B_on_AC, D=geom.D_on_AF;
      stroke("#D32F2F", p=>{ p.moveTo(B.x,B.y); p.lineTo(D.x,D.y); });
      drawDot(B,"B"); drawDot(D,"D");
    } else if (mode==="angle-bisector"){
      const E=geom.E_on_CF;
      stroke("#D32F2F", p=>{ p.moveTo(geom.A.x,geom.A.y); p.lineTo(E.x,E.y); });
      drawDot(E,"E");
    }

    // vertices
    drawDot(geom.A,"A","#333",8);
    drawDot(geom.C,"C","#333",8);
    drawDot(geom.F,"F","#333",8);

    // HUD
    ctx.fillStyle="#111"; ctx.font="14px sans-serif";
    if(mode==="midsegment"){
      ctx.fillText(`|BD|=${geom.len.BD.toFixed(1)}   |CF|=${geom.len.CF.toFixed(1)}   (BD ≈ CF/2)`, 12, 22);
    } else if (mode==="basic-prop"){
      const r1=geom.len.AB/(geom.len.BC||1), r2=geom.len.AD/(geom.len.DF||1);
      ctx.fillText(`AB/BC=${r1.toFixed(2)}   AD/DF=${r2.toFixed(2)}`, 12, 22);
    } else if (mode==="angle-bisector"){
      ctx.fillText(`∠CAE=${geom.ang.CAE.toFixed(1)}   ∠FAE=${geom.ang.FAE.toFixed(1)}   CE:EF ≈ AC:AF`, 12, 22);
    } else {
      ctx.fillText(`∠A=${geom.ang.A.toFixed(1)}   ∠C=${geom.ang.C.toFixed(1)}   ∠F=${geom.ang.F.toFixed(1)}`, 12, 22);
    }

    onChangeCb?.({ mode, measures:getMeasured() });
  }

  function stroke(color,builder){
    ctx.strokeStyle=color; ctx.beginPath();
    const p={ moveTo:(...a)=>ctx.moveTo(...a), lineTo:(...a)=>ctx.lineTo(...a), closePath:()=>ctx.closePath() };
    builder(p); ctx.stroke();
  }

  function drawDot(P, label, color = "#333", r = 8) {
  ctx.beginPath(); ctx.fillStyle = color; ctx.arc(P.x, P.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.strokeStyle = "rgba(37,99,235,.25)"; ctx.lineWidth = 2; ctx.arc(P.x, P.y, r + 6, 0, Math.PI * 2); ctx.stroke();
  if (label) { ctx.fillStyle = "#111"; ctx.font = "12px sans-serif"; ctx.fillText(label, P.x + r + 6, P.y - r - 2); }
}


  return { init, destroy, render, setState, updateFromInputs, setFigure, setTriangleType, setVertices, getMeasured };
}
