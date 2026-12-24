// crediti.js: chi ringraziare e con quale licenza. Le voci CC BY vanno sempre mostrate nel gioco. Elenco completo dei suoni: assets/suoni/LICENZE.md
const BY = [["RBH Glass_Break 01", "RHumphries", 977],
  ["RBH Glass_Break 02", "RHumphries", 978],
  ["RBH Glass_Break 04", "RHumphries", 980],
  ["RBH Glass_Break 05", "RHumphries", 981],
  ["20100322.gulp", "dobroide", 92978],
  ["Church Bell", "CosmicEmbers", 160689],
  ["Dying Breath", "qubodup", 169747],
  ["Impacts_Splatter_Pineapple_001", "duckduckpony", 204026],
  ["Pulsacions del cor", "flosicalcat59", 238929],
  ["ExtendedCrush", "zimbot", 244483],
  ["RelishedCrush", "zimbot", 244489],
  ["MetalFoley1", "limbo63", 263603],
  ["MetalFoley6", "limbo63", 263605],
  ["MetalFoley4", "limbo63", 263607],
  ["MetalFoley8", "limbo63", 263609],
  ["wind indoors 001 150823_0735", "klankbeeld", 320693],
  ["reed-grass in wind 02", "klankbeeld", 323629],
  ["20170530_match.igniting", "dobroide", 394406],
  ["Bamboo Swing, A11", "InspectorJ", 394413],
  ["Bamboo Swing, A1", "InspectorJ", 394415],
  ["Bamboo Swing, A3", "InspectorJ", 394416],
  ["Bamboo Swing, A7", "InspectorJ", 394440],
  ["Bamboo Swing, B11", "InspectorJ", 394443],
  ["Bamboo Swing, B10", "InspectorJ", 394444],
  ["Footstep_Dirt", "FallujahQc", 403164],
  ["Male grunts and groans", "pfranzen", 404327],
  ["BEARGrowl_03", "tberger2168", 416859],
  ["BEARGrowl_01", "tberger2168", 416861],
  ["Blazing Fireplace fire", "Cigaro30", 420930],
  ["Swinging staff whoosh (strong) 06", "Nightflame", 422511],
  ["Swinging staff whoosh (strong) 10", "Nightflame", 422512],
  ["Fire Torch_whoosh 1 (medium speed)", "kev_durr", 426208],
  ["Fire Torch_Whoosh 2(medium speed)", "kev_durr", 426209]];      // titolo, autore, numero su Freesound (tutti CC BY 3.0)
const ZERO = ["000600", "Adam_N", "Alexbuk", "editor_adp", "hintringer", "IPaddeh", "j1987", "JohnBuhr", "KieranKeegan", "ldezem", "mfearnley", "monte32", "peridactyloptrix", "qubodup", "Stereo Surgeon"];
const via = (t, u) => { const a = document.createElement('a'); a.textContent = t; a.href = u; a.target = '_blank'; a.rel = 'noopener'; return a; };
const riga = (...pezzi) => { const p = document.createElement('p'); p.append(...pezzi); return p; };

export function mettiCrediti(dove) {
  const suoni = document.createElement('ul');
  for (const [titolo, autore, n] of BY) { const li = document.createElement('li'); li.append(via(titolo, `https://freesound.org/s/${n}/`), ` di ${autore}`); suoni.append(li); }
  dove.append(
    riga('Movimenti, adattati al personaggio: ', via('The 100STYLE Dataset, Ian Mason', 'https://www.ianxmason.com/100style/'), ' (', via('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), ') e mocap.cs.cmu.edu.'),
    riga('The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.'),
    riga('Corpo di partenza: MakeHuman (CC0). Alcune mosse di partenza: Quaternius (CC0). Motore grafico: ', via('three.js', 'https://threejs.org/'), ' (MIT).'),
    riga('Suoni registrati, con tagli e modifiche, licenza ', via('CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/'), ':'), suoni,
    riga(`Suoni di pubblico dominio (CC0): ${ZERO.join(', ')}.`));
}
