import { Flag } from '../models/Flag.js';
import { createFlag } from '../services/flagService.js';

const SAMPLE_FLAGS = [
  {
    key: 'new-checkout',
    name: 'New checkout',
    description: 'One-page checkout, released gradually.',
    enabled: true,
    rolloutPercentage: 10,
    allowlist: ['user-001'],
  },
  {
    key: 'dark-mode',
    name: 'Dark mode',
    description: 'Available to everyone.',
    enabled: true,
    rolloutPercentage: 100,
    allowlist: [],
  },
  {
    key: 'smart-search',
    name: 'Smart search',
    description: 'Switched off while a bug is investigated.',
    enabled: false,
    rolloutPercentage: 50,
    allowlist: ['user-002'],
  },
];

/** Adds any sample flag that is missing and leaves existing ones alone. */
export async function addSampleFlags(actor: string) {
  for (const flag of SAMPLE_FLAGS) {
    if (!(await Flag.exists({ key: flag.key }))) await createFlag(flag, actor);
  }
}
