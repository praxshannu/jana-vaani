export interface AndroidProjectFile {
  path: string;
  fileName: string;
  category: 'UI & Theme' | 'Data & API' | 'Audio (AAC/MP4)' | 'Config & Build';
  content: string;
  lines: number;
}

const rawModules = import.meta.glob('/android/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function classifyFile(path: string): AndroidProjectFile['category'] {
  if (path.includes('/ui/') || path.endsWith('MainActivity.kt')) return 'UI & Theme';
  if (path.includes('/data/') || path.includes('/util/')) return 'Data & API';
  if (path.includes('/media/')) return 'Audio (AAC/MP4)';
  return 'Config & Build';
}

const CATEGORY_ORDER: AndroidProjectFile['category'][] = [
  'UI & Theme',
  'Data & API',
  'Audio (AAC/MP4)',
  'Config & Build',
];

export const ANDROID_PROJECT_FILES: AndroidProjectFile[] = Object.entries(rawModules)
  .map(([fullPath, content]) => {
    const cleanPath = fullPath.replace(/^\/android\//, '');
    const parts = cleanPath.split('/');
    return {
      path: cleanPath,
      fileName: parts[parts.length - 1],
      category: classifyFile(cleanPath),
      content,
      lines: content.split('\n').length,
    };
  })
  .sort((a, b) => {
    const catDiff = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
    if (catDiff !== 0) return catDiff;
    return a.path.localeCompare(b.path);
  });
