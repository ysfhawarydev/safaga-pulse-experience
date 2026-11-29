export type MapPoint = readonly number[];
export type Selection = {
  point: MapPoint;
  related?: MapPoint;
  results?: readonly MapPoint[];
  ring?: readonly MapPoint[];
  route?: readonly MapPoint[];
};

export type SelectionId = 'reef' | 'activities' | 'stays' | 'intelligence';
export const selectionEvent = 'safaga:scene-selection';
export type SelectionChange = { chapter: SelectionId; selection: Selection };

export function publishSelection(chapter: SelectionId, selection: Selection) {
  document.dispatchEvent(new CustomEvent<SelectionChange>(selectionEvent, { detail: { chapter, selection } }));
}
