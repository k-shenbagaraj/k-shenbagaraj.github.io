const citationCopyButton = document.querySelector('.cite-copy');
if (citationCopyButton && navigator.clipboard) {
  const icon = citationCopyButton.innerHTML;
  let reset;
  citationCopyButton.hidden = false;
  citationCopyButton.addEventListener('click', async () => {
    const code = citationCopyButton.closest('.cite-entry').querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      citationCopyButton.querySelector('svg').innerHTML = '<path d="m5 12 4 4L19 6"/>';
      citationCopyButton.setAttribute('aria-label', 'Copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      citationCopyButton.setAttribute('aria-label', 'Citation selected');
    }
    clearTimeout(reset);
    reset = setTimeout(() => {
      citationCopyButton.innerHTML = icon;
      citationCopyButton.setAttribute('aria-label', 'Copy BibTeX');
    }, 1800);
  });
}
