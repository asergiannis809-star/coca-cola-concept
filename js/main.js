// Interactions and animation go here.
const hero = document.querySelector('.hero');
const slides = document.querySelector('.slides');
const dots = document.querySelectorAll('.dot');
// Add a copy of the first slide to the end
const firstCopy = slides.firstElementChild.cloneNode(true);
firstCopy.ariaHidden = 'true';
slides.append(firstCopy);

function goNext() {
  const maxScroll = slides.scrollWidth - slides.clientWidth;
  const atEnd = slides.scrollLeft >= maxScroll - 5;

  // On the copy of slide 1? Jump to the real one first (they look the same)
  if (atEnd) slides.scrollTo({ left: 0, behavior: 'instant' });
  slides.scrollBy({ left: slides.clientWidth, behavior: 'smooth' });
}

// Drag the slides with the mouse or a finger
let drag = null;

slides.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  drag = { startX: event.clientX, startLeft: slides.scrollLeft, lastX: event.clientX, lastTime: event.timeStamp, speed: 0 };
  slides.setPointerCapture(event.pointerId);
  slides.classList.add('dragging');
});

slides.addEventListener('pointermove', (event) => {
  if (!drag) return;
  const maxScroll = slides.scrollWidth - slides.clientWidth;
  let left = drag.startLeft - (event.clientX - drag.startX);

  // Past either end? Continue from the other side, so it loops both ways
  if (left < 0) {
    drag.startLeft += maxScroll;
    left += maxScroll;
  } else if (left > maxScroll) {
    drag.startLeft -= maxScroll;
    left -= maxScroll;
  }
  slides.scrollLeft = left;

  drag.speed = (event.clientX - drag.lastX) / Math.max(1, event.timeStamp - drag.lastTime);
  drag.lastX = event.clientX;
  drag.lastTime = event.timeStamp;
});

slides.addEventListener('lostpointercapture', (event) => {
  if (!drag) return;
  const moved = drag.lastX - drag.startX;
  const position = slides.scrollLeft / slides.clientWidth;
  const flicked = Math.abs(drag.speed) > 0.4 && event.timeStamp - drag.lastTime < 100;
  drag = null;

  // A long enough drag or a quick flick changes slide, a small one goes back
  let target = Math.round(position);
  if (flicked || Math.abs(moved) > slides.clientWidth * 0.15) {
    target = moved < 0 ? Math.ceil(position) : Math.floor(position);
  }
  slides.scrollTo({ left: target * slides.clientWidth, behavior: 'smooth' });
  endDrag();
  setTimeout(endDrag, 1000); // for browsers without "scrollend"
});

// Turn snapping back on once the slide has settled
function endDrag() {
  const position = slides.scrollLeft / slides.clientWidth;
  if (!drag && Math.abs(position - Math.round(position)) < 0.01) slides.classList.remove('dragging');
}

slides.addEventListener('scrollend', endDrag);
slides.addEventListener('dragstart', (event) => event.preventDefault()); // no ghost image

slides.addEventListener('scroll', () => {
 const index = Math.round(slides.scrollLeft / slides.clientWidth) % dots.length;
  if (hero.dataset.slide === String(index)) return; // still on the same slide
  hero.dataset.slide = index; // lets the CSS know which slide is showing
  dots.forEach((dot, i) => {
  dot.classList.toggle('active', i === index);
  dot.setAttribute('aria-current', i === index);
});
});

// Click a dot to go to its slide
dots.forEach((dot, i) => {
  dot.addEventListener('click', () => {
    // On the copy of slide 1 at the end? Jump to the real one first
    const atEnd = slides.scrollLeft >= slides.scrollWidth - slides.clientWidth - 5;
    if (atEnd) slides.scrollTo({ left: 0, behavior: 'instant' });

    slides.scrollTo({ left: i * slides.clientWidth, behavior: 'smooth' });
  });
});

// Change slide by itself, 6 seconds after the last slide change
const slideTime = 6000;
const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let slideTimer;
let pressing = false; // true while dragging the can or swiping

