const citationCopyButton = document.querySelector('.cite-copy');
if (citationCopyButton && navigator.clipboard) {
  citationCopyButton.hidden = false;
  citationCopyButton.addEventListener('click', async () => {
    const code = citationCopyButton.closest('.cite-entry').querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      citationCopyButton.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      citationCopyButton.textContent = 'Text selected';
    }
  });
}
