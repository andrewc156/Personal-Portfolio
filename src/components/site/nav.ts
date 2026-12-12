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

/** A fragment on home keeps the current terrain. Other routes share the research index. */
export function navItems(pathname: string): readonly NavItem[] {
  const research =
    stripBase(pathname) === '/' ? `#${SECTION_IDS.research}` : withBase('/research/');
  return [
    { label: 'Research', href: research },
    { label: 'Garden', href: withBase('/garden/') },
    { label: 'Rising water', href: withBase('/rising-water/') },
    { label: 'CV', href: withBase('/cv/') },
  ];
}
