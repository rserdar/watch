export interface Developer { id: string; name: string; url?: string }
interface DeveloperFace { key: string; title: string; description?: string; developer?: Developer }

// Narrow brand namespaces only: com.watchfacestudio is a shared authoring tool,
// so its packages must never be grouped together as a single developer.
const groups: { developer: Developer; prefixes: string[]; description?: string }[] = [
  { developer: { id: 'monkeys-dream', name: "Monkey's Dream", url: 'https://play.google.com/store/apps/dev?id=8702988853982467499' }, prefixes: [], description: 'monkeysdream.com' },
  { developer: { id: 'styles4you', name: 'styles4you', url: 'https://play.google.com/store/apps/dev?id=8177422279890000130' }, prefixes: ['com.watchfacestudio.s4u'] },
  { developer: { id: 'nighty', name: 'Nighty Watch Faces' }, prefixes: [], description: 'nightywatchfaces@gmail.com' },
  { developer: { id: 'amoledwatchfaces', name: 'amoledwatchfaces' }, prefixes: ['com.amoledwatchfaces.', 'com.watchfacestudio.awf'] },
  { developer: { id: 'samwatch', name: 'SamWatch' }, prefixes: ['com.watchfacestudio.samwatch'] },
  { developer: { id: 'hmkwatch', name: 'HMKWatch' }, prefixes: ['com.watchfacestudio.hmk'] },
  { developer: { id: 'hanswatch', name: 'HANSWATCH' }, prefixes: ['com.hanswatch.'] },
  { developer: { id: 'ml2u', name: 'ML2U' }, prefixes: ['com.watchfacestudio.ml2u', 'com.watchfacestudio.ml506'] },
  { developer: { id: 'acro', name: 'ACRO' }, prefixes: ['com.watchfacestudio.acro_'] },
  { developer: { id: 'dadam', name: 'DADAM' }, prefixes: ['com.watchfacestudio.dadam'] },
  { developer: { id: 'celest', name: 'CELEST' }, prefixes: ['com.watchfacestudio.celest'] },
  { developer: { id: 'exd', name: 'Executive Design' }, prefixes: ['com.exdwatchface.', 'com.executivedesign.'] },
  { developer: { id: 'inspire', name: 'Inspire Watch' }, prefixes: ['com.inspirewatchface.'] },
  { developer: { id: 'openspaces', name: 'Open Spaces' }, prefixes: ['com.openspaceswf.'] },
  { developer: { id: 'grubel', name: 'GRBL' }, prefixes: ['com.grubel.', 'com.grbl.'] },
];

export function getDeveloper(face: DeveloperFace): Developer | undefined {
  if (face.developer) return face.developer;
  const key = face.key.toLowerCase();
  if (/^com\.watchfacestudio\.dream\d+$/.test(key)) return groups[0].developer;
  return groups.find((group) =>
    group.prefixes.some((prefix) => key.startsWith(prefix)) ||
    (group.description && face.description?.toLowerCase().includes(group.description))
  )?.developer;
}
