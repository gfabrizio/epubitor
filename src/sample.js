import { createBook } from "./book";
export function sample() {
  const b = createBook("Além da Neblina", "Clara Mendes");
  const names = [
    "O farol",
    "A carta",
    "Maré baixa",
    "O visitante",
    "A travessia",
    "Ilha de vidro",
    "Depois da chuva",
    "O regresso",
  ];
  const scenes = [
    "A neblina chegou antes do amanhecer. Desceu pelas encostas, cobriu os telhados de ardósia e engoliu, uma a uma, as luzes do porto.",
    "O envelope estava preso debaixo da porta. A letra miúda no verso era a de seu pai.",
    "Quando a água recuou, revelou os degraus de pedra que ninguém via havia vinte anos.",
    "Três batidas na janela. Do lado de fora, um homem erguia uma lanterna apagada.",
    "Partiram sem acender as luzes do barco. Ana segurava a bússola com as duas mãos.",
    "De perto, o que parecia vidro era uma camada de sal sobre os rochedos.",
    "Ao meio-dia, a chuva parou. Pela primeira vez em semanas, Ana conseguiu ver o continente.",
    "O porto parecia menor. No alto do morro, uma luz piscou três vezes em sinal de boas-vindas.",
  ];
  const ch = b.chapters[0];
  ch.title = names[0];
  ch.doc.querySelector("title").textContent = ch.title;
  b.edit(
    ch,
    `<h1>O farol</h1><p>${scenes[0]}</p>
 <p>Do alto da torre, Ana observava o mundo desaparecer. Havia algo de reconfortante naquela manhã cinzenta, como se o mar tivesse decidido guardar segredo por mais um dia.</p>
 <p>Fazia três meses que ela voltara à vila. Três meses desde que recebera as chaves do farol e uma única instrução, escrita à mão num pedaço de papel dobrado ao meio.</p>
 <blockquote>“Mantenha a luz acesa, mesmo quando não houver ninguém para vê-la.”</blockquote>
 <p>Seu pai sempre fora um homem de poucas palavras. Mesmo assim, Ana sentia que faltava uma parte daquela mensagem.</p>
 <p>Guardou o papel no bolso do casaco e começou a descer a escada em espiral. Cento e doze degraus de ferro, gastos por gerações de faroleiros.</p>
 <p>Ao chegar ao último degrau, ouviu o sino. Um som grave, distante, vindo do lado errado da baía.</p>`,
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
  g.fillText("ALÉM DA", 300, 154);
  g.fillText("NEBLINA", 300, 235);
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
