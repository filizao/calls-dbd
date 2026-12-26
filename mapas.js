// Lista de mapas. Para adicionar um mapa novo, inclua o nome no reino certo.
// A imagem é procurada em mapas/<nome-em-minusculas-com-hifens>.webp, .png ou .jpg
const REINOS = {
  "The MacMillan Estate": ["Coal Tower", "Groaning Storehouse", "Ironworks of Misery", "Shelter Woods", "Suffocation Pit"],
  "Autohaven Wreckers": ["Azarov's Resting Place", "Blood Lodge", "Gas Heaven", "Wreckers' Yard", "Wretched Shop"],
  "Coldwind Farm": ["Fractured Cowshed", "Rancid Abattoir", "Rotten Fields", "The Thompson House", "Torment Creek"],
  "Crotus Prenn Asylum": ["Disturbed Ward", "Father Campbell's Chapel"],
  "Backwater Swamp": ["Grim Pantry", "The Pale Rose"],
  "Léry's Memorial Institute": ["Treatment Theatre"],
  "Red Forest": ["Mother's Dwelling", "The Temple of Purgation"],
  "Springwood": ["Badham Preschool"],
  "Gideon Meat Plant": ["The Game"],
  "Yamaoka Estate": ["Family Residence", "Sanctum of Wrath"],
  "Ormond": ["Mount Ormond Resort", "Ormond Lake Mine"],
  "Hawkins National Laboratory": ["The Underground Complex"],
  "Grave of Glenvale": ["Dead Dawg Saloon"],
  "Silent Hill": ["Midwich Elementary School"],
  "Raccoon City": ["Raccoon City Police Station East Wing", "Raccoon City Police Station West Wing"],
  "Forsaken Boneyard": ["Dead Sands", "Eyrie of Crows"],
  "Withered Isle": ["Fallen Refuge", "Freddy Fazbear's Pizza", "Garden of Joy", "Greenville Square"],
  "The Decimated Borgo": ["Forgotten Ruins", "The Shattered Square"],
  "Dvarka Deepwood": ["Nostromo Wreckage", "Toba Landing"],
  "Sleepless District": ["Trickster's Delusion"],
  "The Subdivisions": ["Hartshorne Mall"],
};
const MAPAS = {};
for (const [reino, nomes] of Object.entries(REINOS))
  for (const nome of nomes) {
    const id = nome.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-");
    MAPAS[id] = { id, nome, reino };
  }

// Referências: o que NUNCA muda de lugar em cada mapa. Gerador e totem não entram aqui.
// Convenção: a cabana do assassino fica sempre num número alto (7, 8 ou 9), ou no 5 se for no meio.
// No site, "Editar referências > Copiar para o mapas.js" gera este bloco com o que o grupo anotou.
const REFERENCIAS = {
  "mount-ormond-resort": { 7: "Cabana", 5: "Main", 6: "Trator" },
  "toba-landing": { 8: "Cabana", 5: "Main", 7: "Planta", 3: "Planta" },
  "dead-sands": { 5: "Cabana", 8: "Rei Leão", 2: "Chafariz ou túmulo" },
  "treatment-theatre": { 2: "Main (elétrica)", 4: "Biblioteca", 5: "Meio", 6: "Banheirão", 8: "Banheirão" },
};
