/**
 * @fileoverview Catalog of Imgur wallpapers used as the qwksearch.com homepage
 * animated/static background. Parsed from
 * `packages/ui/research-agent-ui/.../background-art.ts` (still vs video from the
 * file extension; titles/descriptions from the inline comments).
 *
 * No polar / polaroid framed variants are published on Imgur for these ids yet;
 * `variants` stays omitted until related assets exist.
 */
import type { Wallpaper, WallpaperFormat, WallpaperKind } from './types';

type RawEntry = {
  file: string;
  title: string;
  description: string;
  variants?: Wallpaper['variants'];
};

const IMGUR_HOST = 'https://i.imgur.com/';

/**
 * Artistic backgrounds about graph theory and collective consciousness —
 * AI-gen artworks hosted on Imgur for the QwkSearch homepage.
 */
const RAW: readonly RawEntry[] = [
  {
    file: 'hyZbH3n.mp4',
    title: 'Student researchers with mind map',
    description: 'Student researchers collaborating around a mind-map AI visualization.',
  },
  {
    file: 'iOeZcCk.mp4',
    title: 'Graph dots and lines',
    description: 'Animated graph of dots and connecting lines.',
  },
  {
    file: 'dUZlxYE.mp4',
    title: 'Spinning sci-fi globe',
    description: 'A spinning globe with a sci-fi atmosphere.',
  },
  {
    file: 'GpWeP6E.gif',
    title: 'Spaceship into vortex',
    description: 'A flying spaceship diving into a vortex.',
  },
  {
    file: 'LuKUsLE.png',
    title: 'AI mind in library',
    description: 'An AI mind visualized inside a library of knowledge.',
  },
  {
    file: 'w7X11Dd.png',
    title: 'Knowledge graph in space',
    description: 'A knowledge graph floating in deep space.',
  },
  {
    file: 'MHmVtCr.png',
    title: 'Vector search in space',
    description: 'Vector-search geometry rendered against a space backdrop.',
  },
  {
    file: 'HmnUAee.png',
    title: 'Science lab knowledge graph',
    description: 'A science-lab scene overlaid with a knowledge graph.',
  },
  {
    file: 'vKP22VU.png',
    title: 'Quantum particles and spheres',
    description: 'Quantum particles and glowing spheres.',
  },
  {
    file: 'l1lsV39.png',
    title: 'Agent heads with vectors',
    description: 'Agent faces surrounded by vector embeddings.',
  },
  {
    file: 'Ku8F2qc.png',
    title: "Woman's head with vectors",
    description: "A woman's profile wrapped in vector field lines.",
  },
  {
    file: 'KUEXtwm.png',
    title: 'Robot drafting a graph',
    description: 'A robot drawing a graph on a table.',
  },
  {
    file: 'vvKFPmY.png',
    title: 'Hacker with graph on screen',
    description: 'A hacker workstation showing a live graph on screen.',
  },
  {
    file: '5p8eaEf.png',
    title: 'Arrows and circles emerging',
    description: 'Abstract arrows and circles emerging from a center.',
  },
  {
    file: 'VAKuJcG.png',
    title: 'Microcity blue and orange',
    description: 'A micro-city scene in blue with orange accents.',
  },
  {
    file: 'sTMPtQW.png',
    title: 'Nebula waves with graph',
    description: 'Nebula waves threaded with a knowledge graph.',
  },
  {
    file: 'm0gHbZZ.png',
    title: 'Moon phases as circle ring',
    description: 'Moon phases arranged as a circular ring.',
  },
  {
    file: 'cKu7dWQ.png',
    title: 'Colorful tunnel into circle',
    description: 'A colorful tunnel converging into a circle.',
  },
  {
    file: 'ogfefYD.png',
    title: 'Golden Gate bridge wires',
    description: 'Golden Gate Bridge cables as geometric wires.',
  },
  {
    file: 'ey5vAae.png',
    title: 'Abstract rectangle on black and white',
    description: 'An abstract rectangle composition on a black-and-white field.',
  },
  {
    file: 'twuLrvk.png',
    title: 'Work office flow graph',
    description: 'An office scene structured as a flow graph.',
  },
  {
    file: 'ELILiYt.png',
    title: 'Blue CPU nodes and city',
    description: 'Blue CPU nodes overlaid on a cityscape.',
  },
  {
    file: '9el5qpP.png',
    title: 'Abstract lines on white',
    description: 'Abstract line work on a white background.',
  },
  {
    file: 'Up6xTkk.png',
    title: 'Blue head in graph cloud',
    description: 'A blue head emerging from a cloud of graph edges.',
  },
  {
    file: 'W1XKBo0.png',
    title: 'People sitting on desks',
    description: 'People seated at desks in a collaborative workspace.',
  },
  {
    file: '1Y6xvW0.png',
    title: 'Clock and basic shapes',
    description: 'A clock among basic geometric shapes.',
  },
  {
    file: 'JXOytMz.png',
    title: 'Eagle with STEM wires',
    description: 'An eagle intertwined with STEM wiring.',
  },
  {
    file: 'DNiI6pp.png',
    title: 'Abstract art mosaic',
    description: 'An abstract mosaic of geometric art tiles.',
  },
  {
    file: 'XDv5s6p.jpeg',
    title: 'Glowing orange with lights',
    description: 'A glowing orange field with scattered lights.',
  },
  {
    file: 'eRwiRJ9.jpeg',
    title: 'Girl robot reading news',
    description: 'A girl robot reading the news.',
  },
  {
    file: 'DRAfJoc.jpeg',
    title: 'Octopus brain from datacenter',
    description: 'An octopus brain emerging from a datacenter.',
  },
  {
    file: 'ASVRQ1G.jpeg',
    title: 'Wavy log with circular lines',
    description: 'A wavy black log crossed by circular lines.',
  },
  {
    file: '35svwUT.jpeg',
    title: 'Grey brain with ghost nodes',
    description: 'A grey brain surrounded by ghosted graph nodes.',
  },
  {
    file: '81xLiVI.jpeg',
    title: 'Eight shapes around a CPU board',
    description: 'Eight shapes arranged around a CPU board.',
  },
  {
    file: '6kod2Em.jpeg',
    title: 'Radial blue to document graph',
    description: 'Radial blue light expanding into a graph of documents.',
  },
  {
    file: 'eU0C8zt.jpeg',
    title: 'Data insights big screen',
    description: 'Data insights displayed on a large screen.',
  },
  {
    file: 'Bv0PBY8.jpeg',
    title: 'Determinism to autonomy',
    description: 'A visual arc from determinism toward autonomy.',
  },
  {
    file: 'DQNbjIZ.jpeg',
    title: 'Half grid half circle wires',
    description: 'A composition split between grid and circular wiring.',
  },
  {
    file: '2uACPqZ.jpeg',
    title: 'Red vs blue graphs',
    description: 'Contrasting red and blue graph structures.',
  },
  {
    file: 'XEKltMF.jpeg',
    title: 'Red blue spread out',
    description: 'Red and blue forms spreading outward.',
  },
  {
    file: 'WHgLfBm.jpeg',
    title: 'Red blue fusion waves',
    description: 'Red and blue fusion as overlapping waves.',
  },
  {
    file: 'QFYM0Fw.jpeg',
    title: 'Red blue fusion heart',
    description: 'Red and blue fusion forming a heart shape.',
  },
  {
    file: 'K12HCao.jpeg',
    title: 'Glass marble with light streaks',
    description: 'A glass marble crossed by light streaks.',
  },
  {
    file: 'oN8rtsE.jpeg',
    title: 'Black tree with sub-branches',
    description: 'A black tree with dense sub-branches.',
  },
  {
    file: '9fGnrns.jpeg',
    title: 'Eyeball with wires around',
    description: 'An eyeball wrapped in connecting wires.',
  },
  {
    file: '2ONJJeW.jpeg',
    title: 'Blue girl with orange waves',
    description: 'A blue-toned figure amid orange waves.',
  },
  {
    file: 'DO23Va7.jpeg',
    title: 'Student seeing color wave',
    description: 'A student witnessing a wave of color.',
  },
  {
    file: 'QaKeoXk.jpeg',
    title: 'Monster with legs in graph',
    description: 'A monster whose legs dissolve into a graph.',
  },
  {
    file: 'QU5oCBR.jpeg',
    title: 'Orange ring shooting blue',
    description: 'An orange ring projecting blue energy.',
  },
  {
    file: 'MhlYZmh.jpeg',
    title: 'Pencil making graph on paper',
    description: 'A pencil drawing a graph on paper.',
  },
  {
    file: 'ylL1ToB.jpeg',
    title: 'Blonde girl in graph wires',
    description: 'A blonde figure entangled in graph wires.',
  },
  {
    file: 'AWWsCv8.jpeg',
    title: 'Blue head in graph center',
    description: 'A blue head at the center of a graph.',
  },
  {
    file: 'Tk9Tzzj.jpeg',
    title: 'Multiverse spiral of universes',
    description: 'A multiverse spiral of nested universes.',
  },
];

