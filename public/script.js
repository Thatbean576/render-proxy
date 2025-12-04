const btn = document.getElementById('loadBtn');
const input = document.getElementById('urlInput');
const iframe = document.getElementById('siteFrame');
const warning = document.getElementById('warning');
const gameCards = document.querySelectorAll('.game-card');

function loadURL(url) {
  warning.classList.add('hidden');
  iframe.src = `/proxy?url=${encodeURIComponent(url)}`;

  iframe.onload = () => {
    try {
      const doc = iframe.contentDocument || iframe.contentWindow.document;
      if (!doc || doc.body.innerHTML.trim() === "") {
        warning.classList.remove('hidden');
      }
    } catch (e) {
      warning.classList.remove('hidden');
    }
  };
}

btn.addEventListener('click', () => {
  const url = input.value.trim();
  if (!url) return alert("Enter a URL!");
  loadURL(url);
});

gameCards.forEach(card => {
  card.addEventListener('click', () => {
    const url = card.dataset.url;
    loadURL(url);
  });
});
