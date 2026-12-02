// Android Back routing. Every visible dialog, sheet or overlay pushes a handler;
// Back runs only the topmost one. With no handler, Back falls through to the
// screen's own handler (or the navigator).

import { BackHandler } from 'react-native';

type Handler = () => boolean;

const stack: { id: number; handler: Handler }[] = [];
let nextId = 1;
let subscribed = false;

function onBack(): boolean {
  const top = stack[stack.length - 1];
  return top ? top.handler() : false;
}

/** Registers a Back handler on top of the stack; returns its remover. */
export function pushBackHandler(handler: Handler): () => void {
  if (!subscribed) {
    BackHandler.addEventListener('hardwareBackPress', onBack);
    subscribed = true;
  }
  const id = nextId++;
  stack.push({ id, handler });
  return () => {
    const i = stack.findIndex((e) => e.id === id);
    if (i >= 0) stack.splice(i, 1);
  };
}

/** Number of registered handlers (for tests). */
export function backStackDepth(): number {
  return stack.length;
}

/** Simulates a hardware Back press (for tests). */
export function dispatchBack(): boolean {
  return onBack();
}
