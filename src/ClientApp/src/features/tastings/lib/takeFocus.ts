export function takeFocus(heading: HTMLElement | null): void {
  if (heading !== null) {
    heading.focus({ preventScroll: true });
    document.documentElement.scrollTop = 0;
  }
}
