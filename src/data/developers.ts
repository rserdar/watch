import playDevelopers from './yayincilar.json';

export interface Developer { id: string; name: string; url?: string }
interface DeveloperFace { key: string; title: string; description?: string; developer?: Developer }

/**
 * Google Play'den çekilen yayıncılar (scripts/fetch-developers.mjs üretir).
 * Asıl kaynak budur; aşağıdaki gruplar yalnızca Play sayfası artık açılmayan
 * (404, arşiv) paketler için yedek tahmindir.
 */
const fromPlay = playDevelopers as Record<string, Developer>;

const dev = (id: string, name: string, devId: string): Developer => ({
  id,
  name,
  url: `https://play.google.com/store/apps/dev?id=${devId}`,
});

// Kimlik/ad/URL Play verisiyle aynı olmalı ki yedekle eşleşen kayıtlar aynı gruba düşsün.
// Yalnızca dar marka önekleri: com.watchfacestudio ortak bir araçtır, tek başına gruplanmaz.
const monkeysDream = dev('monkeys-dream', "Monkey's Dream", '8702988853982467499');
const groups: { developer: Developer; prefixes: string[]; description?: string }[] = [
  { developer: monkeysDream, prefixes: [], description: 'monkeysdream.com' },
  { developer: dev('styles4you', 'styles4you', '8177422279890000130'), prefixes: ['com.watchfacestudio.s4u'] },
  { developer: dev('nighty.watch.faces', 'Nighty.Watch.Faces', '8250334098245493788'), prefixes: [], description: 'nightywatchfaces@gmail.com' },
  { developer: dev('amoledwatchfaces', 'amoledwatchfaces™', '5591589606735981545'), prefixes: ['com.amoledwatchfaces.', 'com.watchfacestudio.awf'] },
  { developer: dev('samtree', 'Samtree', '6780135278574959940'), prefixes: ['com.watchfacestudio.samwatch'] },
  { developer: dev('hmkwatch', 'HMKWatch', '6624907067685453951'), prefixes: ['com.watchfacestudio.hmk'] },
  { developer: dev('hanswatch-studio', 'Hanswatch Studio', '8947896647497868578'), prefixes: ['com.hanswatch.'] },
  { developer: dev('ml2u', 'ML2U', '8792077038568095073'), prefixes: ['com.watchfacestudio.ml2u', 'com.watchfacestudio.ml506'] },
  { developer: dev('acrowatch', 'ACROWatch', '7728319687716467388'), prefixes: ['com.watchfacestudio.acro_'] },
  { developer: dev('dadam-watch-faces', 'DADAM Watch Faces', '5185745757675476352'), prefixes: ['com.watchfacestudio.dadam'] },
  { developer: dev('celest-watches', 'CELEST Watches', '8660401329181588003'), prefixes: ['com.watchfacestudio.celest'] },
  { developer: dev('executive-design-watch-face', 'Executive Design Watch Face', '7827445138019278047'), prefixes: ['com.exdwatchface.', 'com.executivedesign.'] },
  { developer: dev('grubel', 'Grubel', '6752474453476125348'), prefixes: ['com.grubel.', 'com.grbl.'] },
  {
    developer: { id: 'open-spaces-watch-face', name: 'Open Spaces Watch Face', url: 'https://play.google.com/store/apps/developer?id=Open+Spaces+Watch+Face' },
    prefixes: ['com.openspaceswf.'],
  },
  // com.inspirewatchface. öneki Play'de iki farklı yayıncıda görüldüğü için yedekte yok.
];

export function getDeveloper(face: DeveloperFace): Developer | undefined {
  if (face.developer) return face.developer;
  const played = fromPlay[face.key];
  if (played) return played;
  const key = face.key.toLowerCase();
  if (/^com\.watchfacestudio\.dream\d+$/.test(key)) return monkeysDream;
  return groups.find((group) =>
    group.prefixes.some((prefix) => key.startsWith(prefix)) ||
    (group.description && face.description?.toLowerCase().includes(group.description))
  )?.developer;
}
