import { DexCommand, commandForKey } from './dex-input';

describe('commandForKey', () => {
  const keys: Array<[string, DexCommand]> = [
    ['ArrowUp', 'up'],
    ['ArrowDown', 'down'],
    ['ArrowLeft', 'left'],
    ['ArrowRight', 'right'],
    ['Enter', 'a'],
    ['z', 'a'],
    ['Z', 'a'],
    ['Escape', 'b'],
    ['Backspace', 'b'],
    ['x', 'b'],
    ['X', 'b'],
  ];

  it.each(keys)('mapeia %s para %s', (key, command) => {
    expect(commandForKey(keyEvent(key))).toBe(command);
  });

  it('ignora teclas fora do mapa', () => {
    expect(commandForKey(keyEvent('q'))).toBeNull();
  });

  it.each(['ctrlKey', 'altKey', 'metaKey'] as const)('ignora %s', (modifier) => {
    expect(commandForKey(keyEvent('ArrowUp', { [modifier]: true }))).toBeNull();
  });

  it('ignora um evento que já foi cancelado', () => {
    const event = keyEvent('z');
    event.preventDefault();
    expect(commandForKey(event)).toBeNull();
  });

  it.each(['input', 'textarea', 'select'])('ignora %s editável', (tag) => {
    const field = document.createElement(tag);
    document.body.append(field);
    expect(commandForKey(keyEvent('x', {}, field))).toBeNull();
    expect(commandForKey(keyEvent('ArrowDown', {}, field))).toBeNull();
    field.remove();
  });

  it('ignora contenteditable', () => {
    const field = document.createElement('div');
    field.setAttribute('contenteditable', 'true');
    const child = document.createElement('span');
    field.append(child);
    document.body.append(field);
    expect(commandForKey(keyEvent('Backspace', {}, field))).toBeNull();
    expect(commandForKey(keyEvent('x', {}, child))).toBeNull();
    field.remove();
  });

  it.each([
    ['button', document.createElement('button')],
    ['link', document.createElement('a')],
    ['summary', document.createElement('summary')],
    ['tab', Object.assign(document.createElement('div'), {})],
  ])('ignora Enter em %s', (_label, element) => {
    if (element.tagName === 'DIV') {
      element.setAttribute('role', 'tab');
    }
    document.body.append(element);
    expect(commandForKey(keyEvent('Enter', {}, element))).toBeNull();
    element.remove();
  });

  it('aceita z em button', () => {
    const button = document.createElement('button');
    document.body.append(button);
    expect(commandForKey(keyEvent('z', {}, button))).toBe('a');
    expect(commandForKey(keyEvent('Z', {}, button))).toBe('a');
    button.remove();
  });
});

function keyEvent(key: string, init: KeyboardEventInit = {}, target?: HTMLElement): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  if (target) {
    target.dispatchEvent(event);
  }
  return event;
}
