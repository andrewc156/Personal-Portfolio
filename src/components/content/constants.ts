export const WORK_TYPES = [
  'preprint',
  'paper',
  'poster',
  'talk',
  'project',
  'software',
  'dataset',
] as const;
export type WorkType = (typeof WORK_TYPES)[number];

/** Types whose `date` is required once the item is no longer a draft. */
export const DATED_TYPES: readonly WorkType[] = ['paper', 'preprint', 'poster', 'talk'];

export const TYPE_LABELS: Record<WorkType, string> = {
  preprint: 'Preprint',
  paper: 'Paper',
  poster: 'Poster',
  talk: 'Talk',
  project: 'Project',
  software: 'Software',
  dataset: 'Dataset',
};

export const TYPE_PLURALS: Record<WorkType, string> = {
  preprint: 'Preprints',
  paper: 'Papers',
  poster: 'Posters',
  talk: 'Talks',
  project: 'Projects',
  software: 'Software',
  dataset: 'Datasets',
};

/** Publication status for work that has no date yet (e.g. a submitted manuscript). */
export const WORK_STATUSES = ['submitted'] as const;
export type WorkStatus = (typeof WORK_STATUSES)[number];

export const STATUS_LABELS: Record<WorkStatus, string> = {
  submitted: 'Submitted',
};

export const POSTER_TEXT_LABEL = 'Read full poster (HTML)';

/** Citation buttons, in display order. `site` links the title instead. */
export const LINK_BUTTONS = [
  ['pdf', 'PDF'],
  ['doi', 'DOI'],
  ['preprint', 'Preprint'],
  ['code', 'Code'],
  ['data', 'Data'],
  ['slides', 'Slides'],
  ['poster', 'Poster'],
  ['posterText', POSTER_TEXT_LABEL],
] as const;
