export type DexCommand = 'up' | 'down' | 'left' | 'right' | 'a' | 'b';

/** `true` quando a tela consumiu o comando. */
export type DexHandler = (command: DexCommand) => boolean;

const COMMANDS: Readonly<Record<string, DexCommand>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'a',
  z: 'a',
  Z: 'a',
  Escape: 'b',
  Backspace: 'b',
  x: 'b',
  X: 'b',
};

export function commandForKey(event: KeyboardEvent): DexCommand | null {
  if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) {
    return null;
  }

  const command = COMMANDS[event.key];
  if (!command || isEditable(event.target)) {
    return null;
  }

  if (command === 'a' && event.key === 'Enter' && activatesOnEnter(event.target)) {
    return null;
  }

  return command;
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || contentEditable(target);
}

function contentEditable(element: HTMLElement): boolean {
  let current: HTMLElement | null = element;
  while (current) {
    if (current.isContentEditable === true) {
      return true;
    }
    const attr = current.getAttribute('contenteditable');
    if (attr !== null && attr.toLowerCase() !== 'false') {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

function activatesOnEnter(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === 'A' || tag === 'BUTTON' || tag === 'SUMMARY' || target.getAttribute('role') === 'tab'
  );
}
