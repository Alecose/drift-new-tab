const ids = [
  "photo-1506905925346-21bda4d32df4", // mountain lake
  "photo-1441974231531-c6227db76b6e", // forest sun
  "photo-1470071459604-3b5ec3a7fe05", // foggy peaks
  "photo-1469474968028-56623f02e42e", // sun through trees
  "photo-1464822759023-fed622ff2c3b", // alpine ridge
  "photo-1501785888041-af3ef285b470", // lake dawn
  "photo-1505144808419-1957a94ca61e", // pastel coast
  "photo-1509316785289-025f5b846b35", // desert dunes
  "photo-1447752875215-b2761acb3c5d", // green forest path
  "photo-1472214103451-9374bd1c798e", // valley sunrise
  "photo-1426604966848-d7adac402bff", // river valley
  "photo-1439853949127-fa647821eba0", // turquoise sea
  "photo-1418065460487-3e41a6c84dc5", // meadow trees
  "photo-1433086966358-54859d0ed716", // waterfall bridge
  "photo-1444927714506-8492d94b4e3d", // ocean cliffs
  "photo-1476231682828-37e571bc172f", // jungle canopy
  "photo-1454391304352-2bf4678b1a7a", // northern lights
  "photo-1465146344425-f00d5f5c8f07", // autumn field
  "photo-1490750967868-88aa4486c946", // wildflowers
  "photo-1519681393784-d120267933ba", // starry mountain
  "photo-1502082553048-f009c37129b9", // birch forest
  "photo-1500534314209-a25ddb2bd429", // misty lake
  "photo-1470252649378-9c29740c9fa8", // dramatic sunset lake
  "photo-1497436072909-60f360e1d4b1", // river canyon
  "photo-1445217143695-467124038776", // rose garden light
];

export const BACKGROUNDS = ids.map(
  (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=2400&q=80`,
);

export const thumb = (url: string) => url.replace("w=2400", "w=200").replace("q=80", "q=60");

export const randomBackground = () =>
  BACKGROUNDS[Math.floor(Math.random() * BACKGROUNDS.length)]!;
