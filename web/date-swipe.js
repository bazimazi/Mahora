// Horizontal gestures page the calendar. CSS leaves scrolling and zoom to the browser.
export function listenDateSwipes(surface,selector,blocked,step) {
  let swipe;
  surface.addEventListener('touchstart', event=>{
    const grid = event.target.closest(selector);
    swipe = grid && !blocked() && event.touches.length === 1 ?
      {grid,x:event.touches[0].clientX,y:event.touches[0].clientY} : null;
  },{passive:true});
  surface.addEventListener('touchcancel',()=>{ swipe = null; });
  surface.addEventListener('touchend', event=>{
    const start = swipe;
    swipe = null;
    if (!start?.grid.isConnected || blocked() || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 52 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    if (event.cancelable) event.preventDefault();
    step(start.grid,(dx < 0) !== (start.grid.dir === 'rtl') ? 1 : -1);
  },{passive:false});
}
