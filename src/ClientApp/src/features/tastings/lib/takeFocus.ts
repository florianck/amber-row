export function takeFocus(heading: HTMLElement | null): void {
  if (heading !== null) {
    heading.focus({ preventScroll: true });
    document.documentElement.scrollTop = 0;
  }
}

export function takeHeading(content: HTMLElement | null): void {
  if (content !== null) {
    takeFocus(content.querySelector("h1"));
  }
}