function restartTimer() {
  clearTimeout(slideTimer);
  if (!lessMotion.matches) slideTimer = setTimeout(autoSlide, slideTime);
}

function autoSlide() {
  // Wait if someone is using the hero, or can't see it
  const busy = pressing
    || hero.querySelector(':is(button, a):hover, :focus-visible')
    || document.hidden
    || hero.getBoundingClientRect().bottom < window.innerHeight * 0.3;

  if (!busy) goNext();
  restartTimer();
}

slides.addEventListener('scroll', restartTimer);
hero.addEventListener('pointerdown', () => { pressing = true; });
['pointerup', 'pointercancel'].forEach((type) => {
  window.addEventListener(type, () => {
    pressing = false;
    restartTimer();
  });
});
restartTimer();

// Products: click a bar to select it and show its brand on the left
const brandButtons = document.querySelectorAll('.brand-list button');
const preview = document.querySelector('.brand-preview');
const brandPhotos = document.querySelectorAll('.brand-photo');
const brandName = document.querySelector('.brand-name');
const brandLink = document.querySelector('.brand-link');

function selectBrand(selected) {
  // Only the selected bar gets aria-pressed="true", which makes the CSS show its arrow
  brandButtons.forEach((button, i) => {
    button.setAttribute('aria-pressed', button === selected);
    brandPhotos[i].classList.toggle('active', button === selected);
  });

  preview.style.setProperty('--brand', selected.style.getPropertyValue('--brand'));
  brandName.textContent = selected.querySelector('img').alt;
  brandLink.href = selected.dataset.link;

  // Slide the new name in
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    brandName.animate(
      [{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }],
      { duration: 350, easing: 'ease-out' }
    );
  }
}

brandButtons.forEach((button) => {
  button.addEventListener('click', () => selectBrand(button));
});

// Phones: open and close the menu
const menuButton = document.querySelector('.menu-button');
const menu = document.querySelector('#menu');

function setMenu(open) {
  menu.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', open);
  if (!open) openDropdown(null);
}

// Dropdowns: open the one that was clicked and close the other. null closes both
const dropdownButtons = document.querySelectorAll('.dropdown-button');

function openDropdown(selected) {
  const current = menu.querySelector('.dropdown-button[aria-expanded="true"]');
  menu.classList.toggle('switching', Boolean(current && selected));
  dropdownButtons.forEach((button) => {
    button.setAttribute('aria-expanded', button === selected);
  });
}

dropdownButtons.forEach((button) => {
  // Tapping or the keyboard opens and closes. With a mouse, hovering does that,
  // so a click only keeps the panel open
  button.addEventListener('click', (event) => {
    const isOpen = button.getAttribute('aria-expanded') === 'true';
    openDropdown(isOpen && !canHover(event) ? null : button);
  });

  // The panel is inside the <li>, so moving onto it still counts as hovering
  const item = button.parentElement;
  item.addEventListener('pointerenter', (event) => {
    // A short wait, so just passing over a link doesn't open or swap panels
    if (canHover(event)) hoverSoon(button, 100);
  });
  item.addEventListener('pointerleave', (event) => {
    // A longer wait, so there is time to cross the gap to the panel
    if (canHover(event)) hoverSoon(null, 250);
  });
});

// Only for a mouse, and not in the phone menu
function canHover(event) {
  return event.pointerType === 'mouse' && window.innerWidth > 820;
}

let hoverTimer;

function hoverSoon(button, wait) {
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => openDropdown(button), wait);
}

menuButton.addEventListener('click', () => setMenu(!menu.classList.contains('open')));

// Close after choosing a link, clicking elsewhere, tabbing away or pressing Escape
menu.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('pointerdown', (event) => {
  if (!event.target.closest('nav')) setMenu(false);
});
menu.addEventListener('focusout', (event) => {
  if (event.relatedTarget && !event.relatedTarget.closest('nav')) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  // Put keyboard users back on the button, not inside a hidden panel
  if (document.activeElement.closest('.dropdown')) {
    document.activeElement.closest('li:has(.dropdown)').querySelector('button').focus();
  }
  setMenu(false);
});
