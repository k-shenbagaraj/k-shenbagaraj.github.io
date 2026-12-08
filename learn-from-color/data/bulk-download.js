(() => {
  const buttons = document.querySelectorAll('#all-zips, .subset-download');
  for (const button of buttons) {
    const collection = button.closest('article');
    const labelElement = button.querySelector('.action-label');
    const label = labelElement.textContent;
    const status = collection ? collection.querySelector('.subset-status') : document.querySelector('#bulk-status');
    const links = [...(collection || document).querySelectorAll('.run-download')];
    let timer;
    function finish(message) {
      clearTimeout(timer);
      timer = undefined;
      labelElement.textContent = label;
      delete button.dataset.running;
      buttons.forEach(other => { other.disabled = false; });
      status.textContent = message;
    }
    button.addEventListener('click', () => {
      if (timer !== undefined) {
        finish('Stopped requesting files. Downloads already started continue in your browser.');
        return;
      }
      buttons.forEach(other => { other.disabled = other !== button; });
      let index = 0;
      labelElement.textContent = 'Stop requests';
      button.dataset.running = '';
      function requestNext() {
        const frame = document.createElement('iframe');
        frame.hidden = true;
        frame.title = 'Recording ZIP download';
        frame.src = links[index++].href;
        document.body.append(frame);
        status.textContent = 'Allow multiple downloads if prompted. Requested ' + index + ' of ' + links.length + ' files.';
        if (index < links.length) timer = setTimeout(requestNext, 1800);
        else finish('All ZIPs requested. Check your browser’s downloads for progress or blocked files.');
      }
      requestNext();
    });
  }
})();
