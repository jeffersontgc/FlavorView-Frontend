// Typed lookup of the elements a screen script drives. A missing element is a broken page, not a runtime
// condition, so it throws with the selector to find it fast

type ElementConstructor<TElement extends Element> = abstract new (...args: never[]) => TElement;

export const queryPart = <TElement extends Element>(
  root: ParentNode,
  selector: string,
  constructor: ElementConstructor<TElement>,
): TElement => {
  const element = root.querySelector(selector);
  if (!(element instanceof constructor)) throw new Error(`Scan page: missing ${selector}`);
  return element;
};

export const queryParts = <TElement extends Element>(
  root: ParentNode,
  selector: string,
  constructor: ElementConstructor<TElement>,
): TElement[] => [...root.querySelectorAll(selector)].filter((element): element is TElement => element instanceof constructor);
