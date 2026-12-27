// Include animatedWebCursors.js before this helper.
// Place the frame folder inside the library's cursorImages/ directory.
const inkedRightIndexFrames = Array.from(
  { length: 16 },
  (_, i) => `SkeletalHands/inked_right_index/frame_${String(i + 1).padStart(2, "0")}.png`
);

let inkedClickTimer = null;

function playInkedSkeletonClick() {
  if (inkedClickTimer) clearTimeout(inkedClickTimer);
  animateCursor(inkedRightIndexFrames);
  // Stop the library's looping animation after one 16-frame pass.
  inkedClickTimer = setTimeout(() => {
    staticCursor(inkedRightIndexFrames[0]);
    inkedClickTimer = null;
  }, 16 * (typeof num_animationSpeed === "number" ? num_animationSpeed : 100) + 40);
}

window.addEventListener("load", () => {
  staticCursor(inkedRightIndexFrames[0]);
  document.addEventListener("click", playInkedSkeletonClick);
});
