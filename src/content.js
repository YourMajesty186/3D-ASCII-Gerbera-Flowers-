// Edit everything she will read here.
export const content = {
  name: "Her Name",
  age: 21,
  letter: [
    "Dear Her Name, happy birthday, a little late but never forgotten. (Replace this with your first paragraph.)",
    "I hope this year brings you everything you deserve. (Replace this with your second paragraph.)",
  ],
  prompts: [
    "Open your gift",
    "Tap to continue",
    "Tap to continue",
    "Tap the bouquet",
    "Close the letter",
    "Watch again",
  ],
};

// One track per step (0-5). Put MP3 files in /public/music and list them here.
// Use null for silence. Missing files are ignored.
export const music = [
  null, // 0 gift box
  null, // 1 growing
  null, // 2 petals + bouquet   e.g. "/music/petals.mp3"
  null, // 3 small letters
  null, // 4 the letter
  null, // 5 closing
];

export const colors = {
  yellow: "#ffe433",
  red: "#d4142c",
  orange: "#ff4f00",
  stem: "#4f7a3a",
  ink: "#f0d4cc",
};
