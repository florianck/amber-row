import { fireEvent, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { BottleDescription, type DescribedBottle } from "../BottleDescription";

const front = "http://localhost:9000/photos/front";
const back = "http://localhost:9000/photos/back";
const detail = "http://localhost:9000/photos/detail";

function describedBottle(photoUrls: string[]): DescribedBottle {
  return {
    name: "Metaxa 12 Stars",
    producer: "Metaxa",
    spiritCategory: "brandy-and-cognac",
    style: null,
    country: null,
    region: null,
    ageInYears: null,
    alcoholByVolume: null,
    volumeInMillilitres: null,
    photoUrls,
    description: null,
    nose: null,
    palate: null,
    finish: null,
  };
}

function renderDescription(photoUrls: string[]) {
  return renderWithProviders(<BottleDescription bottle={describedBottle(photoUrls)} back={null} />);
}

test("a Bottle with several photos shows them all, Main Photo first, each named with the Bottle and its position", async () => {
  renderDescription([front, back, detail]);

  expect(await screen.findByRole("region", { name: "Fotos von Metaxa 12 Stars" })).toBeVisible();
  const photos = screen.getAllByRole("img");
  expect(photos.map((photo) => [photo.getAttribute("alt"), photo.getAttribute("src")])).toEqual([
    ["Foto 1 von Metaxa 12 Stars", front],
    ["Foto 2 von Metaxa 12 Stars", back],
    ["Foto 3 von Metaxa 12 Stars", detail],
  ]);
  for (const photo of photos) {
    expect(photo).toHaveAttribute("crossorigin", "anonymous");
  }
  expect(
    screen.getAllByRole("tab").map((tab) => [tab.getAttribute("aria-label"), tab.getAttribute("aria-selected")]),
  ).toEqual([
    ["Foto 1 von 3", "true"],
    ["Foto 2 von 3", "false"],
    ["Foto 3 von 3", "false"],
  ]);
  expect(screen.getByRole("tablist", { name: "Fotos von Metaxa 12 Stars" })).toBeVisible();
  for (const [index, tab] of screen.getAllByRole("tab").entries()) {
    const panel = document.querySelector(`[id="${String(tab.getAttribute("aria-controls"))}"]`);
    expect(panel).toHaveRole("tabpanel");
    expect(panel).toContainElement(screen.getByRole("img", { name: `Foto ${index + 1} von Metaxa 12 Stars` }));
  }
});

test("swiping to the next photo moves the position indicator along", async () => {
  renderDescription([front, back, detail]);

  const gallery = await theScrollingPhotos();
  gallery.scrollLeft = 390;
  fireEvent.scroll(gallery);

  expect(screen.getByRole("tab", { selected: true })).toHaveAccessibleName("Foto 2 von 3");

  gallery.scrollLeft = 2 * 390 - 10;
  fireEvent.scroll(gallery);

  expect(screen.getByRole("tab", { selected: true })).toHaveAccessibleName("Foto 3 von 3");
});

test("tapping a dot of the indicator scrolls to its photo", async () => {
  const { person } = renderDescription([front, back, detail]);
  const gallery = await theScrollingPhotos();

  await person.click(screen.getByRole("tab", { name: "Foto 3 von 3" }));

  expect(gallery.scrollLeft).toBe(2 * 390);
});

async function theScrollingPhotos(): Promise<HTMLElement> {
  const firstPhoto = await screen.findByRole("img", { name: "Foto 1 von Metaxa 12 Stars" });
  const gallery = firstPhoto.closest("[role=tabpanel]")?.parentElement;
  if (gallery === null || gallery === undefined) {
    throw new Error("The photos scroll inside the gallery.");
  }
  Object.defineProperty(gallery, "clientWidth", { value: 390 });
  return gallery;
}

test("a Bottle with one photo shows it as before, without any gallery controls", async () => {
  renderDescription([front]);

  expect(await screen.findByRole("img", { name: "Foto von Metaxa 12 Stars" })).toHaveAttribute("src", front);
  expect(screen.queryByRole("region")).not.toBeInTheDocument();
  expect(screen.queryByRole("tab")).not.toBeInTheDocument();
});

test("a Bottle without photos keeps its bottle glyph and no gallery", async () => {
  renderDescription([]);

  expect(await screen.findByRole("heading", { level: 1, name: "Metaxa 12 Stars" })).toBeVisible();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(screen.queryByRole("region")).not.toBeInTheDocument();
});
