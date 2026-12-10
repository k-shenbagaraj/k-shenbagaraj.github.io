const copyButton = document.querySelector('[data-copy-bib]');
if (copyButton && navigator.clipboard) {
  copyButton.hidden = false;
  copyButton.addEventListener('click', async () => {
    const code = document.querySelector('.bib-panel code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      copyButton.textContent = 'Copied';
    } catch {
      code.closest('details').open = true;
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copyButton.textContent = 'Text selected';
    }
  });
}
