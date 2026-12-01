const controls = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyZ', 'Space', 'KeyR'
]);

export function keyboard() {
  const down = new Set();
  let restart = false;
  window.addEventListener('keydown', event => {
    if (!controls.has(event.code)) return;
    event.preventDefault();
    if (event.code === 'KeyR' && !event.repeat) restart = true;
    down.add(event.code);
  });
  window.addEventListener('keyup', event => down.delete(event.code));
  window.addEventListener('blur', () => {
    down.clear();
    restart = false;
  });
  const held = (...keys) => keys.some(key => down.has(key));
  return {
    read() {
      return {
        x: Number(held('ArrowRight', 'KeyD')) - Number(held('ArrowLeft', 'KeyA')),
        y: Number(held('ArrowDown', 'KeyS')) - Number(held('ArrowUp', 'KeyW')),
        fire: held('KeyZ', 'Space')
      };
    },
    takeRestart() {
      const pressed = restart;
      restart = false;
      return pressed;
    }
  };
}
