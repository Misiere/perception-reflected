// Pointer lock is deliberately unnecessary: mouse/pen dragging controls the camera.
export function bindDragLook(canvas,pose,blocked=()=>false){
 let drag=null;
 canvas.style.cursor='grab';
 function stop(){drag=null;canvas.style.cursor='grab';}
 const down=e=>{if(e.pointerType==='touch'||e.button!==0||blocked())return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};try{canvas.setPointerCapture?.(e.pointerId);}catch{}canvas.style.cursor='grabbing';};
 const move=e=>{if(!drag||e.pointerId!==drag.id||blocked())return;pose.yaw-=(e.clientX-drag.x)*.003;pose.pitch=Math.max(-1.3,Math.min(1.2,pose.pitch-(e.clientY-drag.y)*.003));drag.x=e.clientX;drag.y=e.clientY;};
 const up=e=>{if(drag&&e.pointerId===drag.id)stop();};
 canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',stop);canvas.addEventListener('lostpointercapture',stop);
 return {stop,destroy(){stop();canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',stop);canvas.removeEventListener('lostpointercapture',stop);}};
}