function parseFormat(file: string): WallpaperFormat {
  const ext = file.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'mp4':
      return 'mp4';
    case 'webm':
      return 'webm';
    case 'gif':
      return 'gif';
    case 'png':
      return 'png';
    case 'jpeg':
    case 'jpg':
      return 'jpeg';
    default:
      throw new Error(`Unknown wallpaper format for ${file}`);
  }
}

function kindFor(format: WallpaperFormat): WallpaperKind {
  return format === 'mp4' || format === 'webm' ? 'video' : 'still';
}

function toWallpaper(entry: RawEntry): Wallpaper {
  const format = parseFormat(entry.file);
  const id = entry.file.replace(/\.[^.]+$/, '');
  const wallpaper: Wallpaper = {
    id,
    file: entry.file,
    url: IMGUR_HOST + entry.file,
    kind: kindFor(format),
    format,
    animated: format === 'mp4' || format === 'webm' || format === 'gif',
    title: entry.title,
    description: entry.description,
  };
  if (entry.variants && (entry.variants.polar || entry.variants.polaroid)) {
    wallpaper.variants = { ...entry.variants };
  }
  return wallpaper;
}

/** Full wallpaper catalog (stills, GIFs, and videos). */
export const WALLPAPERS: readonly Wallpaper[] = RAW.map(toWallpaper);

/** Every wallpaper URL — drop-in shape matching homepage `BACKGROUND_ARTWORKS`. */
export const WALLPAPER_URLS: readonly string[] = WALLPAPERS.map((w) => w.url);

/** Imgur CDN prefix used by every catalog URL. */
export const IMGUR_CDN = IMGUR_HOST;
