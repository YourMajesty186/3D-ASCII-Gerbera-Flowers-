// Edit everything she will read here.
export const content = {
  name: "Her Name",
  age: 21,
  letter: [
    "Dear Fiqi,",
    "Happy belated birthday. I'm sorry this arrived after your day had already passed. I wanted to give you something you could actually open and keep, not just another text that gets buried by tomorrow. If I could have handed you real flowers in person, I would have. Instead, I tried to build three little flowers from scratch, hoping they'd carry even a fraction of what I've been meaning to tell you.",
    "The honest part is, I miss you. More than I usually know how to admit, and in ways that don't really go away just because time keeps moving. Sometimes I look back at the moments we shared and wish I could slow them down, or somehow find my way back into the middle of them. You have a way of staying with someone long after a conversation ends and even now, you're still the person I think of first when everything goes quiet.",
    "I don't want to make this heavy, especially not on your birthday gift. I just wanted you to know that you matter to me deeply, quietly, and for longer than you probably realize. I know I gave you gerberas instead of roses here, yet somehow every time I think of you, all I wish is that life keeps coming up roses for you that everything you've been hoping for finds its way to you, and that you always feel how cared for you are, even from afar.",
    "I hope 21 gives you everything you've been waiting for. Peace when things get loud, people who hold onto you carefully, and a thousand small reasons to smile. Please take good care of yourself. And whenever you feel like it, know that these flowers and I are still here.",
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
  "/music/OIIAOIIA CAT Happy Birthday to You _ Spinning Cat Uia Meme.mp3", // 0: sebelum gift box dibuka (Lagu 1)
  "/music/The Sha La Das - Those Years Are Over.mp3",                      // 1: gift box kebuka & bunga tumbuh (Lagu 2)
  "/music/The Sha La Das - Those Years Are Over.mp3",                      // 2: kelopak jatuh & bouquet wrap (lanjut Lagu 2)
  "/music/The Sha La Das - Those Years Are Over.mp3",                      // 3: surat-surat kecil melayang (lanjut Lagu 2)
  "/music/Harry Styles - Coming Up Roses.mp3",                                        // 4: amplop & surat utama terbuka (Lagu 3)
  "/music/Harry Styles - Coming Up Roses.mp3",                                        // 5: amplop menutup (tetap Lagu 3)
];

export const colors = {
  yellow: "#ffe433",
  red: "#d4142c",
  orange: "#ff4f00",
  stem: "#4f7a3a",
  ink: "#f0d4cc",
};
