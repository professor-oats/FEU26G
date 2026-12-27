const ghostToggle = document.querySelector('#ghost-toggle');
const ghostOn = sessionStorage.getItem('ghost') === 'on';

ghostToggle.setAttribute('aria-pressed', String(ghostOn));

if (ghostOn) {
  window.addEventListener('load', () => ghost_init(true));
}

ghostToggle.addEventListener('click', () => {
  sessionStorage.setItem('ghost', ghostOn ? 'off' : 'on');
  window.location.reload();
});