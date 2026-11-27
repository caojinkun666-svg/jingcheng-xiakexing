export function setupActivities(clearMovement) {
  const dialog = document.querySelector('#activities');
  const listing = document.querySelector('#activity-list');
  const title = document.querySelector('#activities-title');
  const backButton = document.querySelector('#back-activities');
  const opener = document.querySelector('#open-activities');
  let frame = null;
  let selected = listing.querySelector('.event-cover');

  function showList() {
    frame?.remove();
    frame = null;
    listing.hidden = false;
    backButton.hidden = true;
    title.textContent = '京城活动';
    dialog.classList.remove('inside-event');
  }

  function backToList() {
    showList();
    selected.focus({preventScroll:true});
  }

  opener.addEventListener('click', () => {
    clearMovement();
    dialog.showModal();
    selected.focus({preventScroll:true});
  });

  listing.addEventListener('click', event => {
    const card = event.target.closest('button[data-entry]');
    if (!card || frame) return;
    selected = card;
    const name = card.querySelector('strong').textContent;
    title.textContent = name;
    listing.hidden = true;
    backButton.hidden = false;
    dialog.classList.add('inside-event');
    frame = document.createElement('iframe');
    frame.id = 'activity-frame';
    frame.title = name;
    frame.src = card.dataset.entry;
    dialog.append(frame);
    frame.focus();
  });

  window.addEventListener('message', event => {
    if (frame && event.source === frame.contentWindow && event.origin === location.origin &&
        event.data === 'lantern:return' && dialog.open) backToList();
  });
  backButton.addEventListener('click', backToList);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (frame) backToList();
    else dialog.close();
  });
  document.querySelector('#close-activities').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    showList();
    clearMovement();
    opener.focus({preventScroll:true});
  });
}
