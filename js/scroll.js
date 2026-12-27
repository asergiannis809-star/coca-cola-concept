import Lenis from 'lenis';

// Smooth scrolling for the mouse wheel and for links like #products.
// Phones keep their own natural scrolling. Off for people who prefer less motion.
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.style.scrollBehavior = 'auto'; // Lenis does the smoothing instead

  new Lenis({
    autoRaf: true,
    lerp: 0.1, // lower = longer glide, higher = snappier
    anchors: true,
  });
}
