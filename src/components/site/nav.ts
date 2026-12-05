import { stripBase, withBase } from '../../lib/url';

/** Home-page section anchors, in spec §4.3 order. index.astro passes these ids to the stubs. */
export const SECTION_IDS = {
  mission: 'mission',
  work: 'work',
  research: 'research',
  openScience: 'open-science',
  teaching: 'teaching',
  contact: 'contact',
} as const;

export interface NavItem {
  label: string;
  href: string;
}

/** Header links follow the homepage section order, then link to standalone pages. */
export function navItems(pathname: string): readonly NavItem[] {
  const sectionPage = stripBase(pathname) === '/' ? '' : withBase('/');
  return [
    { label: 'Mission', href: `${sectionPage}#${SECTION_IDS.mission}` },
    { label: 'Work', href: `${sectionPage}#${SECTION_IDS.work}` },
    { label: 'Research', href: `${sectionPage}#${SECTION_IDS.research}` },
    { label: 'Open science', href: `${sectionPage}#${SECTION_IDS.openScience}` },
    { label: 'Garden', href: withBase('/garden/') },
    { label: 'Rising water', href: withBase('/rising-water/') },
    { label: 'CV', href: withBase('/cv/') },
  ];
}
