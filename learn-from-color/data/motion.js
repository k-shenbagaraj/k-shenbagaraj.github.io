const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const hover = matchMedia('(hover: hover)');
for (const link of document.querySelectorAll('.run-download')) {
  const image = link.querySelector('img');
  const still = image.getAttribute('src');
  function update() {
    const active = !link.closest('details')?.open ? false :
      link.matches(':focus-visible') || (hover.matches && link.matches(':hover'));
    const source = active && !reducedMotion.matches ? image.dataset.motion : still;
    if (image.getAttribute('src') !== source) image.setAttribute('src', source);
  }
  for (const event of ['pointerenter', 'pointerleave', 'focus', 'blur']) {
    link.addEventListener(event, update);
  }
  link.closest('details').addEventListener('toggle', update);
  reducedMotion.addEventListener('change', update);
}


for (const figure of document.querySelectorAll('.collection-preview')) {
  const image = figure.querySelector('img');
  const still = image.getAttribute('src');
  function update() {
    const active = figure.matches(':focus-visible') || (hover.matches && figure.matches(':hover'));
    const source = active && !reducedMotion.matches ? image.dataset.motion : still;
    if (image.getAttribute('src') !== source) image.setAttribute('src', source);
  }
  for (const event of ['pointerenter', 'pointerleave', 'focus', 'blur']) {
    figure.addEventListener(event, update);
  }
  reducedMotion.addEventListener('change', update);
}
