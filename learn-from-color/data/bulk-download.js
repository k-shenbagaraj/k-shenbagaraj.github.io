(() => {
  const button = document.querySelector('#all-zips');
  const status = document.querySelector('#bulk-status');
  const links = [...document.querySelectorAll('.run-download')];
  let timer;
  function finish(message) {
    clearTimeout(timer);
    timer = undefined;
    button.textContent = 'Download all 38 ZIPs';
    status.textContent = message;
  }
  button.addEventListener('click', () => {
    if (timer !== undefined) {
      finish('Stopped requesting files. Downloads already started continue in your browser.');
      return;
    }
    let index = 0;
    button.textContent = 'Stop requesting ZIPs';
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
})();
