// copy buttons: each [data-copy] copies the .prompt just before it
document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
  const t = b.previousElementSibling.innerText.trim();
  try { await navigator.clipboard.writeText(t); } catch { const r = document.createRange(); r.selectNodeContents(b.previousElementSibling); getSelection().removeAllRanges(); getSelection().addRange(r); document.execCommand('copy'); }
  b.classList.add('is-done'); b.textContent = 'Copied'; setTimeout(() => { b.classList.remove('is-done'); b.textContent = 'Copy prompt'; }, 1800);
}));
