import { createBook } from "./book";
export function sample() {
  const b = createBook("Beyond the Mist", "Clara Mendes");
  const names = [
    "The lighthouse",
    "The letter",
    "Low tide",
    "The visitor",
    "The crossing",
    "Glass Island",
    "After the rain",
    "The return",
  ];
  const scenes = [
    "The mist arrived before dawn. It drifted down the slopes, covered the slate roofs and swallowed the lights of the harbor one by one.",
    "An envelope lay wedged beneath the door. The tiny script on the back was her father’s.",
    "As the water receded, a flight of stone steps emerged for the first time in twenty years.",
    "Three knocks on the window. Outside, a man held up an unlit lantern.",
    "They left without turning on the boat’s lights. Ana held the compass in both hands.",
    "Up close, the glass turned out to be a crust of salt on the rocks.",
    "The rain stopped at noon. For the first time in weeks, Ana could see the mainland.",
    "The harbor seemed smaller. High on the hill a light flashed three times in welcome.",
  ];
  const ch = b.chapters[0];
  ch.title = names[0];
  ch.doc.querySelector("title").textContent = ch.title;
  b.edit(
    ch,
    `<h1>${ch.title}</h1><p>${scenes[0]}</p>
  <p>From the top of the tower, Ana watched the world disappear. There was something comforting about this gray morning, as if the sea had agreed to keep its secret for one more day.</p>
  <p>Three months had passed since she came back to the village. Three months since she received the keys to the lighthouse and a single instruction, written by hand on a folded slip of paper.</p>
  <blockquote>“Keep the light burning, even when there’s no one there to see it.”</blockquote>
  <p>Her father had always been a man of few words. Even so, Ana felt that part of the message was missing.</p>
  <p>She slipped the paper into her coat pocket and began to descend the spiral staircase. A hundred and twelve iron steps worn smooth by generations of lighthouse keepers.</p>
  <p>On the last step she heard the bell. A low, distant sound coming from the wrong side of the bay.</p>`,
  );
  names
    .slice(1)
    .forEach((name, i) => b.add(name, "<p>" + scenes[i + 1] + "</p>"));
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 900;
  const g = canvas.getContext("2d"),
    sky = g.createLinearGradient(0, 0, 0, 800);
  sky.addColorStop(0, "#292056");
  sky.addColorStop(0.6, "#a68ad5");
  sky.addColorStop(1, "#fbc1a4");
  g.fillStyle = sky;
  g.fillRect(0, 0, 600, 900);
  g.fillStyle = "#ffe5c1";
  g.beginPath();
  g.arc(394, 470, 93, 0, 7);
  g.fill();
  ["#8264aa", "#553b86", "#302358", "#171635"].forEach((color, i) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, 900);
    for (let x = 0; x <= 600; x++)
      g.lineTo(
        x,
        525 +
          i * 76 +
          69 * Math.sin(x / 122 + i * 3) +
          12 * Math.cos(x / 24) +
          6 * Math.sin(x),
      );
    g.lineTo(600, 900);
    g.fill();
  });
  g.textAlign = "center";
  g.fillStyle = "white";
  g.font = "72px Georgia";
  g.fillText("BEYOND", 300, 154);
  g.fillText("THE MIST", 300, 235);
  g.font = "30px Georgia";
  g.fillText("CLARA MENDES", 300, 843);
  b.cover = "EPUB/cover.jpg";
  b.files[b.cover] = Uint8Array.from(
    atob(canvas.toDataURL("image/jpeg").split(",")[1]),
    (c) => c.charCodeAt(0),
  );
  b.insert(b.cover, "image/jpeg", "cover-image");
  return b;
}
