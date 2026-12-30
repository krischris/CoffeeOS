import { appliedCounts } from '../db';
import type { AppliedCounts, ImportResult, MergeChoice, MergeCounts, SkippedPhotos } from '../db';

const options: [MergeChoice, string, string][] = [
  ['latest', 'Keep latest changes', 'The version edited last is kept. If the backup’s edit time is unknown, this device’s version stays. If neither is known, a bean without a photo takes the backup’s photo.'],
  ['backup', 'Override with backup', 'The backup always wins, even if it is older. Newer changes and photos on this device can be lost.'],
];
let groups = 0;

export interface MergeChoiceControl { element: HTMLElement; value: () => MergeChoice; reset: () => void }

/** Who wins where this device and the backup differ. Starts on "Keep latest changes" and is
 * never remembered; `onChange` updates whatever the choice was shown with. */
export function createMergeChoice(onChange: () => void = () => undefined): MergeChoiceControl {
  const name = `merge-choice-${++groups}`;
  const element = document.createElement('div');
  element.className = 'merge-choice';
  element.setAttribute('role', 'radiogroup');
  element.setAttribute('aria-labelledby', `${name}-title`);
  const title = document.createElement('p');
  title.id = `${name}-title`;
  title.textContent = 'Where this device and the backup differ';
  element.append(title);
  const inputs = options.map(([value, label, hint]) => {
    const input = document.createElement('input');
    input.type = 'radio'; input.name = name; input.value = value;
    input.defaultChecked = value === 'latest';
    input.addEventListener('change', onChange);
    const text = document.createElement('span'), detail = document.createElement('span');
    detail.className = 'field-hint'; detail.textContent = hint;
    text.append(label, detail);
    const row = document.createElement('label');
    row.append(input, text);
    element.append(row);
    return input;
  });
  return { element, value: () => inputs.find(input => input.checked)!.value as MergeChoice, reset: () => { for (const input of inputs) input.checked = input.defaultChecked; } };
}

function describeApplied(counts: AppliedCounts, choice: MergeChoice): string {
  return `${counts.new} added, ${choice === 'backup' ? `${counts.updated} overwritten` : `${counts.updated} updated, ${counts.kept} kept from this device`}, ${counts.unchanged} unchanged`;
}
export function describeMerge(counts: MergeCounts, choice: MergeChoice): string {
  return describeApplied(appliedCounts(counts, choice), choice);
}
/** Explain why beans without a photo stay without one, or an empty string. */
export function describeSkippedPhotos(skipped: SkippedPhotos | undefined, choice: MergeChoice): string {
  if (!skipped || choice === 'backup') return '';
  const say = (count: number, one: string, many: string) => count === 0 ? [] : [count === 1 ? one : many.replace('#', String(count))];
  return [
    ...say(skipped.unreadable, '1 photo in the backup cannot be shown, so it is not added.', '# photos in the backup cannot be shown, so they are not added.'),
    ...say(skipped.unchecked, '1 photo could not be checked just now, so it is not added. Import again later to add it.', '# photos could not be checked just now, so they are not added. Import again later to add them.'),
  ].join(' ');
}
/** What a finished merge did. */
export function describeResult(result: ImportResult, choice: MergeChoice): string {
  return `Beans: ${describeApplied(result.applied!.beans, choice)}. Brew sessions: ${describeApplied(result.applied!.brew_sessions, choice)}. ${describeSkippedPhotos(result.skippedPhotos, choice)}`.trim();
}
