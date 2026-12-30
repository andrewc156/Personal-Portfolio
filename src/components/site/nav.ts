import { stripBase, withBase } from '../../lib/url';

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

export function navItems(pathname: string): readonly NavItem[] {
  const research =
    stripBase(pathname) === '/' ? `#${SECTION_IDS.research}` : withBase('/research/');
  return [
    { label: 'Research', href: research },
    { label: 'Work', href: withBase('/garden/') },
    { label: 'Rising water', href: withBase('/rising-water/') },
    { label: 'CV', href: withBase('/cv/') },
  ];
}
