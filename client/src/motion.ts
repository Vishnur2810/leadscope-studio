// Delegation keeps feedback alive when a link replaces the current screen.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

document.addEventListener('click', (event) => {
  if (reducedMotion.matches || !(event.target instanceof Element)) return;
  const control = event.target.closest<HTMLElement>('button, a[href], [role="button"], [role="link"]');
  if (!control || control.matches(':disabled, [aria-disabled="true"]')) return;

  const bounds = control.getBoundingClientRect();
  const x = event.detail ? event.clientX : bounds.left + bounds.width / 2;
  const y = event.detail ? event.clientY : bounds.top + bounds.height / 2;
  const ring = document.createElement('span');
  ring.className = 'click-wave';
  ring.setAttribute('aria-hidden', 'true');
  ring.style.left = x + 'px';
  ring.style.top = y + 'px';
  document.body.appendChild(ring);
  const pulse = ring.animate(
    [{ transform: 'scale(.25)', opacity: .85 }, { transform: 'scale(1)', opacity: 0 }],
    { duration: 330, easing: 'cubic-bezier(.2,.7,.2,1)' },
  );
  pulse.onfinish = pulse.oncancel = () => ring.remove();
}, true);
